import { lazy, Suspense } from 'react';
import {
  createBrowserRouter,
  createRoutesFromElements,
  Outlet,
  Route,
  RouterProvider,
  useRouteError,
} from 'react-router-dom';
import { AppLayout } from '@/app/layout/AppLayout';
import { RequireRole } from '@/shared/auth';
import { Spinner } from '@/shared/ui/spinner';
import { ROUTES } from './routes';

const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

function Root() {
  return (
    <Suspense fallback={<Spinner className="mx-auto mt-20 size-6" />}>
      <Outlet />
    </Suspense>
  );
}

/** Hands the error to the app's own ErrorBoundary instead of the router's plain page. */
function Rethrow(): never {
  throw useRouteError();
}

// A data router, because only that kind can stop someone leaving an unsaved form
// (see useLeaveGuard). Created once: a new router would restart the app.
const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Root />} errorElement={<Rethrow />}>
      <Route element={<AppLayout />}>
        {ROUTES.map(({ path, Page, roles = [] }) => (
          <Route
            key={path}
            path={path}
            element={
              <RequireRole roles={roles}>
                <Page />
              </RequireRole>
            }
          />
        ))}
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Route>,
  ),
);

export default function AppRoutes() {
  return <RouterProvider router={router} />;
}
