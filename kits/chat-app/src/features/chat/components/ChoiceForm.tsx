import { useId, useState, type SubmitEvent } from 'react';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import type { Choices } from '../choices';

interface ChoiceFormProps {
  choices: Choices;
  /** Missing once the form can't be answered any more. */
  onAnswer?: (text: string) => void;
}

/** Questions from the agent, answered with a click. The answer is sent as a normal message. */
export function ChoiceForm({ choices, onAnswer }: ChoiceFormProps) {
  const formId = useId();
  const [values, setValues] = useState(() =>
    choices.groups.map(({ options, default: preset }) =>
      preset && options.includes(preset) ? preset : (options[0] ?? ''),
    ),
  );

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    onAnswer?.(choices.groups.map(({ label }, i) => `${label}: ${values.at(i)}`).join('\n'));
  };

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4 rounded-xl border p-4">
      {choices.groups.map(({ label, options }, group) => {
        const groupId = `${formId}-${group}`;
        return (
          <div key={groupId} className="space-y-2">
            <p id={groupId} className="text-sm font-medium">
              {label}
            </p>
            <RadioGroup
              aria-labelledby={groupId}
              value={values.at(group)}
              onValueChange={(value) => setValues((all) => all.with(group, value))}
              disabled={!onAnswer}
              className="flex flex-wrap gap-x-5 gap-y-3"
            >
              {options.map((option, index) => (
                <Label key={option} htmlFor={`${groupId}-${index}`} className="font-normal">
                  <RadioGroupItem id={`${groupId}-${index}`} value={option} />
                  {option}
                </Label>
              ))}
            </RadioGroup>
          </div>
        );
      })}
      <Button type="submit" size="sm" disabled={!onAnswer}>
        {choices.submit ?? 'Send'}
      </Button>
    </form>
  );
}
