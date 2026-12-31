import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { useAuth } from './authContext';

/** Blocks the page once the session is over, without throwing away what is on screen. */
export function SessionExpiredDialog() {
  const { expired, signIn } = useAuth();

  return (
    <AlertDialog open={expired}>
      <AlertDialogContent onEscapeKeyDown={(event) => event.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>You were signed out</AlertDialogTitle>
          <AlertDialogDescription>
            Your session ended. Sign in again to continue.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button onClick={() => void signIn()}>Sign in again</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
