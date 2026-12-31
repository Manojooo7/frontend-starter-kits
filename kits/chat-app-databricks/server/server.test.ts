// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import http, { type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { createApp, parseRoleGroups, readConfig, type ServerConfig } from './server.mjs';

const root = mkdtempSync(path.join(tmpdir(), 'app-'));
const distDir = path.join(root, 'dist');
mkdirSync(path.join(distDir, 'assets'), { recursive: true });
writeFileSync(path.join(distDir, 'index.html'), 'INDEX');
writeFileSync(path.join(distDir, 'assets', 'a.js'), 'JS');
writeFileSync(path.join(root, 'secret.txt'), 'SECRET');

const open: Server[] = [];
afterEach(() => {
  open.splice(0).forEach((server) => server.close());
});

async function listen(server: Server) {
  open.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
const start = (config: Partial<ServerConfig> = {}) =>
  listen(createApp({ distDir, roleGroups: [], ...config }));

const signedIn = {
  'x-forwarded-email': 'mia@example.com',
  'x-forwarded-user': '42',
  'x-forwarded-preferred-username': 'Mia',
  'x-forwarded-access-token': 'user-token',
};

test('serves files, falls back to index.html, but 404s a missing asset', async () => {
  const url = await start();
  const asset = await fetch(`${url}/assets/a.js`);
  expect(await asset.text()).toBe('JS');
  expect(asset.headers.get('cache-control')).toContain('immutable');

  const page = await fetch(`${url}/users`);
  expect(await page.text()).toBe('INDEX');
  expect(page.headers.get('cache-control')).toBe('no-cache');
  expect(page.headers.get('content-security-policy')).toContain("default-src 'self'");

  expect((await fetch(`${url}/assets/old.js`)).status).toBe(404);
});

test('never serves files outside dist', async () => {
  const url = await start();
  // fetch() tidies `..` away, so send the raw path.
  const body = await new Promise<string>((resolve) => {
    http.get(url, { path: '/%2e%2e/secret.txt' }, (res: IncomingMessage) => {
      res.setEncoding('utf8').on('data', resolve);
    });
  });
  expect(body).toBe('INDEX');
});

test('says who is signed in, and 401 when nobody is', async () => {
  const url = await start();
  const me = await fetch(`${url}/api/_app/me`, { headers: signedIn });
  expect(await me.json()).toEqual({
    id: '42',
    name: 'Mia',
    email: 'mia@example.com',
    roles: ['member'],
  });
  expect((await fetch(`${url}/api/_app/me`)).status).toBe(401);
});

test('takes roles from Databricks groups, and fails rather than guess', async () => {
  const databricksHost = await listen(
    http.createServer((req, res) => {
      const allowed = req.headers.authorization === 'Bearer user-token';
      res.writeHead(allowed ? 200 : 403);
      res.end(JSON.stringify({ groups: [{ display: 'app-admins' }, { display: 'other' }] }));
    }),
  );
  const roleGroups = parseRoleGroups('admin:app-admins, member:app-users');
  const url = await start({ databricksHost, roleGroups });
  const me = await fetch(`${url}/api/_app/me`, { headers: signedIn });
  expect(await me.json()).toMatchObject({ roles: ['admin'] });

  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const badToken = { ...signedIn, 'x-forwarded-access-token': 'wrong' };
  expect((await fetch(`${url}/api/_app/me`, { headers: badToken })).status).toBe(502);
  const noToken = { 'x-forwarded-email': 'mia@example.com' };
  expect((await fetch(`${url}/api/_app/me`, { headers: noToken })).status).toBe(502);
});

test("forwards API calls with the user's token and without the cookie", async () => {
  const apiUrl = await listen(
    http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk: Buffer) => (body += chunk.toString()));
      req.on('end', () => {
        res.writeHead(201, { 'content-type': 'application/json' });
        const { authorization, cookie } = req.headers;
        res.end(JSON.stringify({ url: req.url, method: req.method, body, authorization, cookie }));
      });
    }),
  );
  const url = await start({ apiUrl: `${apiUrl}/v1/` });
  const options = {
    method: 'POST',
    body: 'hello',
    headers: { ...signedIn, cookie: 'session=1', authorization: 'Bearer from-browser' },
  };
  const response = await fetch(`${url}/api/users?page=2`, options);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({
    url: '/v1/users?page=2',
    method: 'POST',
    body: 'hello',
    authorization: 'Bearer user-token',
  });

  const crossSite = { ...options, headers: { ...options.headers, 'sec-fetch-site': 'cross-site' } };
  expect((await fetch(`${url}/api/users`, crossSite)).status).toBe(403);
});

test('streams an answer as it arrives', async () => {
  let finish: () => void = () => undefined;
  const apiUrl = await listen(
    http.createServer((_req, res) => {
      res.write('first');
      finish = () => res.end('second');
    }),
  );
  const url = await start({ apiUrl });
  const reader = (await fetch(`${url}/api/stream`)).body!.getReader();
  // Resolves only if the first chunk isn't held back until the end.
  expect(new TextDecoder().decode((await reader.read()).value)).toBe('first');
  finish();
  expect(new TextDecoder().decode((await reader.read()).value)).toBe('second');
});

test('answers clearly when the API is missing or down', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  expect((await fetch(`${await start()}/api/users`)).status).toBe(404);
  const down = await start({ apiUrl: 'http://127.0.0.1:1' });
  expect((await fetch(`${down}/api/users`)).status).toBe(502);
});

test('the pretend login works on a laptop only', () => {
  const env = { DEV_USER_EMAIL: 'me@example.com' };
  expect(readConfig(env, '/x/server').devUserEmail).toBe('me@example.com');
  expect(readConfig({ ...env, DATABRICKS_APP_PORT: '8000' }, '/x').devUserEmail).toBeUndefined();
  expect(() => parseRoleGroups('admins')).toThrow('role:group-name');
});
