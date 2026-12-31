// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import type { ChatStatus } from 'ai';
import { ArrowDownIcon } from 'lucide-react';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import type { ChatMessage, Rating } from '../types';
import { Conversation, ConversationContent } from './elements/conversation';
import type { Approval } from './hooks/use-approval';
import { useScrollToBottom } from './hooks/use-scroll-to-bottom';
import { AwaitingResponseMessage, PreviewMessage } from './message';

// One broken message shows this instead of taking the whole chat down.
const BROKEN_MESSAGE = (
  <div
    data-testid="message-error"
    className="border-border bg-muted/20 text-muted-foreground rounded-lg border px-3 py-2 text-sm"
  >
    This message couldn&apos;t be displayed.
  </div>
);

interface MessagesProps {
  status: ChatStatus;
  messages: ChatMessage[];
  /** The last request failed ("Response interrupted" is showing). */
  sendFailed: boolean;
  approval: Approval;
  /** Someone else's chat: nothing in it can be changed. */
  readOnly: boolean;
  onSend: (text: string, messageId?: string) => void;
  onRate: (messageId: string, rating: Rating) => Promise<void>;
  onRetry: () => void;
}

export function Messages({
  status,
  messages,
  sendFailed,
  approval,
  readOnly,
  onSend,
  onRate,
  onRetry,
}: MessagesProps) {
  const { containerRef, isAtBottom, scrollToBottom } = useScrollToBottom(status);
  const busy = status === 'submitted' || status === 'streaming';
  const lastIndex = messages.length - 1;
  const lastQuestion = messages.findLastIndex((message) => message.role === 'user');

  return (
    <div
      ref={containerRef}
      className="overscroll-behavior-contain -webkit-overflow-scrolling-touch flex-1 touch-pan-y overflow-y-scroll"
      style={{ overflowAnchor: 'none' }}
    >
      {/* aria-busy: screen readers read an answer once it is complete, not word by word. */}
      <Conversation
        aria-label="Conversation"
        aria-busy={busy}
        className="mx-auto flex max-w-4xl min-w-0 flex-col gap-4 md:gap-6"
      >
        <ConversationContent className="flex flex-col gap-4 px-4 py-4 md:gap-6">
          {messages.map((message, index) => {
            // The answer to this form failed: let the user send it again, in
            // place of the failed one.
            const formFailed = sendFailed && index === lastQuestion - 1;
            return (
              <ErrorBoundary key={message.id} fallback={BROKEN_MESSAGE}>
                <PreviewMessage
                  message={message}
                  isLoading={status === 'streaming' && index === lastIndex}
                  canAnswer={!busy && !readOnly && (index === lastIndex || formFailed)}
                  replaces={formFailed ? messages[lastQuestion]?.id : undefined}
                  canEdit={!busy && !readOnly}
                  readOnly={readOnly}
                  approval={approval}
                  onSend={onSend}
                  onRate={onRate}
                  onRetry={onRetry}
                />
              </ErrorBoundary>
            );
          })}

          {status === 'submitted' && messages.at(-1)?.role === 'user' && (
            <AwaitingResponseMessage />
          )}

          <div className="min-h-[24px] min-w-[24px] shrink-0" />
        </ConversationContent>
      </Conversation>

      {!isAtBottom && (
        <button
          className="bg-background hover:bg-muted absolute bottom-52 left-1/2 z-10 -translate-x-1/2 rounded-full border p-2 shadow-lg transition-colors"
          onClick={() => scrollToBottom('smooth')}
          type="button"
          data-testid="scroll-to-bottom-button"
          aria-label="Scroll to bottom"
        >
          <ArrowDownIcon className="size-4" />
        </button>
      )}
    </div>
  );
}
