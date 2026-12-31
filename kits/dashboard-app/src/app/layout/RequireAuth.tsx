import type { ReactNode } from 'react';
import SignInPage from '@/pages/SignInPage';
import { SessionExpiredDialog, useAuth } from '@/shared/auth';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';

/** Everything below this needs a signed-in user. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isPending, isError, retry } = useAuth();

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="size-6" />
      </div>
    );
  }

  // "Couldn't check" is not "signed out": don't send people to sign in because the API is down.
  if (isError) {
    return (
      <div
        role="alert"
        className="flex min-h-screen flex-col items-center justify-center gap-3 text-center"
      >
        <h1 className="text-xl font-medium">We couldn&apos;t load your account</h1>
        <p className="text-muted-foreground text-sm">Check your connection and try again.</p>
        <Button onClick={retry}>Try again</Button>
      </div>
    );
  }

  if (!user) return <SignInPage />;

  return (
    <>
      {children}
      <SessionExpiredDialog />
    </>
  );
}
