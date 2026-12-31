// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { useChat } from '@ai-sdk/react';
import { useCallback } from 'react';
import { extractErrorMessage } from '@/shared/lib/axios';
import type { Conversation } from '../conversation';
import { useChats, useConversation, useStartChat } from '../hooks';
import { rateAnswer } from '../services';
import type { ChatMessage, Rating } from '../types';
import { ChatHeader } from './chat-header';
import { Greeting } from './greeting';
import { useApproval } from './hooks/use-approval';
import { Messages } from './messages';
import { MultimodalInput } from './multimodal-input';
import { Button } from './ui/button';

/** The empty screen. The first message creates the chat. */
export function NewChat({ onStarted }: { onStarted: (id: string) => void }) {
  const startChat = useStartChat();
  const send = (text: string) => onStarted(startChat(text));

  return (
    <div className="bg-background flex h-dvh min-w-0 flex-col">
      <ChatHeader empty />
      <div className="flex min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-4">
        <div className="m-auto flex w-full max-w-4xl flex-col">
          <Greeting />
          <MultimodalInput status="ready" onSend={send} suggestions />
        </div>
      </div>
    </div>
  );
}

export function SavedChat({ id }: { id: string }) {
  const { data: chat, error, isPending, refetch } = useConversation(id);
  if (chat) return <OpenChat chat={chat} />;

  return (
    <div className="bg-background flex h-dvh min-w-0 flex-col">
      <ChatHeader empty />
      <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
        {isPending ? (
          'Loading chat...'
        ) : (
          <div role="alert" className="flex flex-col items-center gap-3">
            <h1 className="text-foreground text-2xl font-bold">Error</h1>
            <p>{extractErrorMessage(error)}</p>
            <Button onClick={() => void refetch()}>Try again</Button>
          </div>
        )}
      </div>
    </div>
  );
}

// An agent that can't be reached may still end its stream normally, with a reply
// that holds only errors. Treat that as a failed send.
const isErrorOnlyReply = (message?: ChatMessage) =>
  message?.role === 'assistant' &&
  message.parts.length > 0 &&
  message.parts.every((part) => part.type === 'data-error' || part.type === 'step-start');

function OpenChat({ chat }: { chat: Conversation }) {
  const {
    messages,
    status,
    error,
    sendMessage,
    setMessages,
    regenerate,
    stop,
    addToolApprovalResponse,
  } = useChat({ chat, throttle: 100 });
  const { data: chats } = useChats();
  const chatId = chat.id;
  // Someone else's chat, shared by link.
  const readOnly = chat.saved?.readOnly ?? false;
  const approval = useApproval({ addToolApprovalResponse, sendMessage, readOnly });

  const last = messages.at(-1);
  const failed = status === 'error' || (status === 'ready' && isErrorOnlyReply(last));
  // Half an answer is on screen: say so. Otherwise say why there is none.
  const problem =
    status === 'error' && last?.role === 'user'
      ? extractErrorMessage(error)
      : 'Response interrupted.';

  // With a messageId, the new text replaces that question and everything after it.
  const send = useCallback(
    (text: string, messageId?: string) => void sendMessage({ text, messageId }),
    [sendMessage],
  );
  const rate = useCallback(
    async (messageId: string, rating: Rating) => {
      await rateAnswer(chatId, messageId, rating);
      setMessages((all) =>
        all.map((message) =>
          message.id === messageId
            ? { ...message, metadata: { ...message.metadata, rating } }
            : message,
        ),
      );
    },
    [chatId, setMessages],
  );
  const retry = useCallback(() => void regenerate(), [regenerate]);

  return (
    <div className="overscroll-behavior-contain bg-background flex h-dvh min-w-0 touch-pan-y flex-col">
      <ChatHeader title={chats?.find(({ id }) => id === chatId)?.title ?? chat.saved?.title} />

      <Messages
        status={status}
        messages={messages}
        sendFailed={failed}
        approval={approval}
        readOnly={readOnly}
        onSend={send}
        onRate={rate}
        onRetry={retry}
      />

      <div className="bg-background sticky bottom-0 z-1 mx-auto flex w-full max-w-4xl flex-col gap-2 border-t-0 px-2 pb-3 md:px-4 md:pb-4">
        {readOnly && (
          <p className="text-muted-foreground py-2 text-center text-sm">
            This is a shared chat. You can read it, but not add to it.
          </p>
        )}
        {failed && !readOnly && (
          <div
            role="alert"
            data-testid="response-interrupted"
            className="text-muted-foreground flex items-center gap-3 px-2 text-sm"
          >
            <span>{problem}</span>
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        )}
        {!readOnly && <MultimodalInput status={status} onSend={send} onStop={() => void stop()} />}
      </div>
    </div>
  );
}
