// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import { useId, useState } from 'react';
import { cn } from '@/shared/utils';
import type { ChoiceGroup, Choices } from '../choices';
import { Button } from './ui/button';

const answerTo = (group: ChoiceGroup, value: string | undefined, extra = '') => {
  const label = /[?:]$/.test(group.label) ? group.label : `${group.label}:`;
  const detail = value === group.textWhen && extra.trim() ? ` (${extra.trim()})` : '';
  return `${label} ${value}${detail}`;
};

function Group({
  group,
  value,
  onChange,
  extra,
  onExtraChange,
  disabled,
}: {
  group: ChoiceGroup;
  value: string | undefined;
  onChange: (value: string) => void;
  extra: string;
  onExtraChange: (extra: string) => void;
  disabled: boolean;
}) {
  // Radio names must be unique, or two forms on the page share a group.
  const id = useId();
  const textLabel = group.textPlaceholder ?? 'Type here';

  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="text-sm font-medium">{group.label}</legend>
      <div className="flex flex-wrap gap-2">
        {group.options.map((option) => (
          <label
            key={option}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm',
              value === option ? 'border-primary bg-primary/10' : 'border-border bg-background',
              disabled && 'cursor-default opacity-70',
            )}
          >
            <input
              type="radio"
              name={id}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="accent-primary"
            />
            {option}
          </label>
        ))}
      </div>
      {group.textWhen != null && value === group.textWhen && (
        <input
          type="text"
          aria-label={textLabel}
          placeholder={textLabel}
          value={extra}
          onChange={(event) => onExtraChange(event.target.value)}
          className="border-border bg-background rounded-lg border px-3 py-1.5 text-sm"
        />
      )}
    </fieldset>
  );
}

export function ChoiceForm({
  choices,
  disabled,
  onSubmit,
}: {
  choices: Choices;
  /** The form was answered, or can't be yet. */
  disabled: boolean;
  onSubmit: (text: string) => void;
}) {
  const { groups } = choices;
  const [values, setValues] = useState(() =>
    groups.map((group) =>
      group.default != null && group.options.includes(group.default)
        ? group.default
        : group.options[0],
    ),
  );
  const [extras, setExtras] = useState(() => groups.map(() => ''));
  const [sent, setSent] = useState(false);

  const submit = () => {
    setSent(true);
    onSubmit(groups.map((group, i) => answerTo(group, values[i], extras[i])).join('\n'));
  };

  return (
    <div
      data-testid="choice-form"
      className="border-border bg-muted/20 flex w-full max-w-md flex-col gap-4 rounded-xl border p-4"
    >
      {groups.map((group, i) => (
        <Group
          key={i}
          group={group}
          value={values[i]}
          onChange={(value) => setValues(values.with(i, value))}
          extra={extras[i] ?? ''}
          onExtraChange={(extra) => setExtras(extras.with(i, extra))}
          disabled={disabled}
        />
      ))}
      <div>
        <Button type="button" variant="primary" disabled={disabled} onClick={submit}>
          {sent && disabled ? 'Sent' : (choices.submit ?? 'Continue')}
        </Button>
      </div>
    </div>
  );
}
