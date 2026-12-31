import { DefaultChatTransport, type ChatTransport, type UIMessageChunk } from 'ai';
import { requestAnswer } from './services';
import type { ChatMessage } from './types';

/**
 * A server that crashes or a proxy that times out can close the connection
 * without an error, and half an answer then looks like a whole one. A complete
 * answer always ends with a `finish` event, so anything else is a failure.
 */
export function failIfCutShort() {
  let complete = false;
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform(chunk, controller) {
      if (chunk.type === 'finish' || chunk.type === 'abort') complete = true;
      controller.enqueue(chunk);
    },
    flush(controller) {
      if (!complete) controller.error(new Error('The answer was cut short.'));
    },
  });
}

class AnswerParser extends DefaultChatTransport<ChatMessage> {
  parse(stream: ReadableStream<Uint8Array>) {
    return this.processResponseStream(stream).pipeThrough(failIfCutShort());
  }
}

const parser = new AnswerParser();

export const chatTransport: ChatTransport<ChatMessage> = {
  sendMessages: async ({ chatId, messages, abortSignal }) =>
    parser.parse(await requestAnswer({ id: chatId, messages }, abortSignal)),
  // Picking up an answer after a page reload needs server support. See docs/CHAT.md.
  reconnectToStream: () => Promise.resolve(null),
};
