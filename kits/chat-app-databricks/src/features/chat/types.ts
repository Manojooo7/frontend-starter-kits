import type { UIMessage } from 'ai';

export type Rating = 'up' | 'down';

/** `rating` is what the user thought of an answer. `data-error` parts are errors shown in the chat. */
export type ChatMessage = UIMessage<{ rating?: Rating }, { error: string }>;

export interface ChatSummary {
  id: string;
  title: string;
  /** ISO date of the last message. */
  updatedAt: string;
  /** Anyone who can open the app can read it. Only with SHARING. */
  shared?: boolean;
}

export interface SavedChatRecord extends ChatSummary {
  messages: ChatMessage[];
  /** The answer is still being written. Only with RESUMABLE. */
  answering?: boolean;
  /** Someone else's shared chat. Only with SHARING. */
  readOnly?: boolean;
}
