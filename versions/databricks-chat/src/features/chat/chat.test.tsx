import { Chat } from '@ai-sdk/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UIMessageChunk } from 'ai';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { api } from '@/shared/lib/axios';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { extractChoices, parseChoices } from './choices';
import { chatTransport } from './transport';
import type { ChatMessage } from './types';
import { SavedChat } from './vendored/chat';
import { groupChatsByDate } from './vendored/sidebar-history';
import { SidebarProvider } from './vendored/ui/sidebar';

// Node's fetch, unlike a browser's, needs a full address.
api.defaults.baseURL = 'http://localhost/api';
api.defaults.adapter = 'fetch';
// jsdom doesn't scroll.
Element.prototype.scrollTo ??= () => undefined;

const encoder = new TextEncoder();
const HELLO: UIMessageChunk[] = [
  { type: 'start', messageId: 'a1' },
  { type: 'text-start', id: 't' },
  { type: 'text-delta', id: 't', delta: 'Hello **there**' },
];
const END: UIMessageChunk[] = [{ type: 'text-end', id: 't' }, { type: 'finish' }];
const say = (delta: string): UIMessageChunk[] => [
  { type: 'text-start', id: 't' },
  { type: 'text-delta', id: 't', delta },
  ...END,
];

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

const question: ChatMessage = {
  id: 'q1',
  role: 'user',
  parts: [{ type: 'text', text: 'First question' }],
};

function renderChat(answers: Response[], messages: ChatMessage[] = [question]) {
  const requests: Request[] = [];
  vi.stubGlobal('fetch', (...args: Parameters<typeof fetch>) => {
    requests.push(new Request(...args));
    return Promise.resolve(answers.shift());
  });
  const chat = new Chat<ChatMessage>({ id: 'c1', messages, transport: chatTransport });
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(['chats'], []);
  queryClient.setQueryData(['conversation', 'c1'], chat);
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TooltipProvider>
          <SidebarProvider>
            <SavedChat id="c1" />
          </SidebarProvider>
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { chat, requests };
}

const send = (text: string) =>
  userEvent.type(screen.getByRole('textbox', { name: 'Message' }), `${text}{Enter}`);
const answers = () => screen.findAllByTestId('message-assistant');

test('sends the conversation and shows the answer as Markdown', async () => {
  const { requests } = renderChat([streamed([...HELLO, ...END])]);
  await send('Hi');

  expect(await screen.findByText('there')).toHaveAttribute('data-streamdown', 'strong');
  expect(await requests[0]?.json()).toMatchObject({
    id: 'c1',
    messages: [{ id: 'q1' }, { role: 'user', parts: [{ type: 'text', text: 'Hi' }] }],
  });
});

test('HTML and script links in an answer do nothing', async () => {
  renderChat([streamed(say('Look: <img src="x" alt="bad"> and [click](javascript:alert(1)) ok'))]);
  await send('Hi');
  expect(await screen.findByText(/<img src="x"/)).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'bad' })).not.toBeInTheDocument();
  expect(document.querySelector('a[href^="javascript"]')).toBeNull();
});

test('an answer that stops early can be retried', async () => {
  renderChat([streamed(HELLO), streamed([...HELLO, ...END])]);
  await send('Hi');
  expect(await screen.findByRole('alert')).toHaveTextContent('Response interrupted.');
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

  await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  expect(await answers()).toHaveLength(1);
});

test("shows the API's own message when a question is refused", async () => {
  const body = JSON.stringify({ message: 'You have used all your questions today.' });
  renderChat([new Response(body, { status: 429 })]);
  await send('Hi');
  expect(await screen.findByRole('alert')).toHaveTextContent('used all your questions');
});

test('Stop closes the connection and keeps what was written', async () => {
  const { requests } = renderChat([streamed(HELLO, { open: true })]);
  await send('Hi');
  await screen.findByText('there');
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));

  expect(requests[0]?.signal.aborted).toBe(true);
  expect(await screen.findByRole('button', { name: 'Send' })).toBeInTheDocument();
  expect(screen.getByText('there')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('an edited question replaces the old one and its answer', async () => {
  const { requests } = renderChat(
    [streamed([...HELLO, ...END])],
    [question, { id: 'a0', role: 'assistant', parts: [{ type: 'text', text: 'Old answer' }] }],
  );
  await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
  const editor = screen.getByRole('textbox', { name: 'Edit message' });
  await userEvent.clear(editor);
  await userEvent.type(editor, 'Better question');
  await userEvent.click(
    within(screen.getByTestId('message-user')).getByRole('button', { name: 'Send' }),
  );

  await screen.findByText('there');
  expect(screen.queryByText('Old answer')).not.toBeInTheDocument();
  const { messages } = (await requests[0]?.json()) as { messages: ChatMessage[] };
  expect(messages).toMatchObject([{ id: 'q1', parts: [{ text: 'Better question' }] }]);
});

test('a form whose answer failed can be sent again, in place of the failed one', async () => {
  const form = '[[choices: {"groups":[{"label":"Format","options":["Table","Chart"]}]}]]';
  const { requests } = renderChat([
    streamed([{ type: 'start', messageId: 'a1' }, ...say(form)]),
    new Response('{}', { status: 500 }),
    streamed([{ type: 'start', messageId: 'a2' }, ...HELLO.slice(1), ...END]),
  ]);
  await send('Hi');
  await userEvent.click(await screen.findByRole('radio', { name: 'Chart' }));
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('alert');
  await userEvent.click(screen.getByRole('radio', { name: 'Table' }));
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));

  await screen.findByText('there');
  expect(screen.getByRole('button', { name: 'Sent' })).toBeDisabled();
  expect(screen.queryByText('Format: Chart')).not.toBeInTheDocument();
  const { messages } = (await requests[2]?.json()) as { messages: ChatMessage[] };
  expect(messages.map(({ role }) => role)).toEqual(['user', 'user', 'assistant', 'user']);
  expect(messages.at(-1)).toMatchObject({ parts: [{ text: 'Format: Table' }] });
});

