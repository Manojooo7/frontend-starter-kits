// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { useState } from 'react';
import type { ChatMessage } from '../types';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';

interface MessageEditorProps {
  message: ChatMessage;
  onCancel: () => void;
  onSave: (text: string) => void;
}

export function MessageEditor({ message, onCancel, onSave }: MessageEditorProps) {
  const [draft, setDraft] = useState(() =>
    message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join(''),
  );

  return (
    <div className="flex w-full flex-col gap-2">
      <Textarea
        data-testid="message-editor"
        aria-label="Edit message"
        className="field-sizing-content w-full resize-none overflow-hidden rounded-xl bg-transparent text-base! outline-hidden"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="flex flex-row justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          data-testid="message-editor-send-button"
          variant="primary"
          disabled={!draft.trim()}
          onClick={() => onSave(draft)}
        >
          Send
        </Button>
      </div>
    </div>
  );
}
