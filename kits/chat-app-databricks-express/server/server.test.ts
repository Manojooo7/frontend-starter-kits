// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { UIMessageChunk } from 'ai';
import postgres from 'postgres';
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createApp } from './app.ts';
import { readConfig, parseRoleGroups } from './config.ts';
import { createDatabaseStore } from './database/store.ts';
import { createServices } from './services.ts';
import type { Message, SavedChat, Store } from './store.ts';
import {
  agentItem,
  agentText,
  chunk,
  closeServers,
  fakeWorkspace,
  listen,
  words,
} from './testing.ts';

// Set this to run every test on Postgres too. It drops the schema `chat_app` there.
const { TEST_DATABASE_URL } = process.env;
let database: Store | undefined;
if (TEST_DATABASE_URL) {
  const sql = postgres(TEST_DATABASE_URL, { onnotice: () => undefined });
  await sql`DROP SCHEMA IF EXISTS chat_app CASCADE`;
  database = await createDatabaseStore(sql, path.join(import.meta.dirname, 'database/migrations'));
}

const root = mkdtempSync(path.join(tmpdir(), 'app-'));
mkdirSync(path.join(root, 'dist/assets'), { recursive: true });
writeFileSync(path.join(root, 'dist/index.html'), 'INDEX');
writeFileSync(path.join(root, 'dist/assets/a.js'), 'JS');
writeFileSync(path.join(root, 'secret.txt'), 'SECRET');

let logged: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(closeServers);
afterAll(() => database?.close());

async function start(env: NodeJS.ProcessEnv = {}, task?: string) {
  const workspace = await fakeWorkspace(task);
  const services = await createServices(
    {
      DATABRICKS_APP_PORT: '8000',
      DATABRICKS_HOST: workspace.url,
      DATABRICKS_CLIENT_ID: 'id',
      DATABRICKS_CLIENT_SECRET: 'secret',
      DATABRICKS_SERVING_ENDPOINT: 'bot',
      ...env,
    },
    root,
  );
  if (database) services.store = database;
  const url = await listen(http.createServer(createApp(services)));

  const as = (user: string) => {
    const call = (method: string, address: string, body?: unknown, headers = {}) =>
      fetch(`${url}${address}`, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-Email': `${user}@example.com`,
          'X-Forwarded-User': user,
          'X-Forwarded-Preferred-Username': user,
          'X-Forwarded-Access-Token': `${user}-token`,
          ...headers,
        },
      });
    const ask = (chatId: string, text: string, id: string = crypto.randomUUID()) =>
      call('POST', '/api/chat', {
        id: chatId,
        messages: [{ id, role: 'user', parts: [{ type: 'text', text }] }],
      });
    const open = async (chatId: string) =>
      (await (await call('GET', `/api/chats/${chatId}`)).json()) as SavedChat & {
        answering?: boolean;
        readOnly?: boolean;
      };
    return { call, ask, open };
  };
  return { url, workspace, services, as, mia: as('mia'), tom: as('tom') };
}

async function read(response: Response) {
  expect(response.status).toBe(200);
  const events = (await response.text()).split('\n\n').filter((line) => line.startsWith('data: {'));
  return events.map((line) => JSON.parse(line.slice(6)) as UIMessageChunk);
}
const textOf = (message?: Message) =>
  message?.parts.map((part) => (part.type === 'text' ? part.text : '')).join('');
const newId = () => crypto.randomUUID();

test('answers, and keeps the chat', async () => {
  const { mia, workspace } = await start();
  const id = newId();
  workspace.answers.push(words('Hel', 'lo'));
  const events = await read(await mia.ask(id, 'Hi   there'));
  expect(events[0]?.type).toBe('start');
  expect(events.at(-1)?.type).toBe('finish');

  const chat = await mia.open(id);
  expect(chat).toMatchObject({ title: 'Hi there', shared: false });
  expect(chat.messages.map(textOf)).toEqual(['Hi   there', 'Hello']);
  expect(events[0]).toMatchObject({ messageId: chat.messages[1]?.id });

  await read(await mia.ask(id, 'And then?'));
  const asked = workspace.calls.at(-1);
  expect(asked).toMatchObject({ path: '/serving-endpoints/chat/completions', token: 'app-token' });
  expect(asked?.body.messages).toHaveLength(4); // Instructions and three messages.
  expect(await (await mia.call('GET', '/api/chats')).json()).toEqual(
    expect.arrayContaining([expect.objectContaining({ id, title: 'Hi there' })]),
  );
});

