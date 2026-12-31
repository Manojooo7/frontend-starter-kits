import { useChat, type Chat } from '@ai-sdk/react';
import { ArrowDownIcon } from 'lucide-react';
import { useCallback } from 'react';
import { useStickToBottom } from 'use-stick-to-bottom';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { extractErrorMessage } from '@/shared/lib/axios';
import { Button } from '@/shared/ui/button';
import type { ChatMessage } from '../types';
import { Composer } from './Composer';
import { Message } from './Message';

const BROKEN_MESSAGE = (
  <p className="text-muted-foreground rounded-lg border px-3 py-2 text-sm">
    This message couldn&apos;t be displayed.
  </p>
);

export function Conversation({ chat }: { chat: Chat<ChatMessage> }) {
  const { messages, status, error, sendMessage, regenerate, stop } = useChat({
    chat,
    // Long answers arrive faster than anyone reads; don't redraw for every word.
    throttle: 50,
  });
  // Follows the answer as it grows, until the user scrolls up.
  const { scrollRef, contentRef, isAtBottom, scrollToBottom } = useStickToBottom({
    initial: 'instant',
    resize: 'instant',
  });

  const send = useCallback(
    (text: string) => {
      void sendMessage({ text });
      void scrollToBottom();
    },
    [sendMessage, scrollToBottom],
  );

  // Half an answer is on screen: say so. Otherwise say why there is none.
  const problem =
    messages.at(-1)?.role === 'assistant'
      ? 'The answer was interrupted.'
      : extractErrorMessage(error);
  const busy = status === 'submitted' || status === 'streaming';

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        {/* aria-busy: screen readers read an answer once it is complete, not word by word. */}
        <div
          ref={scrollRef}
          role="log"
          aria-label="Conversation"
          aria-busy={busy}
          className="h-full overflow-y-auto"
        >
          <div ref={contentRef} className="mx-auto max-w-3xl space-y-6 px-4 py-6">
            {messages.map((message, index) => {
              const isLast = index === messages.length - 1;
              return (
                <ErrorBoundary key={message.id} fallback={BROKEN_MESSAGE}>
                  <Message
                    message={message}
                    isStreaming={isLast && busy}
                    onAnswer={isLast && status === 'ready' ? send : undefined}
                  />
                </ErrorBoundary>
              );
            })}
            {status === 'submitted' && (
              <p className="text-muted-foreground animate-pulse text-sm">Thinking…</p>
            )}
            {status === 'error' && (
              <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-destructive">{problem}</span>
                <Button variant="outline" size="sm" onClick={() => void regenerate()}>
                  Retry
                </Button>
              </div>
            )}
          </div>
        </div>
        {!isAtBottom && (
          <Button
            variant="outline"
            size="icon"
            aria-label="Scroll to the latest message"
            onClick={() => void scrollToBottom()}
            className="bg-background absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full shadow-md"
          >
            <ArrowDownIcon />
          </Button>
        )}
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 pb-3">
        <Composer onSend={send} onStop={busy ? () => void stop() : undefined} />
      </div>
    </div>
  );
}
