import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api, AUTH_LOGOUT_EVENT, setSessionRefresher } from './axios';

const reply = (config: InternalAxiosRequestConfig, status: number) => {
  const response = { status, statusText: '', data: 'ok', headers: new AxiosHeaders(), config };
  return status < 400
    ? Promise.resolve(response)
    : Promise.reject(new AxiosError('failed', undefined, config, null, response));
};

const onLogout = vi.fn();
let sessionValid = false;

beforeEach(() => {
  sessionValid = false;
  onLogout.mockClear();
  window.addEventListener(AUTH_LOGOUT_EVENT, onLogout);
  api.defaults.adapter = (config) => reply(config, sessionValid ? 200 : 401);
});
afterEach(() => {
  window.removeEventListener(AUTH_LOGOUT_EVENT, onLogout);
  setSessionRefresher(undefined);
});

test('renews an expired session once for several failed calls, then retries them', async () => {
  const refresh = vi.fn(() => {
    sessionValid = true;
    return Promise.resolve();
  });
  setSessionRefresher(refresh);

  const results = await Promise.all([api.get('/a'), api.get('/b')]);

  expect(results.map((result) => result.status)).toEqual([200, 200]);
  expect(refresh).toHaveBeenCalledOnce();
  expect(onLogout).not.toHaveBeenCalled();
});

test('announces the session is over when it cannot be renewed', async () => {
  setSessionRefresher(() => Promise.reject(new Error('expired')));
  await expect(api.get('/a')).rejects.toThrow();
  expect(onLogout).toHaveBeenCalled();
});

test('announces it straight away when the login has no renewal', async () => {
  await expect(api.get('/a')).rejects.toThrow();
  expect(onLogout).toHaveBeenCalledOnce();
});
