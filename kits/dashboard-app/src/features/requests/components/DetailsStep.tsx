import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { CATEGORIES, DEPARTMENTS, PRIORITIES, type RequestDraft } from '../types';

function ChoiceField({
  name,
  label,
  options,
}: {
  name: 'category' | 'department' | 'priority';
  label: string;
  options: readonly string[];
}) {
  const { control } = useFormContext<RequestDraft>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger
              id={name}
              ref={field.ref}
              onBlur={field.onBlur}
              aria-invalid={fieldState.invalid}
            >
              <SelectValue placeholder="Choose one" />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

export function DetailsStep() {
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<RequestDraft>();
  const category = useWatch({ control, name: 'category' });

  return (
    <FieldGroup>
      <Field data-invalid={!!errors.title}>
        <FieldLabel htmlFor="title">Title</FieldLabel>
        <Input id="title" aria-invalid={!!errors.title} {...register('title')} />
        <FieldError errors={[errors.title]} />
      </Field>
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <ChoiceField name="category" label="Category" options={CATEGORIES} />
        <ChoiceField name="department" label="Department" options={DEPARTMENTS} />
      </div>
      {/* Only asked when it matters. The schema has the same rule. */}
      {category === 'Other' && (
        <Field data-invalid={!!errors.otherCategory}>
          <FieldLabel htmlFor="otherCategory">Describe the category</FieldLabel>
          <Input
            id="otherCategory"
            aria-invalid={!!errors.otherCategory}
            {...register('otherCategory')}
          />
          <FieldError errors={[errors.otherCategory]} />
        </Field>
      )}
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <ChoiceField name="priority" label="Priority" options={PRIORITIES} />
        <Field data-invalid={!!errors.neededBy}>
          <FieldLabel htmlFor="neededBy">Needed by</FieldLabel>
          <Input
            id="neededBy"
            type="date"
            aria-invalid={!!errors.neededBy}
            {...register('neededBy')}
          />
          <FieldError errors={[errors.neededBy]} />
        </Field>
      </div>
      <Field data-invalid={!!errors.reason}>
        <FieldLabel htmlFor="reason">Reason (optional)</FieldLabel>
        <Textarea id="reason" aria-invalid={!!errors.reason} {...register('reason')} />
        <FieldError errors={[errors.reason]} />
      </Field>
    </FieldGroup>
  );
}