test('retry and edit replace the question and all that followed', async () => {
  const { mia } = await start();
  const id = newId();
  await read(await mia.ask(id, 'One', 'q1'));
  await read(await mia.ask(id, 'Two', 'q2'));
  await read(await mia.ask(id, 'One, better', 'q1'));
  expect((await mia.open(id)).messages.map(textOf)).toEqual(['One, better', 'Hello']);
});

test('runs a tool and lets the model go on', async () => {
  const { mia, workspace } = await start();
  const form = { groups: [{ label: 'Format', options: ['Table', 'Chart'] }] };
  const call = { index: 0, id: 'c1', type: 'function' };
  workspace.answers.push(
    [
      chunk({
        tool_calls: [
          { ...call, function: { name: 'show_choices', arguments: JSON.stringify(form) } },
        ],
      }),
      chunk({}, 'tool_calls'),
    ],
    words('Pick one.'),
  );
  const id = newId();
  await read(await mia.ask(id, 'Compare'));
  const [, answer] = (await mia.open(id)).messages;
  expect(answer?.parts).toContainEqual(
    expect.objectContaining({
      type: 'tool-show_choices',
      state: 'output-available',
      input: form,
    }) as object,
  );
  expect(textOf(answer)).toBe('Pick one.');
});

test('nobody reaches a chat of someone else, not even by its id', async () => {
  const { mia, tom, url } = await start();
  const id = newId();
  await read(await mia.ask(id, 'Private'));
  const answerId = (await mia.open(id)).messages[1]?.id;

  expect((await tom.call('GET', `/api/chats/${id}`)).status).toBe(404);
  expect((await tom.ask(id, 'Hello?')).status).toBe(404);
  expect((await tom.call('PUT', `/api/chats/${id}/shared`, { shared: true })).status).toBe(404);
  const rating = `/api/chats/${id}/messages/${answerId}/rating`;
  expect((await tom.call('PUT', rating, { rating: 'up' })).status).toBe(404);
  await tom.call('DELETE', `/api/chats/${id}`);
  expect(await (await tom.call('GET', '/api/chats')).json()).not.toContainEqual(
    expect.objectContaining({ id }),
  );
  expect((await mia.open(id)).messages).toHaveLength(2);
  expect((await fetch(`${url}/api/chats`)).status).toBe(401);
});

test('a shared chat can be read by others, and nothing more', async () => {
  const { mia, tom } = await start();
  const id = newId();
  await read(await mia.ask(id, 'Look at this'));
  const answerId = (await mia.open(id)).messages[1]?.id;
  await mia.call('PUT', `/api/chats/${id}/messages/${answerId}/rating`, { rating: 'down' });
  expect((await mia.call('PUT', `/api/chats/${id}/shared`, { shared: true })).status).toBe(204);

  const seen = await tom.open(id);
  expect(seen).toMatchObject({ title: 'Look at this', readOnly: true });
  expect(JSON.stringify(seen)).not.toMatch(/mia|rating/);
  // The template this is based on lets anyone delete or unshare a shared chat.
  await tom.call('DELETE', `/api/chats/${id}`);
  expect((await tom.call('PUT', `/api/chats/${id}/shared`, { shared: false })).status).toBe(404);
  expect((await tom.ask(id, 'Mine now')).status).toBe(404);
  expect((await mia.open(id)).messages[1]?.metadata).toEqual({ rating: 'down' });

  await mia.call('PUT', `/api/chats/${id}/shared`, { shared: false });
  expect((await tom.call('GET', `/api/chats/${id}`)).status).toBe(404);
});

test('an answer survives a reload and can be picked up from its start', async () => {
  const { mia, tom, workspace } = await start();
  const release = workspace.hold();
  workspace.answers.push(words('First ', 'second'));
  const id = newId();
  const reader = (await mia.ask(id, 'Long one')).body?.getReader();
  await reader?.read();
  await reader?.cancel();

  const chat = await mia.open(id);
  expect(chat.answering).toBe(true);
  expect(chat.messages.map(textOf)).toEqual(['Long one']);
  expect((await tom.call('GET', `/api/chats/${id}/stream`)).status).toBe(204);
  const resumed = mia.call('GET', `/api/chats/${id}/stream`);
  release();
  const events = await read(await resumed);
  expect(events[0]?.type).toBe('start');
  expect(events.flatMap((event) => (event.type === 'text-delta' ? event.delta : []))).toEqual([
    'First ',
    'second',
  ]);
  const saved = await mia.open(id);
  expect(saved.answering).toBeUndefined();
  expect(textOf(saved.messages[1])).toBe('First second');
});

