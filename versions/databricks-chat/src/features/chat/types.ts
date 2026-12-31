import type { UIMessage } from 'ai';

export type Rating = 'up' | 'down';

/** `rating` is what the user thought of an answer. `data-error` parts are errors shown in the chat. */
export type ChatMessage = UIMessage<{ rating?: Rating }, { error: string }>;

export interface ChatSummary {
  id: string;
  title: string;
  /** ISO date of the last message. */
  updatedAt: string;
}

export interface SavedChatRecord extends ChatSummary {
  messages: ChatMessage[];
}
