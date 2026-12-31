import { QueryClient } from '@tanstack/react-query';

/**
 * App-wide TanStack Query client.
 *
 * Defaults are tuned for an admin tool:
 *  - `staleTime: 30s`  Data stays fresh for half a minute so navigating back
 *    to a screen doesn't fire a refetch immediately.
 *  - `gcTime: 5m`      Unused query data is garbage-collected after 5 minutes.
 *  - `retry: 1`        One retry on failure. Auth errors (401) are already
 *    handled by the axios response interceptor, so retrying them is wasted.
 *  - `refetchOnWindowFocus: false`  Admin screens don't need to refetch every
 *    time the user tabs away and back; it's noisy.
 *
 * Errors continue to surface through `apiClient`'s toast pipeline. If a
 * specific query/mutation needs different behaviour, override per-call.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      // One retry for network/5xx; a 4xx will fail the same way again.
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } }).response?.status;
        return failureCount < 1 && (status === undefined || status >= 500);
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
