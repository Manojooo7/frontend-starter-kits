// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { cn } from '@/shared/utils';
import { extractChoices, hasChoices } from '../choices';
import { ChoiceForm } from './choice-form';
import { joinMessagePartSegments } from './databricks-message-part-transformers';
import { MessageContent } from './elements/message';
import { Response } from './elements/response';
import type { ChatPart } from './lib/tool-group-segments';
import { Skeleton } from './ui/skeleton';

interface MessageTextPartProps {
  parts: ChatPart[];
  isUser: boolean;
  isLoading: boolean;
  canAnswer: boolean;
  onAnswer: (text: string) => void;
}

/** A block of text. An assistant's `[[choices: {...}]]` line becomes a form. */
export const MessageTextPart = ({
  parts,
  isUser,
  isLoading,
  canAnswer,
  onAnswer,
}: MessageTextPartProps) => {
  const raw = joinMessagePartSegments(parts);
  const { text, choices } = isUser ? { text: raw, choices: null } : extractChoices(raw);
  // While the reply with the form is still streaming, show a placeholder
  // instead of a form that can't be used yet.
  const formPending = !isUser && isLoading && hasChoices(raw);

  return (
    <div className="flex flex-col gap-3">
      <MessageContent
        data-testid="message-content"
        className={cn(
          'text-left text-base',
          isUser
            ? 'bg-secondary w-fit rounded-2xl px-3 py-2 wrap-anywhere'
            : 'bg-transparent px-0 py-0',
        )}
      >
        <Response isAnimating={isLoading}>{text}</Response>
      </MessageContent>
      {formPending && (
        <div
          data-testid="choice-form-placeholder"
          className="flex max-w-md flex-col gap-3 rounded-xl border p-4"
          aria-busy="true"
          aria-label="Loading options"
        >
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-24" />
        </div>
      )}
      {choices && !formPending && (
        <ChoiceForm choices={choices} disabled={!canAnswer} onSubmit={onAnswer} />
      )}
    </div>
  );
};
