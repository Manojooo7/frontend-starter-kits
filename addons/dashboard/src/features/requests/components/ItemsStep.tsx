import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/shared/ui/button';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { formatMoney } from '@/shared/utils/format';
import { EMPTY_ITEM, requestTotal } from '../draft';
import type { RequestDraft } from '../types';

// An empty number field is null, not NaN, so it survives being sent as JSON.
const asNumber = {
  setValueAs: (value: unknown) => (value === '' || value === null ? null : Number(value)),
};

function ItemFields({ index, onRemove }: { index: number; onRemove: () => void }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<RequestDraft>();
  const error = errors.items?.[index];
  const id = (name: string) => `items-${index}-${name}`;

  return (
    <li className="grid items-start gap-4 border-b pb-4 sm:grid-cols-[1fr_6rem_8rem_auto]">
      <Field data-invalid={!!error?.name}>
        <FieldLabel htmlFor={id('name')}>Item {index + 1}</FieldLabel>
        <Input id={id('name')} aria-invalid={!!error?.name} {...register(`items.${index}.name`)} />
        <FieldError errors={[error?.name]} />
      </Field>
      <Field data-invalid={!!error?.quantity}>
        <FieldLabel htmlFor={id('quantity')}>Quantity</FieldLabel>
        <Input
          id={id('quantity')}
          type="number"
          min={1}
          aria-invalid={!!error?.quantity}
          {...register(`items.${index}.quantity`, asNumber)}
        />
        <FieldError errors={[error?.quantity]} />
      </Field>
      <Field data-invalid={!!error?.unitPrice}>
        <FieldLabel htmlFor={id('unitPrice')}>Unit price</FieldLabel>
        <Input
          id={id('unitPrice')}
          type="number"
          min={0}
          step="0.01"
          aria-invalid={!!error?.unitPrice}
          {...register(`items.${index}.unitPrice`, asNumber)}
        />
        <FieldError errors={[error?.unitPrice]} />
      </Field>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="sm:mt-6"
        aria-label={`Remove item ${index + 1}`}
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

export function ItemsStep() {
  const {
    control,
    formState: { errors },
  } = useFormContext<RequestDraft>();
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });

  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {fields.map((field, index) => (
          <ItemFields key={field.id} index={index} onRemove={() => remove(index)} />
        ))}
      </ul>
      {/* An error about the list itself, such as "Add at least one item." */}
      <FieldError errors={[errors.items?.root ?? errors.items]} />
      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" onClick={() => append(EMPTY_ITEM)}>
          <Plus /> Add item
        </Button>
        <p className="text-sm font-medium tabular-nums">
          Total: {formatMoney(requestTotal(items))}
        </p>
      </div>
    </div>
  );
}
