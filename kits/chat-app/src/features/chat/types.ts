import type { UIMessage } from 'ai';

export type ChatMessage = UIMessage;

export interface ChatSummary {
  id: string;
  title: string;
  /** ISO date of the last message. */
  updatedAt: string;
}

export interface SavedChatRecord extends ChatSummary {
  messages: ChatMessage[];
  /** The answer is still being written. Only with RESUMABLE. */
  answering?: boolean;
}
