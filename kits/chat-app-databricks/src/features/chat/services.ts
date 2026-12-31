import { env } from '@/shared/config/env';
import { api } from '@/shared/lib/axios';
import { apiClient } from '@/shared/lib/apiClient';
import type { ChatSummary, SavedChatRecord } from './types';

// The whole backend contract is in docs/CHAT.md.

export const getChats = () => apiClient.get<ChatSummary[]>('/chats');

// The page shows its own message when a chat can't be opened.
export const getChat = (id: string) =>
  apiClient.get<SavedChatRecord>(`/chats/${encodeURIComponent(id)}`, { silent: true });

export const deleteChat = (id: string) =>
  apiClient.delete(`/chats/${encodeURIComponent(id)}`, { success: 'Chat deleted' });

/** With a streamed response, an error's JSON body is a stream too. Read it, so its message can be shown. */
async function readErrorBody(error: unknown) {
  const response = (error as { response?: { data?: unknown } }).response;
  if (!(response?.data instanceof ReadableStream)) return;
  const text = await new Response(response.data).text();
  try {
    response.data = JSON.parse(text);
  } catch {
    response.data = undefined;
  }
}

/**
 * Sends the conversation and returns the answer while it is being written.
 *
 * Goes through the shared axios instance, so it gets the same cookies, CSRF
 * header, session refresh and error messages as every other call.
 */
export async function requestAnswer(
  body: unknown,
  signal: AbortSignal = new AbortController().signal,
): Promise<ReadableStream<Uint8Array>> {
  try {
    const response = await api.post<ReadableStream<Uint8Array>>('/chat', body, {
      signal,
      responseType: 'stream',
      headers: { Accept: 'text/event-stream' },
      // Answers can take minutes. The Stop button is the way out.
      timeout: 0,
      // Only fetch can hand over a response as it arrives. Mocks bring their own adapter.
      ...(env.useMocks ? {} : { adapter: 'fetch' }),
    });
    // Stop has to end the reading as well as the request.
    return response.data.pipeThrough(new TransformStream(), { signal });
  } catch (error) {
    await readErrorBody(error);
    throw error;
  }
}

export const rateAnswer = (chatId: string, messageId: string, rating: 'up' | 'down') =>
  apiClient.put(
    `/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/rating`,
    { rating },
  );
