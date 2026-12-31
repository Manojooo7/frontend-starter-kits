import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { RequireAuth } from '@/app/layout/RequireAuth';
import { AUTH_LOGOUT_EVENT } from '@/shared/lib/axios';
import { AuthProvider, RequireRole, useAuth, type AuthClient, type AuthUser } from '@/shared/auth';

const member: AuthUser = { id: '1', name: 'Mia', email: 'mia@example.com', roles: ['member'] };

function SignOut() {
  const { signOut } = useAuth();
  return signOut ? <button onClick={() => void signOut()}>Sign out</button> : <p>No sign-out</p>;
}

function renderApp(client: Partial<AuthClient>) {
  const authClient: AuthClient = {
    getUser: () => Promise.resolve(member),
    signIn: vi.fn(),
    signOut: vi.fn(),
    ...client,
  };
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <AuthProvider client={authClient}>
          <RequireAuth>
            <p>Private</p>
            <SignOut />
            <RequireRole roles={['admin']}>
              <p>Admins only</p>
            </RequireRole>
          </RequireAuth>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return authClient;
}

test('shows the app to a signed-in user but not screens for other roles', async () => {
  renderApp({});
  expect(await screen.findByText('Private')).toBeInTheDocument();
  expect(screen.queryByText('Admins only')).not.toBeInTheDocument();
  expect(screen.getByText("You can't open this page")).toBeInTheDocument();
});

test('shows a role-gated screen to someone with the role', async () => {
  renderApp({ getUser: () => Promise.resolve({ ...member, roles: ['admin'] }) });
  expect(await screen.findByText('Admins only')).toBeInTheDocument();
});

test('shows sign-in when nobody is signed in', async () => {
  const client = renderApp({ getUser: () => Promise.resolve(null) });
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
  expect(client.signIn).toHaveBeenCalled();
  expect(screen.queryByText('Private')).not.toBeInTheDocument();
});

test('offers a retry, not sign-in, when the account check fails', async () => {
  renderApp({ getUser: () => Promise.reject(new Error('down')) });
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument();
});

test('tells a signed-in user when the session ends', async () => {
  renderApp({});
  await screen.findByText('Private');
  act(() => {
    window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT));
  });
  expect(await screen.findByText('You were signed out')).toBeInTheDocument();
});

test('returns to sign-in after signing out', async () => {
  renderApp({});
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(screen.queryByText('Private')).not.toBeInTheDocument());
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
});

test('has no sign-out when the login does not support it', async () => {
  renderApp({ signOut: undefined });
  expect(await screen.findByText('No sign-out')).toBeInTheDocument();
});
