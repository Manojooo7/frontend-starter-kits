import { afterEach, beforeEach, expect, test } from 'vitest';
import { api, extractErrorMessage } from '@/shared/lib/axios';
import { installMockApi, MockError } from './mockApi';

const realAdapter = api.defaults.adapter;
beforeEach(() => {
  installMockApi(
    [
      { method: 'get', path: '/items/:id', handle: ({ params }) => ({ id: params.get('id') }) },
      { method: 'post', path: '/items', handle: ({ body }) => body },
      {
        method: 'delete',
        path: '/items/:id',
        handle: () => {
          throw new MockError(409, { message: 'Still in use.' });
        },
      },
    ],
    0,
  );
});
afterEach(() => {
  api.defaults.adapter = realAdapter;
});

test('matches path parameters and passes the body through', async () => {
  expect((await api.get('/items/a%20b')).data).toEqual({ id: 'a b' });
  expect((await api.post('/items', { name: 'x' })).data).toEqual({ name: 'x' });
});

test('mock errors reach the app like real API errors', async () => {
  const error: unknown = await api.delete('/items/1').catch((reason: unknown) => reason);
  expect(extractErrorMessage(error)).toBe('Still in use.');
});

test('a missing mock is a 404, never a real network call', async () => {
  await expect(api.get('/nope')).rejects.toMatchObject({ response: { status: 404 } });
});
