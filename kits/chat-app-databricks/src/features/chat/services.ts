import type { AxiosRequestConfig } from 'axios';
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
 * Goes through the shared axios instance, so an answer gets the same cookies, CSRF
 * header, session refresh and error messages as every other call.
 */
async function openStream(request: AxiosRequestConfig, signal: AbortSignal) {
  try {
    const response = await api.request<ReadableStream<Uint8Array>>({
      ...request,
      signal,
      responseType: 'stream',
      headers: { Accept: 'text/event-stream' },
      // Answers can take minutes. The Stop button is the way out.
      timeout: 0,
      // Only fetch can hand over a response as it arrives. Mocks bring their own adapter.
      ...(env.useMocks ? {} : { adapter: 'fetch' }),
    });
    if (response.status === 204) return null;
    // Stop has to end the reading as well as the request.
    return response.data.pipeThrough(new TransformStream(), { signal });
  } catch (error) {
    await readErrorBody(error);
    throw error;
  }
}

/** Sends the conversation and returns the answer while it is being written. */
export async function requestAnswer(
  body: unknown,
  signal = new AbortController().signal,
): Promise<ReadableStream<Uint8Array>> {
  const stream = await openStream({ method: 'post', url: '/chat', data: body }, signal);
  if (!stream) throw new Error('The server sent no answer.');
  return stream;
}

/** The answer the server is writing right now, from its start. Null when there is none. */
export const requestRunningAnswer = (id: string, signal = new AbortController().signal) =>
  openStream({ url: `/chats/${encodeURIComponent(id)}/stream` }, signal);

export const stopAnswer = (id: string) =>
  // If this fails the answer is finished and saved, which does no harm.
  apiClient
    .post(`/chats/${encodeURIComponent(id)}/stop`, undefined, { silent: true })
    .catch(() => undefined);

export const rateAnswer = (chatId: string, messageId: string, rating: 'up' | 'down') =>
  apiClient.put(
    `/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/rating`,
    { rating },
  );

export const shareChat = (id: string, shared: boolean) =>
  apiClient.put(`/chats/${encodeURIComponent(id)}/shared`, { shared });
