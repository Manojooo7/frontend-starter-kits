import type { DynamicToolUIPart, TextUIPart, UIMessageChunk } from 'ai';
import { MockError, type MockRoute } from '@/shared/mocks/mockApi';
import { CHOICES_TOOL } from './choices';
import type { ChatMessage, SavedChatRecord } from './types';

type AnswerPart = TextUIPart | DynamicToolUIPart;
type Step = { chunk: UIMessageChunk; wait: number };

const DAY = 24 * 60 * 60 * 1000;

const message = (role: ChatMessage['role'], parts: ChatMessage['parts']): ChatMessage => ({
  id: crypto.randomUUID(),
  role,
  parts,
});

const seed = (id: string, title: string, daysAgo: number, answer: string): SavedChatRecord => ({
  id,
  title,
  updatedAt: new Date(Date.now() - daysAgo * DAY).toISOString(),
  messages: [
    message('user', [{ type: 'text', text: title }]),
    message('assistant', [{ type: 'text', text: answer }]),
  ],
});

let chats = [
  seed(
    'mock-1',
    'Summarise the onboarding guide',
    1,
    'It has **three steps**: sign up, invite, start.',
  ),
  seed('mock-2', 'Draft a welcome email', 12, 'Subject: Welcome!\n\nWe are glad you are here.'),
];

const text = (value: string): AnswerPart => ({ type: 'text', text: value });
const tool = (toolName: string, input: unknown, output: unknown): AnswerPart => ({
  type: 'dynamic-tool',
  toolCallId: crypto.randomUUID(),
  toolName,
  state: 'output-available',
  input,
  output,
});

/** Canned answers, one for each thing the chat screen can show. */
function answerTo(question: string): AnswerPart[] {
  if (/compare|months/i.test(question)) {
    return [
      tool('query_sales', { months: 3 }, { rows: 3 }),
      text(
        'Sales grew every month:\n\n| Month | Sales |\n| --- | --- |\n| May | 120 |\n| June | 135 |\n| July | 150 |',
      ),
      tool(
        CHOICES_TOOL,
        {
          groups: [
            { label: 'Format', options: ['Table', 'Chart'] },
            { label: 'Region', options: ['All', 'North', 'South'], default: 'North' },
          ],
          submit: 'Continue',
        },
        'shown',
      ),
    ];
  }
  if (/what can you do/i.test(question)) {
    return [
      text(
        'This is a **mock answer**, so no model is involved. Try:\n\n' +
          '- "Compare the last three months" for a tool, a table and a choice form\n' +
          '- "Write a long answer" to try **Stop** and scrolling\n' +
          '- "Fail" to see a cut-off answer and **Retry**',
      ),
    ];
  }
  if (/long/i.test(question)) {
    const paragraph = 'This paragraph is here to make the answer longer than the screen. ';
    return [
      text(Array.from({ length: 30 }, (_, i) => `${i + 1}. ${paragraph.repeat(2)}`).join('\n\n')),
    ];
  }
  return [text(`You said:\n\n> ${question.replaceAll('\n', '\n> ')}`)];
}

function stepsFor(part: AnswerPart): Step[] {
  if (part.type === 'text') {
    const id = crypto.randomUUID();
    const words = part.text.split(/(?<=\s)/);
    return [
      { chunk: { type: 'text-start', id }, wait: 0 },
      ...words.map((delta): Step => ({ chunk: { type: 'text-delta', id, delta }, wait: 15 })),
      { chunk: { type: 'text-end', id }, wait: 0 },
    ];
  }
  const { toolCallId, toolName, input, output } = part;
  const isForm = toolName === CHOICES_TOOL;
  return [
    {
      chunk: { type: 'tool-input-available', toolCallId, toolName, input, dynamic: true },
      wait: 100,
    },
    {
      chunk: { type: 'tool-output-available', toolCallId, output, dynamic: true },
      wait: isForm ? 0 : 1200,
    },
  ];
}

/** Sends the events one by one, in the same format as a real server. */
function streamOf(steps: Step[], onSent: () => void) {
  const encoder = new TextEncoder();
  const queue = [...steps];
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const step = queue.shift();
      if (!step) {
        onSent();
        controller.close();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, step.wait));
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(step.chunk)}\n\n`));
    },
  });
}

function answer(body: unknown) {
  const { id, messages } = body as { id: string; messages: ChatMessage[] };
  const question = (messages.at(-1)?.parts ?? [])
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n');
  const known = chats.find((chat) => chat.id === id);
  const title = known?.title ?? question.slice(0, 60);
  const save = (all: ChatMessage[]) => {
    const updatedAt = new Date().toISOString();
    chats = [
      { ...known, id, title, updatedAt, messages: all },
      ...chats.filter((chat) => chat.id !== id),
    ];
  };
  save(messages);

  if (/\bfail\b/i.test(question)) {
    return streamOf(stepsFor(text('This answer stops halfway')).slice(0, -1), () => undefined);
  }

  const reply = message('assistant', answerTo(question));
  const steps: Step[] = [
    { chunk: { type: 'start', messageId: reply.id }, wait: 300 },
    ...(reply.parts as AnswerPart[]).flatMap(stepsFor),
    { chunk: { type: 'finish' }, wait: 0 },
  ];
  return streamOf(steps, () => save([...messages, reply]));
}

export const chatMocks: MockRoute[] = [
  {
    method: 'get',
    path: '/chats',
    handle: () => chats.map(({ messages: _, ...summary }) => summary),
  },
  {
    method: 'get',
    path: '/chats/:id',
    handle: ({ params }) => {
      const chat = chats.find(({ id }) => id === params.get('id'));
      if (!chat) throw new MockError(404, { message: 'This chat no longer exists.' });
      return chat;
    },
  },
  {
    method: 'delete',
    path: '/chats/:id',
    handle: ({ params }) => {
      chats = chats.filter(({ id }) => id !== params.get('id'));
      return null;
    },
  },
  { method: 'post', path: '/chat', handle: ({ body }) => answer(body) },
  // In mock mode closing the connection already stops the answer.
  { method: 'post', path: '/chats/:id/stop', handle: () => null },
];

chatMocks.push({
  method: 'put',
  path: '/chats/:id/messages/:messageId/rating',
  handle: ({ params, body }) => {
    const chat = chats.find(({ id }) => id === params.get('id'));
    const rated = chat?.messages.find(({ id }) => id === params.get('messageId'));
    if (!rated) throw new MockError(404, { message: 'This answer no longer exists.' });
    rated.metadata = body as ChatMessage['metadata'];
    return null;
  },
});

chatMocks.push({
  method: 'put',
  path: '/chats/:id/shared',
  handle: ({ params, body }) => {
    const chat = chats.find(({ id }) => id === params.get('id'));
    if (chat) chat.shared = (body as { shared: boolean }).shared;
    return null;
  },
});
