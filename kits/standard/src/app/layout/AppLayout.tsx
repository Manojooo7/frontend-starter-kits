import { Suspense } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '@/app/router/routes';
import { hasRole, useAuth } from '@/shared/auth';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { env } from '@/shared/config/env';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { cn } from '@/shared/utils';

export function AppLayout() {
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-6 px-4 py-3">
          <span className="font-semibold">React Starter</span>
          <nav aria-label="Main" className="flex gap-6">
            {ROUTES.filter((route) => route.navLabel && hasRole(user, route.roles)).map((route) => (
              <NavLink
                key={route.path}
                to={route.path}
                end
                className={({ isActive }) =>
                  cn('text-sm', isActive ? 'text-foreground font-medium' : 'text-muted-foreground')
                }
              >
                {route.navLabel}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {env.useMocks && <Badge variant="outline">Mock data</Badge>}
            <span className="text-muted-foreground">{user?.email}</span>
            {signOut && (
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {/* resetKey clears a crashed page once the user navigates away. */}
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<Spinner className="mx-auto size-6" />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