test('a tool can wait for permission', async () => {
  const { requests } = renderChat([
    streamed([
      { type: 'start', messageId: 'a1' },
      {
        type: 'tool-input-available',
        toolCallId: 'call1',
        toolName: 'delete_table',
        input: { table: 'sales' },
        dynamic: true,
      },
      { type: 'tool-approval-request', toolCallId: 'call1', approvalId: 'ok1' },
      { type: 'finish' },
    ]),
    streamed([{ type: 'start', messageId: 'a1' }, ...say('Deleted.')]),
  ]);
  await send('Delete it');
  await userEvent.click(await screen.findByRole('button', { name: 'Allow' }));

  expect(await screen.findByText('Deleted.')).toBeInTheDocument();
  const { messages } = (await requests[1]?.json()) as { messages: ChatMessage[] };
  expect(messages.at(-1)?.parts).toContainEqual(
    expect.objectContaining({
      state: 'approval-responded',
      approval: { id: 'ok1', approved: true },
    }),
  );
});

test('a missing sign-in is shown with a link to it', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const error =
    "Credential for user identity('me') is not found for the connection 'github'. " +
    'Please login first to the connection by visiting https://example.com/login';
  renderChat([
    streamed([
      { type: 'start', messageId: 'a1' },
      { type: 'data-error', data: error },
      { type: 'finish' },
    ]),
  ]);
  await send('Hi');
  await userEvent.click(await screen.findByRole('button', { name: 'Login' }));
  expect(open).toHaveBeenCalledWith('https://example.com/login', '_blank', expect.any(String));
});

test('an answer can be rated', async () => {
  const { requests } = renderChat([
    streamed([...HELLO, ...END]),
    new Response(null, { status: 204 }),
  ]);
  await send('Hi');
  const up = await screen.findByRole('button', { name: 'Thumbs up' });
  await userEvent.click(up);

  await vi.waitFor(() => expect(up).toHaveAttribute('aria-pressed', 'true'));
  expect(requests[1]?.url).toBe('http://localhost/api/chats/c1/messages/a1/rating');
  expect(await requests[1]?.json()).toEqual({ rating: 'up' });
});

test('choices from a model are used only when they can be drawn', () => {
  const group = { label: 'Format', options: ['Table', 'Chart', 'Table'] };
  expect(parseChoices({ groups: [group] })?.groups[0]?.options).toEqual(['Table', 'Chart']);
  expect(parseChoices({ groups: [{ label: 'Format', options: [] }] })).toBeNull();
  expect(parseChoices({ groups: [{ label: 'Format' }] })).toBeNull();
  expect(parseChoices('nonsense')).toBeNull();
});

test('a choices line is taken out of the text, also while it is arriving', () => {
  const line = '[[choices: {"groups":[{"label":"Pick [[a]]","options":["A","B"]}]}]]';
  expect(extractChoices(`Hi\n${line}\nbye`)).toMatchObject({
    text: 'Hi\n\nbye',
    choices: { groups: [{ label: 'Pick [[a]]' }] },
  });
  expect(extractChoices(`Hi\n${line.slice(0, 30)}`)).toEqual({ text: 'Hi', choices: null });
  expect(extractChoices('Hi [[choices: broken]] bye')).toEqual({ text: 'Hi  bye', choices: null });
});

test('groups chats by date, newest first', () => {
  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const chat = (id: string, days: number) => ({
    id,
    title: id,
    updatedAt: daysAgo(days).toISOString(),
  });
  const groups = groupChatsByDate([chat('old', 90), chat('now', 0), chat('week', 4)]);
  expect(groups.map(([label, chats]) => [label, chats.map(({ id }) => id)])).toEqual([
    ['Today', ['now']],
    ['Last 7 days', ['week']],
    ['Older than last month', ['old']],
  ]);
});
