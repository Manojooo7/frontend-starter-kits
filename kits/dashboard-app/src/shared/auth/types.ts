/**
 * The app's roles. Rename or extend per project; everything else (route guards,
 * nav, mocks) is typed from this list.
 */
export const ROLES = ['admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

export const isRole = (value: unknown): value is Role => ROLES.some((role) => role === value);

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: Role[];
}

/**
 * Everything the app needs from a login system. The hosting-specific
 * implementation lives in `src/app/auth/authClient.ts`; nothing else in the app
 * knows which one is in use, so changing the login means replacing that file.
 */
export interface AuthClient {
  /** The signed-in user, or null when nobody is signed in. Throws if it can't tell. */
  getUser: () => Promise<AuthUser | null>;
  /** Start sign-in. Usually leaves the page. */
  signIn: () => void | Promise<void>;
  /** End the session. Leave out when the platform owns it; the button is then hidden. */
  signOut?: () => void | Promise<void>;
  /**
   * Renew an expired session, if the login supports it. When present, a 401 is
   * retried once after this resolves. When absent, a 401 ends the session.
   */
  refresh?: () => Promise<unknown>;
}
