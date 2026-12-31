import { getToolName, isToolUIPart } from 'ai';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { memo, useState } from 'react';
// The build without raw HTML: tags in an answer are shown as text, never rendered.
import { Streamdown } from 'streamdown/core';
import { appToast } from '@/shared/lib/toast';
import { safeUrl } from '@/shared/security/safeUrl';
import { Button } from '@/shared/ui/button';
import { CHOICES_TOOL, parseChoices } from '../choices';
import type { ChatMessage } from '../types';
import { ChoiceForm } from './ChoiceForm';
import { ToolCard } from './ToolCard';

interface MessageProps {
  message: ChatMessage;
  isStreaming: boolean;
  /** Sends a reply from a choice form. Missing once the form can't be answered any more. */
  onAnswer?: (text: string) => void;
}

const textOf = (message: ChatMessage) =>
  message.parts
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n\n')
    .trim();

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      appToast.error("The answer couldn't be copied.");
    }
  };
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={copied ? 'Copied' : 'Copy answer'}
      onClick={() => void copy()}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  );
}

type PartProps = Omit<MessageProps, 'message'> & { part: ChatMessage['parts'][number] };

function Part({ part, isStreaming, onAnswer }: PartProps) {
  if (part.type === 'text') {
    return <Streamdown isAnimating={isStreaming}>{part.text}</Streamdown>;
  }
  if (part.type === 'reasoning') {
    if (!part.text.trim()) return null;
    return (
      <details className="text-muted-foreground text-sm">
        <summary className="cursor-pointer">Reasoning</summary>
        <p className="mt-2 border-l-2 pl-3 whitespace-pre-wrap">{part.text}</p>
      </details>
    );
  }
  if (part.type === 'source-url') {
    return (
      <a
        href={safeUrl(part.url, { allowRelative: false }) ?? undefined}
        target="_blank"
        rel="noopener noreferrer"
        className="mr-3 text-sm underline"
      >
        {part.title ?? part.url}
      </a>
    );
  }
  if (isToolUIPart(part)) {
    const complete = part.state !== 'input-streaming';
    const choices = complete && getToolName(part) === CHOICES_TOOL && parseChoices(part.input);
    if (choices) return <ChoiceForm choices={choices} onAnswer={onAnswer} />;
    return <ToolCard part={part} isStreaming={isStreaming} />;
  }
  // Add your own part types here (files, `data-*`). Unknown ones are skipped.
  return null;
}

/** Memoised: while an answer streams, only that message redraws. */
export const Message = memo(function Message({ message, isStreaming, onAnswer }: MessageProps) {
  const text = textOf(message);

  if (message.role === 'user') {
    return (
      <div className="bg-muted ml-auto w-fit max-w-[80%] rounded-2xl px-4 py-2 wrap-anywhere whitespace-pre-wrap">
        <span className="sr-only">You: </span>
        {text}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-3 wrap-anywhere">
      <span className="sr-only">Assistant:</span>
      {message.parts.map((part, index) => (
        // Parts are only ever added at the end, so the position is a stable key.
        <Part key={index} part={part} isStreaming={isStreaming} onAnswer={onAnswer} />
      ))}
      {!isStreaming && text && <CopyButton text={text} />}
    </div>
  );
});
