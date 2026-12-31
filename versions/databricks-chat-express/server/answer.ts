// Based on the server in databricks/app-templates, rewritten for this kit. License: ./LICENSE (Databricks use only).
/** Asks the model and passes its answer on, one event at a time. */
import {
  convertToModelMessages,
  generateId,
  isStepCount,
  streamText,
  toUIMessageStream,
  type ToolSet,
} from 'ai';
import { isCredentialErrorMessage } from '../src/features/chat/vendored/lib/oauth-error-utils.ts';
import { INSTRUCTIONS, MAX_STEPS, toolsFor } from './assistant.ts';
import type { User } from './auth.ts';
import type { FindModel } from './model.ts';
import type { RunningAnswer } from './running.ts';
import type { Message } from './store.ts';

interface Options {
  findModel: FindModel;
  user: User;
  chatId: string;
  /** Ask Databricks for the trace, so that a rating can be linked to it. */
  withTrace: boolean;
  save: (answer: Message, traceId?: string) => Promise<void>;
}

/** A tool the user never allowed counts as refused once they move on. */
const refuseOpenRequests = (messages: Message[]) =>
  messages.map((message) => ({
    ...message,
    parts: message.parts.map((part) =>
      part.type === 'dynamic-tool' && part.state === 'approval-requested'
        ? {
            ...part,
            state: 'output-denied' as const,
            approval: { id: part.approval.id, approved: false as const },
          }
        : part,
    ),
  }));

/** Databricks reports the trace in one of two places, depending on how the agent is served. */
function findTraceId(raw: unknown) {
  const event = raw as {
    trace_id?: unknown;
    databricks_output?: { trace?: { info?: { trace_id?: unknown } } };
  } | null;
  const id = event?.databricks_output?.trace?.info?.trace_id ?? event?.trace_id;
  return typeof id === 'string' ? id : undefined;
}

async function ask(running: RunningAnswer, history: Message[], options: Options) {
  const { findModel, user, chatId, withTrace, save } = options;
  const { model, isAgent } = await findModel(user, chatId);
  let traceId: string | undefined;
  let answer: Message | undefined;
  let failure: unknown;

  const result = streamText({
    model,
    messages: await convertToModelMessages(refuseOpenRequests(history), {
      ignoreIncompleteToolCalls: true,
    }),
    ...(isAgent
      ? { providerOptions: { databricks: { includeTrace: withTrace } } }
      : { instructions: INSTRUCTIONS, tools: toolsFor(user), stopWhen: isStepCount(MAX_STEPS) }),
    abortSignal: running.signal,
    include: { rawChunks: true },
    onChunk: ({ chunk }) => {
      if (chunk.type === 'raw') traceId = findTraceId(chunk.rawValue) ?? traceId;
      if (chunk.type === 'tool-error') console.error(`${chunk.toolName} failed:`, chunk.error);
    },
    onError: ({ error }) => {
      failure = error;
    },
  });
  const events = toUIMessageStream<ToolSet, Message>({
    stream: result.stream,
    originalMessages: history,
    generateMessageId: generateId,
    sendSources: true,
    sendFinish: false,
    // The text for a tool that failed. The model can still explain it to the user.
    onError: () => 'This step failed.',
    onEnd: ({ responseMessage }) => {
      answer = responseMessage;
    },
  });
  for await (const event of events) {
    if (event.type === 'error') throw failure ?? new Error(event.errorText);
    running.send(event);
  }

  // Also after Stop: what the user has read should still be there tomorrow.
  if (answer?.parts.some(({ type }) => type !== 'step-start')) await save(answer, traceId);
  running.send({ type: 'finish' });
}

/** Never throws. The browser gets no details of an error, only that there was one. */
export async function writeAnswer(running: RunningAnswer, history: Message[], options: Options) {
  try {
    await ask(running, history, options);
  } catch (error) {
    // An agent can report an error as plain text.
    const text = error instanceof Error ? error.message : String(error);
    if (running.signal.aborted) {
      running.send({ type: 'abort' });
    } else if (isCredentialErrorMessage(text)) {
      // The one error the user can fix: the screen shows a Login button.
      running.send({ type: 'data-error', data: text });
      running.send({ type: 'finish' });
    } else {
      console.error('Answer failed:', error);
      running.send({ type: 'error', errorText: 'The answer failed.' });
    }
  } finally {
    running.end();
  }
}
