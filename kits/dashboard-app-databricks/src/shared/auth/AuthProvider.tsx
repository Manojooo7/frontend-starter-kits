import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AUTH_LOGOUT_EVENT, setSessionRefresher } from '@/shared/lib/axios';
import * as storage from '@/shared/security/storage';
import { AuthContext, type AuthState } from './authContext';
import type { AuthClient } from './types';

const USER_KEY = ['auth', 'user'];

export function AuthProvider({ client, children }: { client: AuthClient; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [expired, setExpired] = useState(false);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: USER_KEY,
    queryFn: () => {
      // Set here, not in an effect: this request may itself need the refresh.
      setSessionRefresher(client.refresh);
      return client.getUser();
    },
    staleTime: Infinity,
  });
  const user = data ?? null;

  // Any API call can find out the session is over. Only someone who was signed
  // in needs telling; a visitor just sees the sign-in page.
  useEffect(() => {
    if (!user) return undefined;
    const onLogout = () => setExpired(true);
    window.addEventListener(AUTH_LOGOUT_EVENT, onLogout);
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, onLogout);
  }, [user]);

  const endSession = useCallback(async () => {
    await client.signOut?.();
    // Never leave one user's data in memory or storage for the next one.
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== USER_KEY[0] });
    storage.clear();
    queryClient.setQueryData(USER_KEY, null);
  }, [client, queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      isPending,
      isError,
      expired,
      retry: () => void refetch(),
      signIn: async () => {
        await client.signIn();
        setExpired(false);
        await queryClient.invalidateQueries({ queryKey: USER_KEY });
      },
      signOut: client.signOut && endSession,
    }),
    [client, endSession, expired, isError, isPending, queryClient, refetch, user],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
