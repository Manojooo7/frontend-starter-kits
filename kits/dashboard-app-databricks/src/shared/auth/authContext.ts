import { createContext, use } from 'react';
import type { AuthUser, Role } from './types';

export interface AuthState {
  user: AuthUser | null;
  isPending: boolean;
  isError: boolean;
  /** The session ended while the user was working. */
  expired: boolean;
  retry: () => void;
  signIn: () => Promise<void>;
  /** Undefined when this login has no sign-out. */
  signOut: (() => Promise<void>) | undefined;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>.');
  return auth;
}

/** True when the user has at least one of the roles. An empty list means "any signed-in user". */
export function hasRole(user: AuthUser | null, roles: readonly Role[] = []): boolean {
  if (!user) return false;
  return roles.length === 0 || roles.some((role) => user.roles.includes(role));
}
