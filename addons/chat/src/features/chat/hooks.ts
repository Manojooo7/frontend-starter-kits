import { Chat } from '@ai-sdk/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { deleteChat, getChat, getChats } from './services';
import { chatTransport } from './transport';
import type { ChatMessage, ChatSummary } from './types';

const CHATS_KEY = ['chats'];
const conversationKey = (id: string) => ['conversation', id];

export const useChats = () => useQuery({ queryKey: CHATS_KEY, queryFn: getChats });

/**
 * Open conversations live in the query cache, not in a component. An answer
 * keeps arriving while you look at another chat, and signing out clears them
 * with everything else.
 */
function useCreateConversation() {
  const queryClient = useQueryClient();
  return useCallback(
    (id: string, messages: ChatMessage[] = []) =>
      new Chat<ChatMessage>({
        id,
        messages,
        transport: chatTransport,
        // The server may have named the chat, and it moves to the top.
        onFinish: () => void queryClient.invalidateQueries({ queryKey: CHATS_KEY }),
      }),
    [queryClient],
  );
}

export function useConversation(id: string) {
  const createConversation = useCreateConversation();
  return useQuery({
    queryKey: conversationKey(id),
    queryFn: async () => createConversation(id, (await getChat(id)).messages),
    // The open conversation is newer than the saved one.
    staleTime: Infinity,
  });
}

export function useStartChat() {
  const queryClient = useQueryClient();
  const createConversation = useCreateConversation();

  return (text: string) => {
    const id = crypto.randomUUID();
    const conversation = createConversation(id);
    queryClient.setQueryData(conversationKey(id), conversation);
    // Listed at once; the server's own title replaces this when the answer ends.
    queryClient.setQueryData<ChatSummary[]>(
      CHATS_KEY,
      (chats) => chats && [{ id, title: text, updatedAt: new Date().toISOString() }, ...chats],
    );
    void conversation.sendMessage({ text });
    return id;
  };
}

export function useDeleteChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await queryClient.getQueryData<Chat<ChatMessage>>(conversationKey(id))?.stop();
      await deleteChat(id);
    },
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: conversationKey(id) });
      return queryClient.invalidateQueries({ queryKey: CHATS_KEY });
    },
  });
}
