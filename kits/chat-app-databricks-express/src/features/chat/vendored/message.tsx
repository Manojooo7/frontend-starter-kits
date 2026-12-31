// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { memo, useMemo, useState } from 'react';
import { Streamdown } from 'streamdown/core';
import { cn } from '@/shared/utils';
import type { ChatMessage, Rating } from '../types';
import {
  createMessagePartSegments,
  formatNamePart,
  isNamePart,
} from './databricks-message-part-transformers';
import { Reasoning, ReasoningContent, ReasoningTrigger } from './elements/reasoning';
import type { Approval } from './hooks/use-approval';
import { isCredentialErrorMessage } from './lib/oauth-error-utils';
import { groupConsecutiveToolSegments, type ChatPart } from './lib/tool-group-segments';
import { MessageActions } from './message-actions';
import { MessageEditor } from './message-editor';
import { MessageError } from './message-error';
import { MessageOAuthError } from './message-oauth-error';
import { MessageTextPart } from './message-text-part';
import { MessageToolGroup } from './message-tool-parts';
import { sanitizeHref } from './databricks-message-citation';
import { Shimmer } from './ui/shimmer';

interface PreviewMessageProps {
  message: ChatMessage;
  isLoading: boolean;
  /** A choice form in this message may be sent. */
  canAnswer: boolean;
  /** The failed question that sending the form replaces. */
  replaces?: string;
  canEdit: boolean;
  readOnly: boolean;
  approval: Approval;
  onSend: (text: string, messageId?: string) => void;
  onRate: (messageId: string, rating: Rating) => Promise<void>;
  onRetry: () => void;
}

/** One block of a message that isn't a tool step. */
function Segment({
  parts,
  isUser,
  isLoading,
  canAnswer,
  onAnswer,
  onRetry,
}: {
  parts: ChatPart[];
  isUser: boolean;
  isLoading: boolean;
  canAnswer: boolean;
  onAnswer: (text: string) => void;
  onRetry: () => void;
}) {
  const [part] = parts;
  if (part?.type === 'reasoning' && part.text.trim()) {
    return (
      <Reasoning isStreaming={isLoading} defaultOpen={true} data-testid="message-reasoning">
        <ReasoningTrigger />
        <ReasoningContent>{part.text}</ReasoningContent>
      </Reasoning>
    );
  }
  if (part?.type === 'text') {
    if (isNamePart(part)) {
      return (
        <Streamdown className="text-muted-foreground mt-0 -mb-2 border-l-4 pl-2">
          {`# ${formatNamePart(part)}`}
        </Streamdown>
      );
    }
    return (
      <MessageTextPart
        parts={parts}
        isUser={isUser}
        isLoading={isLoading}
        canAnswer={canAnswer}
        onAnswer={onAnswer}
      />
    );
  }
  // Support for citations/annotations
  if (part?.type === 'source-url') {
    return (
      <a
        href={sanitizeHref(part.url)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-baseline text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
      >
        <sup className="text-xs">[{part.title || part.url}]</sup>
      </a>
    );
  }
  if (part?.type === 'data-error' && isCredentialErrorMessage(part.data)) {
    return <MessageOAuthError error={part.data} onRetry={onRetry} />;
  }
  return null;
}

/** Memoised: while an answer streams, only that message redraws. */
export const PreviewMessage = memo(function PreviewMessage({
  message,
  isLoading,
  canAnswer,
  replaces,
  canEdit,
  readOnly,
  approval,
  onSend,
  onRate,
  onRetry,
}: PreviewMessageProps) {
  const [editing, setEditing] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const isUser = message.role === 'user';

  // A missing sign-in is shown in place, with a Login button. Other errors go at the end.
  const errors = message.parts.flatMap((part) =>
    part.type === 'data-error' && !isCredentialErrorMessage(part.data) ? [part.data] : [],
  );
  const hasOnlyErrors = errors.length > 0 && errors.length === message.parts.length;
  const blocks = useMemo(
    () =>
      groupConsecutiveToolSegments(
        createMessagePartSegments(
          message.parts.filter(
            (part) => part.type !== 'data-error' || isCredentialErrorMessage(part.data),
          ),
        ),
      ),
    [message.parts],
  );

  return (
    <div
      data-testid={`message-${message.role}`}
      className="group/message w-full"
      data-role={message.role}
    >
      <span className="sr-only">{isUser ? 'You:' : 'Assistant:'}</span>
      <div
        className={cn(
          'flex w-full items-start gap-2 md:gap-3',
          isUser ? 'justify-end' : 'justify-start',
        )}
      >
        {isLoading && !isUser && message.parts.length === 0 && <AwaitingResponseMessage />}

        <div
          className={cn('flex min-w-0 flex-col gap-3', {
            'w-full': !isUser || editing,
            'max-w-[70%] sm:max-w-[min(fit-content,80%)]': isUser && !editing,
          })}
        >
          {editing ? (
            <MessageEditor
              message={message}
              onCancel={() => setEditing(false)}
              onSave={(text) => {
                setEditing(false);
                onSend(text, message.id);
              }}
            />
          ) : (
            blocks.map((block) =>
              block.kind === 'tool-group' ? (
                <MessageToolGroup
                  key={block.startIndex}
                  tools={block.tools}
                  isLoading={isLoading}
                  approval={approval}
                  canAnswer={canAnswer}
                  onAnswer={(text) => onSend(text, replaces)}
                />
              ) : (
                <Segment
                  key={block.index}
                  parts={block.parts}
                  isUser={isUser}
                  isLoading={isLoading}
                  canAnswer={canAnswer}
                  onAnswer={(text) => onSend(text, replaces)}
                  onRetry={onRetry}
                />
              ),
            )
          )}

          {!hasOnlyErrors && !isLoading && !editing && (
            <MessageActions
              message={message}
              onEdit={canEdit ? () => setEditing(true) : undefined}
              errorCount={errors.length}
              showErrors={showErrors}
              onToggleErrors={() => setShowErrors(!showErrors)}
              onRate={readOnly ? undefined : onRate}
            />
          )}

          {(hasOnlyErrors || showErrors) && (
            <div className="flex flex-col gap-2">
              {errors.map((error, index) => (
                <MessageError key={index} error={error} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export const AwaitingResponseMessage = () => (
  <div
    data-testid="message-assistant-loading"
    className="group/message w-full"
    data-role="assistant"
  >
    <div className="flex items-start justify-start gap-3">
      <Shimmer className="flex items-center">Generating response</Shimmer>
    </div>
  </div>
);
