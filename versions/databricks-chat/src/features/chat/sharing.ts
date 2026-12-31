import { useMutation, useQueryClient } from '@tanstack/react-query';
import { appToast } from '@/shared/lib/toast';
import { shareChat } from './services';

/** Makes a chat readable by link, or private again. */
export function useShareChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, shared }: { id: string; shared: boolean }) => shareChat(id, shared),
    onSuccess: async (_, { id, shared }) => {
      void queryClient.invalidateQueries({ queryKey: ['chats'] });
      if (!shared) return void appToast.success('Only you can open this chat now.');
      const link = `${window.location.origin}/chat/${id}`;
      const copied = await navigator.clipboard.writeText(link).then(
        () => true,
        () => false,
      );
      const who = 'Anyone who can open this app can read this chat.';
      appToast.success(copied ? `Link copied. ${who}` : `Shared. ${who} Copy the page's address.`);
    },
  });
}
