import type { Blocker } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';

interface LeaveDialogProps {
  /** From useLeaveGuard. */
  blocker: Blocker;
  /** Saves, and resolves with whether that worked. */
  onSave: () => Promise<boolean>;
  isSaving: boolean;
}

export function LeaveDialog({ blocker, onSave, isSaving }: LeaveDialogProps) {
  const saveAndLeave = async () => {
    if (await onSave()) blocker.proceed?.();
    else blocker.reset?.();
  };

  return (
    <AlertDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => !open && blocker.reset?.()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>Your latest changes are not saved yet.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <Button variant="outline" onClick={() => blocker.proceed?.()} disabled={isSaving}>
            Discard changes
          </Button>
          <Button onClick={() => void saveAndLeave()} disabled={isSaving}>
            Save and leave
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