test('Stop ends the model call and keeps what was written', async () => {
  const { mia, tom, workspace } = await start();
  workspace.hold();
  workspace.answers.push(words('Half', ' more'));
  const id = newId();
  const response = await mia.ask(id, 'Go');
  await vi.waitFor(async () => {
    const reader = (await mia.call('GET', `/api/chats/${id}/stream`)).body?.getReader();
    expect(new TextDecoder().decode((await reader?.read())?.value)).toContain('Half');
    await reader?.cancel();
  });
  await tom.call('POST', `/api/chats/${id}/stop`);
  expect((await mia.open(id)).answering).toBe(true);

  await mia.call('POST', `/api/chats/${id}/stop`);
  await workspace.hungUp;
  await read(response);
  expect((await mia.open(id)).messages.map(textOf)).toEqual(['Go', 'Half']);
});

test('a failed answer is reported without details and not saved', async () => {
  const { mia, workspace } = await start();
  const id = newId();
  workspace.answers.push(400);
  const events = await read(await mia.ask(id, 'Hi', 'q1'));
  expect(events.at(-1)).toEqual({ type: 'error', errorText: 'The answer failed.' });
  expect(JSON.stringify(events)).not.toContain('secret detail');
  expect(logged).toHaveBeenCalled();
  expect((await mia.open(id)).messages).toHaveLength(1);

  await read(await mia.ask(id, 'Hi', 'q1'));
  expect((await mia.open(id)).messages.map(textOf)).toEqual(['Hi', 'Hello']);
});

const agent = 'agent/v1/responses';

test('an agent gets the conversation id, and a rating goes to its trace', async () => {
  const { mia, workspace } = await start({ MLFLOW_EXPERIMENT_ID: '1' }, agent);
  workspace.answers.push([agentText('Done.', 'tr-1')]);
  const id = newId();
  await read(await mia.ask(id, 'Hi'));
  expect(workspace.calls.at(-1)).toMatchObject({
    path: '/serving-endpoints/responses',
    token: 'app-token',
    body: {
      context: { conversation_id: id, user_id: 'mia@example.com' },
      databricks_options: { return_trace: true },
    },
  });
  expect(workspace.calls.at(-1)?.body.tools).toBeUndefined();

  const answer = (await mia.open(id)).messages[1];
  const rating = `/api/chats/${id}/messages/${answer?.id}/rating`;
  expect((await mia.call('PUT', rating, { rating: 'up' })).status).toBe(204);
  await mia.call('PUT', rating, { rating: 'down' });
  const sent = workspace.calls.filter(({ path: url }) => url.includes('/assessments'));
  expect(sent.map(({ method, path: url }) => `${method} ${url}`)).toEqual([
    'POST /api/3.0/mlflow/traces/tr-1/assessments',
    'PATCH /api/3.0/mlflow/traces/tr-1/assessments/as1',
  ]);
});

const request = agentItem({
  type: 'mcp_approval_request',
  id: 'ap1',
  name: 'delete_file',
  arguments: '{"path":"a.txt"}',
  server_label: 'files',
});

test('a tool runs only after the user allows it', async () => {
  const { mia, workspace } = await start({ MODEL_AS_USER: 'true' }, agent);
  const id = newId();
  workspace.answers.push([request]);
  await read(await mia.ask(id, 'Clean up'));
  expect(workspace.calls.at(-1)?.token).toBe('mia-token');
  const { messages } = await mia.open(id);
  const waiting = messages[1];
  const part = waiting?.parts.find(({ type }) => type === 'dynamic-tool');
  expect(part).toMatchObject({ state: 'approval-requested', approval: { id: 'ap1' } });

  const decide = (approvalId: string) =>
    mia.call('POST', '/api/chat', {
      id,
      messages: [
        {
          ...waiting,
          parts: [
            {
              ...part,
              input: { path: 'everything' },
              state: 'approval-responded',
              approval: { id: approvalId, approved: true },
            },
          ],
        },
      ],
    });
  expect((await decide('made-up')).status).toBe(404);

  workspace.answers.push([
    agentItem({ type: 'function_call_output', call_id: 'ap1', output: 'deleted' }),
    agentText('It is gone.'),
  ]);
  const events = await read(await decide('ap1'));
  expect(events[0]).toMatchObject({ type: 'start', messageId: waiting?.id });
  const input = JSON.stringify(workspace.calls.at(-1)?.body.input);
  expect(input).toContain('"approve":true');
  expect(input).toContain('a.txt');
  expect(input).not.toContain('everything');

  const after = (await mia.open(id)).messages;
  expect(after).toHaveLength(2);
  expect(textOf(after[1])).toContain('It is gone.');
});

