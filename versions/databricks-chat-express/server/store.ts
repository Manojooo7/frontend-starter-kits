/** Saved chats. `database/` keeps them in Postgres; the one below forgets them at a restart. */
import type { UIMessage } from 'ai';

export type Rating = 'up' | 'down';
export type Message = UIMessage<{ rating?: Rating }, { error: string }>;

export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: string;
  shared: boolean;
}

export interface SavedChat extends ChatSummary {
  userId: string;
  messages: Message[];
}

/** Where Databricks keeps the record of how an answer was made, and what the user thought of it. */
export interface Trace {
  traceId: string | null;
  assessmentId: string | null;
}

/** Methods with a `userId` change only that user's own chats. The rest expect you to have checked. */
export interface Store {
  /** Newest first. */
  list: (userId: string) => Promise<ChatSummary[]>;
  /** Anyone's chat. Check `userId` and `shared` before showing it. */
  find: (chatId: string) => Promise<SavedChat | null>;
  /**
   * Saves a question, creating the chat if it is new. A question it already has (Retry, Edit)
   * replaces the old one and everything after it. Returns the whole conversation, or null if
   * the chat is someone else's.
   */
  addQuestion: (userId: string, chatId: string, question: Message) => Promise<Message[] | null>;
  /**
   * Saves an answer after the message `afterId`, or in its place if it is the same message.
   * Does nothing if the chat was deleted or has moved on in the meantime.
   */
  saveAnswer: (chatId: string, afterId: string, answer: Message, traceId?: string) => Promise<void>;
  /** Null if there is no such answer. */
  rate: (userId: string, chatId: string, messageId: string, to: Rating) => Promise<Trace | null>;
  saveAssessment: (chatId: string, messageId: string, assessmentId: string) => Promise<void>;
  /** False if there is no such chat. */
  share: (userId: string, chatId: string, shared: boolean) => Promise<boolean>;
  remove: (userId: string, chatId: string) => Promise<void>;
  close: () => Promise<void>;
}

export const LIST_LIMIT = 100;

export function titleOf(question: Message) {
  const text = question.parts.map((part) => (part.type === 'text' ? part.text : '')).join(' ');
  return text.trim().replaceAll(/\s+/g, ' ').slice(0, 60);
}

/** For trying things out without a database. */
export function createMemoryStore(): Store {
  const chats = new Map<string, SavedChat>();
  const traces = new Map<string, Trace>();
  const own = (userId: string, chatId: string) => {
    const chat = chats.get(chatId);
    return chat?.userId === userId ? chat : undefined;
  };
  // Copies in and out, like a real database: callers can't change what is saved.
  const put = (chat: SavedChat) => void chats.set(chat.id, structuredClone(chat));
  const now = () => new Date().toISOString();

  const actions: { [K in keyof Store]: (...args: Parameters<Store[K]>) => unknown } = {
    list: (userId) =>
      [...chats.values()]
        .filter((chat) => chat.userId === userId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, LIST_LIMIT)
        .map(({ id, title, updatedAt, shared }) => ({ id, title, updatedAt, shared })),
    find: (chatId) => structuredClone(chats.get(chatId)) ?? null,
    addQuestion: (userId, chatId, question) => {
      const chat = chats.get(chatId);
      if (chat && chat.userId !== userId) return null;
      const saved = chat?.messages ?? [];
      const at = saved.findIndex(({ id }) => id === question.id);
      const messages = [...(at < 0 ? saved : saved.slice(0, at)), question];
      const title = chat?.title ?? titleOf(question);
      put({ shared: false, ...chat, id: chatId, userId, title, updatedAt: now(), messages });
      return structuredClone(messages);
    },
    saveAnswer: (chatId, afterId, answer, traceId) => {
      const chat = chats.get(chatId);
      if (!chat || chat.messages.at(-1)?.id !== afterId) return;
      const before = answer.id === afterId ? chat.messages.slice(0, -1) : chat.messages;
      put({ ...chat, updatedAt: now(), messages: [...before, answer] });
      traces.set(`${chatId}/${answer.id}`, { traceId: traceId ?? null, assessmentId: null });
    },
    rate: (userId, chatId, messageId, rating) => {
      const answer = own(userId, chatId)?.messages.find(({ id }) => id === messageId);
      if (answer?.role !== 'assistant') return null;
      answer.metadata = { ...answer.metadata, rating };
      return traces.get(`${chatId}/${messageId}`) ?? { traceId: null, assessmentId: null };
    },
    saveAssessment: (chatId, messageId, assessmentId) => {
      const trace = traces.get(`${chatId}/${messageId}`);
      if (trace) trace.assessmentId = assessmentId;
    },
    share: (userId, chatId, shared) => {
      const chat = own(userId, chatId);
      if (chat) chat.shared = shared;
      return Boolean(chat);
    },
    remove: (userId, chatId) => {
      if (own(userId, chatId)) chats.delete(chatId);
    },
    close: () => undefined,
  };
  // The interface is asynchronous because a real database is.
  return Object.fromEntries(
    Object.entries(actions).map(([key, action]) => [
      key,
      (...args: unknown[]) => Promise.resolve((action as (...all: unknown[]) => unknown)(...args)),
    ]),
  ) as unknown as Store;
}
