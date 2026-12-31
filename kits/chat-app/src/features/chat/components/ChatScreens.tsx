import { extractErrorMessage } from '@/shared/lib/axios';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { GREETING, SUGGESTIONS } from '../config';
import { useConversation, useStartChat } from '../hooks';
import { Composer } from './Composer';
import { Conversation } from './Conversation';

/** The empty screen. The first message creates the chat. */
export function NewChat({ onStarted }: { onStarted: (id: string) => void }) {
  const startChat = useStartChat();
  const send = (text: string) => onStarted(startChat(text));

  return (
    <div className="flex h-full overflow-y-auto p-4">
      <div className="m-auto w-full max-w-3xl space-y-6">
        <h1 className="text-center text-2xl font-semibold">{GREETING}</h1>
        <Composer onSend={send} />
        <div className="flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((text) => (
            <Button key={text} variant="outline" size="sm" onClick={() => send(text)}>
              {text}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SavedChat({ id }: { id: string }) {
  const { data: chat, error, isPending, refetch } = useConversation(id);

  if (chat) return <Conversation chat={chat} />;
  if (isPending) return <Spinner className="mx-auto mt-10 size-6" />;

  return (
    <div
      role="alert"
      className="flex h-full flex-col items-center justify-center gap-3 text-center"
    >
      <h1 className="text-xl font-medium">This chat couldn&apos;t be opened</h1>
      <p className="text-muted-foreground text-sm">{extractErrorMessage(error)}</p>
      <Button onClick={() => void refetch()}>Try again</Button>
    </div>
  );
}
