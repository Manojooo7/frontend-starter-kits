// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { appToast } from '@/shared/lib/toast';
import { extractChoices } from '../choices';
import { RATINGS } from '../config';
import type { ChatMessage, Rating } from '../types';
import { Action, Actions } from './elements/actions';
import { CopyIcon, PencilIcon, ThumbsDownIcon, ThumbsUpIcon } from './icons';
import { DbIcon } from './ui/db-icon';

interface MessageActionsProps {
  message: ChatMessage;
  onEdit?: () => void;
  errorCount: number;
  showErrors: boolean;
  onToggleErrors: () => void;
  onRate?: (messageId: string, rating: Rating) => Promise<void>;
}

const textOf = (message: ChatMessage) =>
  extractChoices(
    message.parts
      .flatMap((part) => (part.type === 'text' ? [part.text] : []))
      .join('\n')
      .trim(),
  ).text;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    appToast.success('Copied to clipboard!');
  } catch {
    appToast.error("The text couldn't be copied.");
  }
}

function RatingButtons({
  message,
  onRate,
}: Required<Pick<MessageActionsProps, 'message' | 'onRate'>>) {
  const [saving, setSaving] = useState(false);
  const current = message.metadata?.rating;
  const rate = async (rating: Rating) => {
    setSaving(true);
    try {
      await onRate(message.id, rating);
    } catch {
      // The API client has already shown the error.
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <Action
        tooltip="Thumbs up"
        aria-pressed={current === 'up'}
        disabled={saving}
        onClick={() => void rate('up')}
        className={current === 'up' ? 'text-green-600' : ''}
        data-testid="thumbs-up-button"
      >
        <DbIcon icon={ThumbsUpIcon} />
      </Action>
      <Action
        tooltip="Thumbs down"
        aria-pressed={current === 'down'}
        disabled={saving}
        onClick={() => void rate('down')}
        className={current === 'down' ? 'text-red-600' : ''}
        data-testid="thumbs-down-button"
      >
        <DbIcon icon={ThumbsDownIcon} />
      </Action>
    </>
  );
}

export function MessageActions({
  message,
  onEdit,
  errorCount,
  showErrors,
  onToggleErrors,
  onRate,
}: MessageActionsProps) {
  const text = textOf(message);
  const copyButton = text && (
    <Action tooltip="Copy" onClick={() => void copy(text)}>
      <DbIcon icon={CopyIcon} />
    </Action>
  );

  // User messages get edit (on hover) and copy actions
  if (message.role === 'user') {
    return (
      <Actions className="-mr-0.5 justify-end">
        {onEdit && (
          <Action
            tooltip="Edit"
            onClick={onEdit}
            className="opacity-0 transition-opacity group-hover/message:opacity-100 focus-visible:opacity-100"
            data-testid="message-edit-button"
          >
            <DbIcon icon={PencilIcon} />
          </Action>
        )}
        {copyButton}
      </Actions>
    );
  }

  return (
    <Actions className="-ml-0.5">
      {copyButton}
      {RATINGS && onRate && <RatingButtons message={message} onRate={onRate} />}
      {errorCount > 0 && (
        <Action
          tooltip={showErrors ? 'Hide errors' : 'Show errors'}
          onClick={onToggleErrors}
          iconOnly={false}
        >
          <div className="flex items-center gap-1.5">
            {showErrors ? <ChevronUp /> : <ChevronDown />}
            <span className="text-xs">
              {errorCount} {errorCount === 1 ? 'error' : 'errors'}
            </span>
          </div>
        </Action>
      )}
    </Actions>
  );
}
