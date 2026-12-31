/** The endpoints of the chat screen. `docs/CHAT.md` describes each one. */
import { Router, type Response } from 'express';
import { z } from 'zod';
import { writeAnswer } from './answer.ts';
import { userOf } from './auth.ts';
import type { Config } from './config.ts';
import { sendRating } from './mlflow.ts';
import type { FindModel } from './model.ts';
import type { RunningAnswers } from './running.ts';
import type { Message, Store } from './store.ts';
import type { Workspace } from './workspace.ts';

const MAX_QUESTION_CHARS = 20_000;

const id = z.string().min(1).max(100);
const askBody = z.object({
  id,
  messages: z
    .array(z.object({ id, role: z.enum(['user', 'assistant']), parts: z.array(z.looseObject({})) }))
    .min(1),
});
const approvalPart = z.object({
  state: z.literal('approval-responded'),
  approval: z.object({ id: z.string(), approved: z.boolean() }),
});

export interface Services {
  config: Config;
  store: Store;
  running: RunningAnswers;
  workspace: Workspace;
  findModel: FindModel;
}

type SentMessage = z.infer<typeof askBody>['messages'][number];

/** Only the text is taken from the browser, because a browser can send anything. */
function readQuestion({ id: messageId, parts }: SentMessage): Message | null {
  const texts = parts.flatMap((part) =>
    part.type === 'text' && typeof part.text === 'string' ? [part.text] : [],
  );
  const text = texts.join('\n\n').trim();
  return text ? { id: messageId, role: 'user', parts: [{ type: 'text', text }] } : null;
}

/** The user allowed or refused a tool: puts that in our own copy of the message. */
async function saveApproval(store: Store, userId: string, chatId: string, sent: SentMessage) {
  const chat = await store.find(chatId);
  const last = chat?.messages.at(-1);
  if (chat?.userId !== userId || last?.role !== 'assistant' || last.id !== sent.id) return null;

  const decisions = new Map<string, boolean>();
  for (const part of sent.parts) {
    const { data } = approvalPart.safeParse(part);
    if (data) decisions.set(data.approval.id, data.approval.approved);
  }
  let changed = false;
  const parts = last.parts.map((part) => {
    if (part.type !== 'dynamic-tool' || part.state !== 'approval-requested') return part;
    const approved = decisions.get(part.approval.id);
    if (approved === undefined) return part;
    changed = true;
    return {
      ...part,
      state: 'approval-responded' as const,
      approval: { id: part.approval.id, approved },
    };
  });
  if (!changed) return null;
  const answer = { ...last, parts };
  await store.saveAnswer(chatId, last.id, answer);
  return [...chat.messages.slice(0, -1), answer];
}

const refuse = (res: Response, status: number, message: string) =>
  void res.status(status).json({ message });
const GONE = 'This chat no longer exists.';

export function chatRoutes({ config, store, running, workspace, findModel }: Services) {
  const router = Router();

  router.post('/chat', async (req, res) => {
    const body = askBody.safeParse(req.body);
    const last = body.data?.messages.at(-1);
    const question = last?.role === 'user' ? readQuestion(last) : null;
    if (!body.success || !last || (last.role === 'user' && !question)) {
      return refuse(res, 422, 'There is no question to answer.');
    }
    if (question && JSON.stringify(question.parts).length > MAX_QUESTION_CHARS) {
      return refuse(res, 413, 'This message is too long.');
    }

    const user = userOf(res);
    const chatId = body.data.id;
    // Retry or a second tab while an answer is running: finish that one first.
    const earlier = running.get(user.id, chatId);
    if (earlier?.isRunning) {
      earlier.stop();
      await earlier.ended;
    }
    // From here on Stop finds it, also while the question is being saved.
    const answer = running.start(user.id, chatId);
    let history: Message[] | null = null;
    try {
      history = question
        ? await store.addQuestion(user.id, chatId, question)
        : await saveApproval(store, user.id, chatId, last);
    } finally {
      if (!history) answer.end();
    }
    if (!history) return refuse(res, 404, GONE);

    answer.messages = history;
    void writeAnswer(answer, history, {
      findModel,
      user,
      chatId,
      withTrace: config.mlflow,
      save: (message, traceId) => store.saveAnswer(chatId, last.id, message, traceId),
    });
    answer.pipe(res);
  });

  router.get('/chats', async (_req, res) => {
    res.json(await store.list(userOf(res).id));
  });

  router.get('/chats/:id', async (req, res) => {
    const user = userOf(res);
    // First, so that an answer that ends in the meantime is in what we read next.
    const answer = running.get(user.id, req.params.id);
    const answering = answer?.isRunning && answer.messages !== undefined;
    const messages = answer?.messages;
    const chat = await store.find(req.params.id);
    if (!chat) return refuse(res, 404, GONE);
    const { userId, ...shown } = chat;

    if (userId === user.id) {
      res.json(answering ? { ...shown, messages, answering } : shown);
    } else if (chat.shared) {
      const withoutRatings = chat.messages.map(({ metadata: _, ...message }) => message);
      res.json({ ...shown, messages: withoutRatings, readOnly: true });
    } else refuse(res, 404, GONE);
  });

  router.get('/chats/:id/stream', (req, res) => {
    const answer = running.get(userOf(res).id, req.params.id);
    if (answer?.messages) answer.pipe(res);
    else res.status(204).end();
  });

  router.post('/chats/:id/stop', async (req, res) => {
    const answer = running.get(userOf(res).id, req.params.id);
    answer?.stop();
    await answer?.ended;
    res.status(204).end();
  });

  router.put('/chats/:id/shared', async (req, res) => {
    const body = z.object({ shared: z.boolean() }).safeParse(req.body);
    if (!body.success) return refuse(res, 422, 'The request is not valid.');
    const found = await store.share(userOf(res).id, req.params.id, body.data.shared);
    if (found) res.status(204).end();
    else refuse(res, 404, GONE);
  });

  router.put('/chats/:id/messages/:messageId/rating', async (req, res) => {
    const body = z.object({ rating: z.enum(['up', 'down']) }).safeParse(req.body);
    if (!body.success) return refuse(res, 422, 'The request is not valid.');
    const user = userOf(res);
    const { id: chatId, messageId } = req.params;
    const { rating } = body.data;
    const trace = await store.rate(user.id, chatId, messageId, rating);
    if (!trace) return refuse(res, 404, 'This answer no longer exists.');

    if (config.mlflow && trace.traceId) {
      try {
        const assessmentId = await sendRating(workspace, user, trace, rating);
        if (!trace.assessmentId) await store.saveAssessment(chatId, messageId, assessmentId);
      } catch (error) {
        // The rating itself is saved, so the user has nothing to do.
        console.error('The rating did not reach MLflow:', error);
      }
    }
    res.status(204).end();
  });

  router.delete('/chats/:id', async (req, res) => {
    const user = userOf(res);
    const answer = running.get(user.id, req.params.id);
    answer?.stop();
    await answer?.ended;
    await store.remove(user.id, req.params.id);
    res.status(204).end();
  });

  return router;
}
