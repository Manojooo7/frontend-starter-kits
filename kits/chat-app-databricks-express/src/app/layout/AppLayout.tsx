import { Suspense } from 'react';
import { matchPath, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '@/app/router/routes';
import { ChatLayout, SidebarToggle } from '@/features/chat';
import { hasRole, useAuth } from '@/shared/auth';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { Spinner } from '@/shared/ui/spinner';

/** The chat's sidebar around every page. It links to each route that has a navLabel. */
export function AppLayout() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const fullHeight = ROUTES.some((route) => route.fullHeight && matchPath(route.path, pathname));
  // "New chat" is already the link to the chat.
  const links = ROUTES.flatMap(({ path, navLabel, roles }) =>
    navLabel && path !== '/chat' && hasRole(user, roles) ? [{ to: path, label: navLabel }] : [],
  );

  // resetKey clears a crashed page once the user navigates away.
  const page = (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<Spinner className="mx-auto mt-10 size-6" />}>
        <Outlet />
      </Suspense>
    </ErrorBoundary>
  );

  return (
    <ChatLayout appName="Chatbot" links={links}>
      {fullHeight ? (
        page
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="p-4 pb-0 md:hidden">
            <SidebarToggle forceOpenIcon />
          </div>
          <div className="mx-auto max-w-5xl px-4 py-8">{page}</div>
        </div>
      )}
    </ChatLayout>
  );
}
