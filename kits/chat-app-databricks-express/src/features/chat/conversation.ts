import { Chat } from '@ai-sdk/react';
import { getChat } from './services';
import { chatTransport, CutShortError } from './transport';
import type { ChatMessage, SavedChatRecord } from './types';

/** An open chat. `saved` is what the server said about it when it was opened. */
export class Conversation extends Chat<ChatMessage> {
  readonly saved?: SavedChatRecord;

  constructor(id: string, onAnswered: () => void, saved?: SavedChatRecord) {
    super({
      id,
      messages: saved?.messages,
      transport: chatTransport,
      onFinish: onAnswered,
      onError: (error) => {
        // Only when the connection was lost. An answer that failed has nothing to pick up.
        if (error instanceof CutShortError && error.canResume) void this.reconnect();
      },
    });
    this.saved = saved;
    if (saved?.answering) void this.catchUp();
  }

  #reconnecting = false;

  /** Until it works, the screen says the answer was interrupted and offers Retry. */
  private async reconnect() {
    if (this.#reconnecting) return;
    this.#reconnecting = true;
    for (const seconds of [1, 3, 10]) {
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      if (this.status !== 'error') break; // The user pressed Retry.
      await this.catchUp({ interrupted: true });
    }
    this.#reconnecting = false;
  }

  /** Follows an answer the server is still writing, then takes over the saved chat. */
  private async catchUp(metadata?: { interrupted: boolean }) {
    await this.resumeStream({ metadata });
    const saved = await getChat(this.id).catch(() => null);
    const busy = this.status === 'submitted' || this.status === 'streaming';
    if (busy || !saved || saved.answering || saved.messages.at(-1)?.role !== 'assistant') return;
    this.messages = saved.messages;
    this.clearError();
  }
}
