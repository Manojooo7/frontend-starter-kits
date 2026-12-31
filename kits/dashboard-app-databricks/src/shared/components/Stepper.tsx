import { Check } from 'lucide-react';
import { cn } from '@/shared/utils';

interface StepperProps {
  steps: readonly { id: string; title: string }[];
  current: number;
}

/** Shows where the user is in a multi-step form. */
export function Stepper({ steps, current }: StepperProps) {
  return (
    <ol aria-label="Progress" className="flex items-center gap-3">
      {steps.map(({ id, title }, index) => {
        const done = index < current;
        const isCurrent = index === current;
        return (
          <li
            key={id}
            aria-current={isCurrent ? 'step' : undefined}
            className="flex items-center gap-3 not-last:flex-1"
          >
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium',
                done && 'border-primary bg-primary text-primary-foreground',
                isCurrent && 'border-primary',
                !done && !isCurrent && 'text-muted-foreground',
              )}
            >
              {done ? <Check aria-hidden className="size-4" /> : index + 1}
            </span>
            {/* Phones only have room for the current step's name. */}
            <span
              className={cn(
                'text-sm whitespace-nowrap',
                isCurrent ? 'font-medium' : 'text-muted-foreground max-sm:sr-only',
              )}
            >
              {title}
              {done && <span className="sr-only"> (done)</span>}
            </span>
            {index < steps.length - 1 && (
              <span aria-hidden className={cn('h-px flex-1', done ? 'bg-primary' : 'bg-border')} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
