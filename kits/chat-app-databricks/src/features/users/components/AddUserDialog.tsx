import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ROLES } from '@/shared/auth';
import { emailSchema, nameSchema } from '@/shared/schemas';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { useCreateUser } from '../hooks';

const schema = z.object({ name: nameSchema, email: emailSchema, role: z.enum(ROLES) });

function AddUserForm({ onDone }: { onDone: () => void }) {
  const createUser = useCreateUser();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', role: 'member' as const },
  });

  // A failed save already shows a toast (apiClient); the form stays open to retry.
  const onSubmit = handleSubmit((values) => createUser.mutate(values, { onSuccess: onDone }));

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-6">
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="user-name">Name</FieldLabel>
          <Input id="user-name" aria-invalid={!!errors.name} {...register('name')} />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="user-email">Email</FieldLabel>
          <Input
            id="user-email"
            type="email"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
          <FieldError errors={[errors.email]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="user-role">Role</FieldLabel>
          <Controller
            control={control}
            name="role"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="user-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={createUser.isPending}>
          {createUser.isPending ? 'Adding…' : 'Add user'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AddUserDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Add user</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>They can use the app once they are added.</DialogDescription>
        </DialogHeader>
        {/* Unmounted when closed, so the form always opens empty. */}
        <AddUserForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
