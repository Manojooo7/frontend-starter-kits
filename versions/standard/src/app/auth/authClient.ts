import { z } from 'zod';
import { isRole, type AuthClient } from '@/shared/auth';
import { env } from '@/shared/config/env';
import { api } from '@/shared/lib/axios';

/**
 * Login through your own backend, which holds the session in an httpOnly
 * cookie. The backend can use any identity provider (Entra ID, Okta, ...); the
 * browser never sees a token.
 *
 * It must provide, under VITE_API_URL:
 *   GET  /auth/me        200 with the user below, or 401 when signed out
 *   GET  /auth/login     starts sign-in, then redirects to ?returnTo=
 *   POST /auth/refresh   renews the session cookie, or 401
 *   POST /auth/logout    ends the session
 *
 * `returnTo` comes from the URL, so the backend must accept only paths on this
 * site. Otherwise it is an open redirect.
 */
const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  // Roles this app doesn't know are ignored, so the backend can add some first.
  roles: z.array(z.string()).transform((roles) => roles.filter(isRole)),
});

export const authClient: AuthClient = {
  getUser: async () => {
    try {
      const response = await api.get('/auth/me');
      return userSchema.parse(response.data);
    } catch (error) {
      // A 401 got here only after `refresh` failed too: nobody is signed in.
      if ((error as { response?: { status?: number } }).response?.status === 401) return null;
      throw error;
    }
  },
  signIn: () => {
    const returnTo = window.location.pathname + window.location.search;
    window.location.assign(`${env.apiUrl}/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
  },
  signOut: async () => {
    await api.post('/auth/logout');
  },
  refresh: () => api.post('/auth/refresh', null, { skipAuthRefresh: true }),
};
