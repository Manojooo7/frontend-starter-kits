// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import type { ChatStatus } from 'ai';
import { useRef, useState } from 'react';
import { appToast } from '@/shared/lib/toast';
import { DISCLAIMER, PLACEHOLDER } from '../config';
import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from './elements/prompt-input';
import { ArrowUpIcon, StopIcon } from './icons';
import { SuggestedActions } from './suggested-actions';
import { Button } from './ui/button';
import { DbIcon } from './ui/db-icon';

interface MultimodalInputProps {
  status: ChatStatus;
  onSend: (text: string) => void;
  onStop?: () => void;
  /** Show the suggestions under the box, for an empty chat. */
  suggestions?: boolean;
}

export function MultimodalInput({ status, onSend, onStop, suggestions }: MultimodalInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [input, setInput] = useState('');
  const busy = status === 'submitted' || status === 'streaming';

  const submitForm = (event: React.FormEvent) => {
    event.preventDefault();
    if (!input.trim()) return;
    if (busy) {
      appToast.error('Please wait for the model to finish its response!');
      return;
    }
    onSend(input);
    setInput('');
    if (window.innerWidth > 768) textareaRef.current?.focus();
  };

  return (
    <div className="relative flex w-full flex-col gap-4">
      <div className="w-full rounded-[24px] border-4 border-black/[0.02] dark:border-white/[0.02]">
        <PromptInput
          className="bg-background/75 rounded-[24px] border border-black/[0.08] p-4 backdrop-blur-sm transition-all duration-200 dark:border-white/[0.08]"
          onSubmit={submitForm}
        >
          <div className="flex flex-row items-start gap-1 sm:gap-2">
            <PromptInputTextarea
              data-testid="multimodal-input"
              aria-label="Message"
              ref={textareaRef}
              placeholder={PLACEHOLDER}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disableAutoResize={true}
              className="placeholder:text-muted-foreground h-11 grow resize-none [scrollbar-width:none] border-0! border-none! bg-transparent p-2 text-base ring-0 outline-none [-ms-overflow-style:none] focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none md:text-base [&::-webkit-scrollbar]:hidden"
              rows={1}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- the box is what a chat page is for
              autoFocus
            />
          </div>
          <PromptInputToolbar className="border-t-0! p-0 shadow-none dark:border-0 dark:border-transparent!">
            <PromptInputTools className="gap-0 sm:gap-0.5" />

            {busy && onStop ? (
              <Button
                data-testid="stop-button"
                aria-label="Stop"
                className="bg-foreground text-background hover:bg-foreground/90 disabled:bg-muted disabled:text-muted-foreground size-7 rounded-full p-1 transition-colors duration-200"
                onClick={(event) => {
                  event.preventDefault();
                  onStop();
                }}
              >
                <DbIcon icon={StopIcon} className="size-4" />
              </Button>
            ) : (
              <PromptInputSubmit
                data-testid="send-button"
                aria-label="Send"
                status={status}
                variant="tertiary"
                disabled={!input.trim()}
                className="bg-secondary text-foreground hover:bg-action-tertiary-background-hover disabled:text-muted-foreground size-8 rounded-full transition-colors duration-200 disabled:opacity-50"
              >
                <DbIcon icon={ArrowUpIcon} className="size-4" />
              </PromptInputSubmit>
            )}
          </PromptInputToolbar>
        </PromptInput>
      </div>

      <p className="text-muted-foreground -mt-2 text-center text-sm">{DISCLAIMER}</p>

      {suggestions && <SuggestedActions onSend={onSend} />}
    </div>
  );
}
