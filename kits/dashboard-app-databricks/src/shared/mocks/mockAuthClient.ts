import type { AuthClient, Role } from '@/shared/auth';

/** A pretend login for development. Starts signed in; a page reload signs back in. */
export function createMockAuthClient(role: Role): AuthClient {
  let signedIn = true;

  return {
    getUser: () =>
      Promise.resolve(
        signedIn
          ? { id: 'mock-user', name: 'Mock User', email: 'mock.user@example.com', roles: [role] }
          : null,
      ),
    signIn: () => {
      signedIn = true;
    },
    signOut: () => {
      signedIn = false;
    },
  };
}
