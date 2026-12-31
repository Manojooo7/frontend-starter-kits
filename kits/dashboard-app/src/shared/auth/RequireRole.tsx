import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { hasRole, useAuth } from './authContext';
import type { Role } from './types';

/**
 * Shows its children only to users with one of the roles.
 *
 * This hides screens; it does not protect data. The API must check permissions
 * itself on every request.
 */
export function RequireRole({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (hasRole(user, roles)) return children;

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-xl font-medium">You can&apos;t open this page</h1>
      <p className="text-muted-foreground text-sm">
        Your account doesn&apos;t have access. Ask an administrator if you need it.
      </p>
      <Button asChild className="mt-2">
        <Link to="/">Go home</Link>
      </Button>
    </div>
  );
}
