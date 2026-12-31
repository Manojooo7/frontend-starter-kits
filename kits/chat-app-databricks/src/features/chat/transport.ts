import { DefaultChatTransport, type ChatTransport, type UIMessageChunk } from 'ai';
import { RESUMABLE } from './config';
import { requestAnswer, requestRunningAnswer, stopAnswer } from './services';
import type { ChatMessage } from './types';

export class CutShortError extends Error {
  readonly canResume = RESUMABLE;
}

/**
 * A server that crashes or a proxy that times out can close the connection
 * without an error, and half an answer then looks like a whole one. A complete
 * answer always ends with a `finish` event, so anything else is a failure.
 */
export function failIfCutShort(stream: ReadableStream<UIMessageChunk>, signal?: AbortSignal) {
  const reader = stream.getReader();
  let complete = false;
  return new ReadableStream<UIMessageChunk>({
    async pull(controller) {
      const next = await reader.read().catch((error: unknown) => {
        // Stop isn't a failure.
        throw signal?.aborted ? error : new CutShortError('The connection was lost.');
      });
      if (!next.done) {
        const { type } = next.value;
        if (type === 'finish' || type === 'abort' || type === 'error') complete = true;
        controller.enqueue(next.value);
      } else if (complete) controller.close();
      else throw new CutShortError('The answer was cut short.');
    },
    cancel: (reason) => reader.cancel(reason),
  });
}

class AnswerParser extends DefaultChatTransport<ChatMessage> {
  parse(stream: ReadableStream<Uint8Array>, signal?: AbortSignal) {
    return failIfCutShort(this.processResponseStream(stream), signal);
  }
}

const parser = new AnswerParser();

/** With RESUMABLE, a closed connection doesn't stop the server, so Stop has to tell it. */
function tellServerOnStop(chatId: string, signal?: AbortSignal) {
  if (RESUMABLE) signal?.addEventListener('abort', () => void stopAnswer(chatId), { once: true });
}

export const chatTransport: ChatTransport<ChatMessage> = {
  sendMessages: async ({ chatId, messages, abortSignal }) => {
    tellServerOnStop(chatId, abortSignal);
    return parser.parse(await requestAnswer({ id: chatId, messages }, abortSignal), abortSignal);
  },
  // The server sends the running answer again from its start.
  resumeStreamIsReplay: true,
  reconnectToStream: async ({ chatId, abortSignal, metadata }) => {
    if (!RESUMABLE) return null;
    tellServerOnStop(chatId, abortSignal);
    const stream = await requestRunningAnswer(chatId, abortSignal);
    if (stream) return parser.parse(stream, abortSignal);
    // After an interruption, "nothing is running" means the answer is lost.
    if ((metadata as { interrupted?: boolean } | undefined)?.interrupted) {
      throw new CutShortError('The answer was cut short.');
    }
    return null;
  },
};
