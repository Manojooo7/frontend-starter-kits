// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { SUGGESTIONS } from '../config';
import { Suggestion } from './elements/suggestion';
import { LightbulbIcon } from './icons';

export const SuggestedActions = ({ onSend }: { onSend: (text: string) => void }) => (
  <div data-testid="suggested-actions" className="flex w-full flex-col">
    {SUGGESTIONS.map((suggestion, index) => (
      <div
        key={suggestion}
        className="animate-in border-border fill-mode-backwards fade-in slide-in-from-bottom-5 border-b duration-300"
        style={{ animationDelay: `${50 * index}ms` }}
      >
        <Suggestion
          suggestion={suggestion}
          variant="tertiary"
          onClick={onSend}
          className="text-muted-foreground hover:text-foreground h-auto w-full justify-start gap-2 rounded-none border-0 bg-transparent py-2 pl-0 text-left text-sm font-normal hover:bg-transparent"
        >
          <LightbulbIcon size={16} className="text-muted-foreground shrink-0" aria-hidden />
          {suggestion}
        </Suggestion>
      </div>
    ))}
  </div>
);
