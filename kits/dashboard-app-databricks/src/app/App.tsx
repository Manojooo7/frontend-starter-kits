import { QueryClientProvider } from '@tanstack/react-query';
import { RequireAuth } from '@/app/layout/RequireAuth';
import AppRoutes from '@/app/router/AppRoutes';
import { AuthProvider, type AuthClient } from '@/shared/auth';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { queryClient } from '@/shared/lib/queryClient';
import { Toaster } from '@/shared/ui/sonner';
import { TooltipProvider } from '@/shared/ui/tooltip';

export default function App({ authClient }: { authClient: AuthClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ErrorBoundary>
          <AuthProvider client={authClient}>
            <RequireAuth>
              <AppRoutes />
            </RequireAuth>
          </AuthProvider>
        </ErrorBoundary>
        <Toaster position="top-right" richColors />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
