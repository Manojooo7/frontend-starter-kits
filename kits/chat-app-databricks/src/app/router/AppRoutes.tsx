import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/app/layout/AppLayout';
import { RequireRole } from '@/shared/auth';
import { Spinner } from '@/shared/ui/spinner';
import { ROUTES } from './routes';

const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Spinner className="mx-auto mt-20 size-6" />}>
        <Routes>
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
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
