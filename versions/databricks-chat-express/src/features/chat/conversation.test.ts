import type { UIMessageChunk } from 'ai';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api } from '@/shared/lib/axios';
import { Conversation } from './conversation';
import type { ChatMessage, SavedChatRecord } from './types';

// Node's fetch, unlike a browser's, needs a full address.
api.defaults.baseURL = 'http://localhost/api';
api.defaults.adapter = 'fetch';

const encoder = new TextEncoder();
const text = (id: string, role: 'user' | 'assistant', value: string): ChatMessage => ({
  id,
  role,
  parts: [{ type: 'text', text: value }],
});
const question = text('q1', 'user', 'Hi');
const saved = (more: Partial<SavedChatRecord> = {}): SavedChatRecord => ({
  id: 'c1',
  title: 'Hi',
  updatedAt: '2030-01-01T00:00:00Z',
  messages: [question],
  ...more,
});
const START: UIMessageChunk[] = [
  { type: 'start', messageId: 'a1' },
  { type: 'text-start', id: 't' },
  { type: 'text-delta', id: 't', delta: 'Half ' },
];
const WHOLE: UIMessageChunk[] = [
  ...START,
  { type: 'text-delta', id: 't', delta: 'and half' },
  { type: 'text-end', id: 't' },
  { type: 'finish' },
];

/** A stream of events. After the last one, `cut` loses the connection and `open` leaves it waiting. */
function streamed(chunks: UIMessageChunk[], { cut = false, open = false } = {}) {
  const queue = chunks.map((chunk) => encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const next = queue.shift();
      if (next) controller.enqueue(next);
      else if (cut) controller.error(new TypeError('network error'));
      else if (!open) controller.close();
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
}

let calls: string[] = [];
function serve(routes: Record<string, (() => Response)[]>) {
  calls = [];
  vi.stubGlobal('fetch', (...args: Parameters<typeof fetch>) => {
    const { method, url } = new Request(...args);
    const call = `${method} ${new URL(url).pathname}`;
    calls.push(call);
    return Promise.resolve(routes[call]?.shift()?.() ?? new Response(null, { status: 204 }));
  });
}
const answerIn = (chat: Conversation) =>
  chat.messages.slice(1).map(({ parts }) => parts.map((part) => 'text' in part && part.text));
const done = saved({ messages: [question, text('a1', 'assistant', 'Half and half')] });

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 200 }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('opens a chat whose answer is still being written, and follows it', async () => {
  serve({
    'GET /api/chats/c1/stream': [() => streamed(WHOLE)],
    'GET /api/chats/c1': [() => Response.json(done)],
  });
  const chat = new Conversation('c1', vi.fn(), saved({ answering: true }));
  await vi.waitFor(() => expect(answerIn(chat)).toEqual([['Half and half']]));
  await vi.waitFor(() => expect(chat.status).toBe('ready'));
});

test('a lost connection is picked up again, without repeating any text', async () => {
  serve({
    'POST /api/chat': [() => streamed(START, { cut: true })],
    'GET /api/chats/c1/stream': [() => streamed(START, { cut: true }), () => streamed(WHOLE)],
    'GET /api/chats/c1': [
      () => Response.json(saved({ answering: true })),
      () => Response.json(done),
    ],
  });
  const chat = new Conversation('c1', vi.fn());
  await chat.sendMessage({ text: 'Hi' });
  expect(chat.status).toBe('error');
  await vi.waitFor(() => expect(answerIn(chat)).toEqual([['Half and half']]), 5000);
  await vi.waitFor(() => expect(chat.status).toBe('ready'));
});

test('an answer that is lost for good stays marked as interrupted', async () => {
  serve({
    'POST /api/chat': [() => streamed(START, { cut: true })],
    'GET /api/chats/c1': [1, 2, 3].map(() => () => Response.json(saved())),
  });
  const chat = new Conversation('c1', vi.fn());
  await chat.sendMessage({ text: 'Hi' });
  await vi.advanceTimersByTimeAsync(20_000);
  expect(calls.filter((call) => call.endsWith('/stream'))).toHaveLength(3);
  expect(chat.status).toBe('error');
  expect(answerIn(chat)).toEqual([['Half ']]);
});

test('Stop also tells the server', async () => {
  serve({ 'POST /api/chat': [() => streamed(START, { open: true })] });
  const chat = new Conversation('c1', vi.fn());
  const sent = chat.sendMessage({ text: 'Hi' });
  await vi.waitFor(() => expect(answerIn(chat)).toEqual([['Half ']]));
  await chat.stop();
  await sent;
  await vi.waitFor(() => expect(calls).toContain('POST /api/chats/c1/stop'));
  expect(calls.filter((call) => call.endsWith('/stream'))).toEqual([]);
});
