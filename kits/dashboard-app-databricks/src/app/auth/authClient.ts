import { z } from 'zod';
import { isRole, type AuthClient } from '@/shared/auth';
import { api } from '@/shared/lib/axios';

/**
 * Login through Databricks Apps. The platform signs people in before the app
 * loads and tells the server in server/ who they are; this only asks that server.
 *
 * There is no signOut: the session belongs to the Databricks workspace.
 */
const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  roles: z.array(z.string()).transform((roles) => roles.filter(isRole)),
});

export const authClient: AuthClient = {
  getUser: async () => {
    try {
      const response = await api.get('/_app/me');
      return userSchema.parse(response.data);
    } catch (error) {
      if ((error as { response?: { status?: number } }).response?.status === 401) return null;
      throw error;
    }
  },
  // A full page load goes back through the platform's own sign-in.
  signIn: () => window.location.reload(),
};