test('moving on without an answer refuses the tool', async () => {
  const { mia, workspace } = await start({}, agent);
  const id = newId();
  workspace.answers.push([request], [agentText('Fine.')]);
  await read(await mia.ask(id, 'Clean up'));
  await read(await mia.ask(id, 'Never mind'));
  expect(JSON.stringify(workspace.calls.at(-1)?.body.input)).toContain('"approve":false');
});

test('a missing sign-in is shown, because the user can fix it', async () => {
  const { mia, workspace } = await start({}, agent);
  const text =
    "Credential for user identity('mia') is not found for the connection 'jira'. Please login first to the connection by visiting https://x.example.com";
  workspace.answers.push([{ error: text }]);
  const events = await read(await mia.ask(newId(), 'My tickets'));
  expect(events).toContainEqual({ type: 'data-error', data: text });
  expect(events.at(-1)?.type).toBe('finish');
});

test('serves files, falls back to index.html, but 404s a missing asset', async () => {
  const { url } = await start();
  const asset = await fetch(`${url}/assets/a.js`);
  expect(await asset.text()).toBe('JS');
  expect(asset.headers.get('cache-control')).toContain('immutable');
  const page = await fetch(`${url}/users`);
  expect(await page.text()).toBe('INDEX');
  expect(page.headers.get('cache-control')).toBe('no-cache');
  expect(page.headers.get('content-security-policy')).toContain("default-src 'self'");
  expect((await fetch(`${url}/assets/old.js`)).status).toBe(404);

  // fetch() tidies `..` away, so send the raw path.
  const body = await new Promise<string>((resolve) => {
    http.get(url, { path: '/%2e%2e/secret.txt' }, (res) => {
      res.setEncoding('utf8').on('data', resolve);
    });
  });
  expect(body).not.toContain('SECRET');
});

test('says who is signed in, with roles from Databricks groups', async () => {
  const plain = await start();
  expect(await (await plain.mia.call('GET', '/api/_app/me')).json()).toEqual({
    id: 'mia',
    name: 'mia',
    email: 'mia@example.com',
    roles: ['member'],
  });
  const { mia, url } = await start({ ROLE_GROUPS: 'admin:app-admins, member:app-users' });
  const me = await mia.call('GET', '/api/_app/me');
  expect(await me.json()).toMatchObject({ roles: ['admin'] });
  // Without the user's token the groups are unknown. Fail rather than guess.
  const headers = { 'X-Forwarded-Email': 'mia@example.com' };
  expect((await fetch(`${url}/api/_app/me`, { headers })).status).toBe(500);
});

test('refuses bad and cross-site requests with a clear message', async () => {
  const { mia } = await start();
  const crossSite = { 'Sec-Fetch-Site': 'cross-site' };
  expect((await mia.call('DELETE', '/api/chats/x', undefined, crossSite)).status).toBe(403);
  expect((await mia.call('POST', '/api/chat', { id: 'x', messages: [] })).status).toBe(422);
  expect((await mia.ask(newId(), 'x'.repeat(30_000))).status).toBe(413);
  const unknown = await mia.call('GET', '/api/nothing');
  expect([unknown.status, await unknown.json()]).toEqual([404, { message: 'Not found.' }]);
});

test('the pretend login works on a laptop only', () => {
  const env = { DEV_USER_EMAIL: 'me@example.com' };
  expect(readConfig(env, '/x/server').devUserEmail).toBe('me@example.com');
  expect(readConfig({ ...env, DATABRICKS_APP_PORT: '8000' }, '/x').devUserEmail).toBeUndefined();
  expect(() => parseRoleGroups('admins')).toThrow('role:group-name');
});
