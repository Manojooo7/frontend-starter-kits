import { afterEach, expect, test } from 'vitest';
import { api, setSessionRefresher } from '@/shared/lib/axios';
import { installMockApi, MockError, type MockRoute } from '@/shared/mocks/mockApi';
import { authClient } from './authClient';

const user = { id: '1', name: 'Mia', email: 'mia@example.com' };
const realAdapter = api.defaults.adapter;
const serve = (routes: MockRoute[]) => installMockApi(routes, 0);
const fail = (status: number) => () => {
  throw new MockError(status, {});
};

afterEach(() => {
  api.defaults.adapter = realAdapter;
  setSessionRefresher(undefined);
});

test('reads the user and ignores roles this app does not know', async () => {
  serve([
    {
      method: 'get',
      path: '/auth/me',
      handle: () => ({ ...user, roles: ['admin', 'auditor'] }),
    },
  ]);
  expect(await authClient.getUser()).toEqual({ ...user, roles: ['admin'] });
});

test('a returning visitor with an expired session is renewed, not signed out', async () => {
  let valid = false;
  setSessionRefresher(authClient.refresh);
  serve([
    {
      method: 'get',
      path: '/auth/me',
      handle: () => (valid ? { ...user, roles: [] } : fail(401)()),
    },
    {
      method: 'post',
      path: '/auth/refresh',
      handle: () => {
        valid = true;
      },
    },
  ]);
  expect(await authClient.getUser()).toMatchObject(user);
});

test('nobody signed in is null; a broken API is an error', async () => {
  setSessionRefresher(authClient.refresh);
  serve([{ method: 'get', path: '/auth/me', handle: fail(401) }]);
  expect(await authClient.getUser()).toBeNull();

  serve([{ method: 'get', path: '/auth/me', handle: fail(500) }]);
  await expect(authClient.getUser()).rejects.toThrow();
});

test('an HTML page answering in place of the API is an error, not a user', async () => {
  serve([{ method: 'get', path: '/auth/me', handle: () => '<!doctype html>' }]);
  await expect(authClient.getUser()).rejects.toThrow();
});
