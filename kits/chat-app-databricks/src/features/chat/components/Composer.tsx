import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { Button } from '@/shared/ui/button';
import { Textarea } from '@/shared/ui/textarea';
import { DISCLAIMER, PLACEHOLDER } from '../config';

interface ComposerProps {
  onSend: (text: string) => void;
  /** Set while an answer is on its way: Send becomes Stop. */
  onStop?: () => void;
}

export function Composer({ onSend, onStop }: ComposerProps) {
  const [text, setText] = useState('');
  const canSend = !onStop && text.trim() !== '';

  const send = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText('');
  };
  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    send();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // While an input method is composing (Japanese, Chinese, ...), Enter picks a word.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  return (
    <form onSubmit={onSubmit}>
      <div className="focus-within:border-ring focus-within:ring-ring/50 flex items-end gap-2 rounded-2xl border p-2 focus-within:ring-3">
        <Textarea
          aria-label="Message"
          placeholder={PLACEHOLDER}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- typing is what this screen is for
          autoFocus
          className="max-h-48 min-h-9 resize-none border-0 bg-transparent focus-visible:ring-0 dark:bg-transparent"
        />
        {onStop ? (
          <Button type="button" size="icon-lg" aria-label="Stop" onClick={onStop}>
            <SquareIcon className="fill-current" />
          </Button>
        ) : (
          <Button type="submit" size="icon-lg" aria-label="Send" disabled={!canSend}>
            <ArrowUpIcon />
          </Button>
        )}
      </div>
      <p className="text-muted-foreground mt-2 text-center text-xs">{DISCLAIMER}</p>
    </form>
  );
}
