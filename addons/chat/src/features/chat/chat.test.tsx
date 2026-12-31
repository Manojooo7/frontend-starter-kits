import { Chat } from '@ai-sdk/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UIMessageChunk } from 'ai';
import { expect, test, vi } from 'vitest';
import { api } from '@/shared/lib/axios';
import { parseChoices } from './choices';
import { Conversation } from './components/Conversation';
import { groupByAge } from './groupByAge';
import { chatTransport } from './transport';
import type { ChatMessage } from './types';

// Node's fetch, unlike a browser's, needs a full address.
api.defaults.baseURL = 'http://localhost/api';

const encoder = new TextEncoder();
const HELLO: UIMessageChunk[] = [
  { type: 'start', messageId: 'a1' },
  { type: 'text-start', id: 't' },
  { type: 'text-delta', id: 't', delta: 'Hello **there**' },
];
const END: UIMessageChunk[] = [{ type: 'text-end', id: 't' }, { type: 'finish' }];

/** A server's streamed answer. Left open, it keeps the connection waiting for more. */
function streamed(chunks: UIMessageChunk[], { open = false } = {}) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
      }
      if (!open) controller.close();
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
}

function renderChat(...answers: Response[]) {
  const requests: Request[] = [];
  vi.stubGlobal('fetch', (...args: Parameters<typeof fetch>) => {
    requests.push(new Request(...args));
    return Promise.resolve(answers.shift());
  });
  const chat = new Chat<ChatMessage>({ id: 'c1', transport: chatTransport });
  render(<Conversation chat={chat} />);
  return { chat, requests };
}

const send = (text: string) =>
  userEvent.type(screen.getByRole('textbox', { name: 'Message' }), `${text}{Enter}`);

test('sends the conversation and shows the answer as Markdown', async () => {
  const { requests } = renderChat(streamed([...HELLO, ...END]));
  await send('Hi');

  expect(await screen.findByText('there')).toHaveAttribute('data-streamdown', 'strong');
  expect(await screen.findByRole('button', { name: 'Copy answer' })).toBeInTheDocument();
  expect(await requests[0]?.json()).toMatchObject({
    id: 'c1',
    messages: [{ role: 'user', parts: [{ type: 'text', text: 'Hi' }] }],
  });
});

test('HTML in an answer is shown as text', async () => {
  const chunks: UIMessageChunk[] = [
    { type: 'text-start', id: 't' },
    { type: 'text-delta', id: 't', delta: 'Look: <img src="x" alt="bad"> ok' },
  ];
  renderChat(streamed([...chunks, ...END]));
  await send('Hi');
  expect(await screen.findByText(/<img src="x"/)).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'bad' })).not.toBeInTheDocument();
});

test('an answer that stops early is an error, and Retry replaces it', async () => {
  renderChat(streamed(HELLO), streamed([...HELLO, ...END]));
  await send('Hi');
  await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

  await screen.findByRole('button', { name: 'Copy answer' });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getAllByText('there')).toHaveLength(1);
});

test("shows the API's own message when a question is refused", async () => {
  const body = JSON.stringify({ message: 'You have used all your questions today.' });
  renderChat(new Response(body, { status: 429 }));
  await send('Hi');
  expect(await screen.findByRole('alert')).toHaveTextContent('used all your questions');
});

test('Stop closes the connection and keeps what was written', async () => {
  const { requests } = renderChat(streamed(HELLO, { open: true }));
  await send('Hi');
  await screen.findByText('there');
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));

  expect(requests[0]?.signal.aborted).toBe(true);
  expect(await screen.findByRole('button', { name: 'Send' })).toBeInTheDocument();
  expect(screen.getByText('there')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('choices from a model are used only when they can be drawn', () => {
  const group = { label: 'Format', options: ['Table', 'Chart', 'Table'] };
  expect(parseChoices({ groups: [group] })?.groups[0]?.options).toEqual(['Table', 'Chart']);
  expect(parseChoices({ groups: [{ label: 'Format', options: [] }] })).toBeNull();
  expect(parseChoices({ groups: [{ label: 'Format' }] })).toBeNull();
  expect(parseChoices('nonsense')).toBeNull();
});

test('groups chats by calendar day, newest first', () => {
  const now = new Date(2026, 5, 15, 9, 0);
  const chat = (id: string, date: Date) => ({ id, title: id, updatedAt: date.toISOString() });
  const groups = groupByAge(
    [
      chat('old', new Date(2026, 3, 1)),
      chat('early', new Date(2026, 5, 15, 1, 0)),
      chat('late', new Date(2026, 5, 15, 8, 0)),
      chat('last night', new Date(2026, 5, 14, 23, 0)),
    ],
    now,
  );
  expect(groups.map(({ label, chats }) => [label, chats.map(({ id }) => id)])).toEqual([
    ['Today', ['late', 'early']],
    ['Yesterday', ['last night']],
    ['Older', ['old']],
  ]);
});
