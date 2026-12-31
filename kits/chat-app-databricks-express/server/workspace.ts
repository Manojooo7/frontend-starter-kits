// Based on the server in databricks/app-templates, rewritten for this kit. License: ./LICENSE (Databricks use only).
/**
 * The address of the Databricks workspace and a token for it. In a deployed app that is
 * the app's own login. On a laptop it is DATABRICKS_TOKEN, or yours from the Databricks CLI.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

interface Token {
  value: string;
  expiresAt: number;
}

/** Keeps a token until five minutes before it ends. Calls at the same time share one request. */
function cached(load: () => Promise<Token>) {
  let current: Promise<Token> | undefined;
  return async () => {
    const token = await current;
    if (token && token.expiresAt - 5 * 60_000 > Date.now()) return token.value;
    current = load().catch((error: unknown) => {
      current = undefined;
      throw error;
    });
    return (await current).value;
  };
}

const withScheme = (host: string) =>
  new URL(/^https?:\/\//.test(host) ? host : `https://${host}`).origin;

export interface Workspace {
  host: () => Promise<string>;
  token: () => Promise<string>;
  /** A call to the Databricks REST API. As the app, unless given a user's token. */
  call: <T>(path: string, options?: CallOptions) => Promise<T>;
}

interface CallOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  token?: string;
}

export function connectWorkspace(env: NodeJS.ProcessEnv): Workspace {
  const profile = env.DATABRICKS_CONFIG_PROFILE;
  const cliArgs = () => {
    if (profile) return ['--profile', profile];
    if (env.DATABRICKS_HOST) return ['--host', withScheme(env.DATABRICKS_HOST)];
    throw new Error('Set DATABRICKS_CONFIG_PROFILE or DATABRICKS_HOST. See .env.example.');
  };
  const cli = async (...args: string[]) => {
    const { stdout } = await run('databricks', ['auth', ...args, ...cliArgs()]);
    return JSON.parse(stdout) as Record<string, unknown>;
  };

  let cliHost: Promise<string> | undefined;
  const host = () => {
    if (env.DATABRICKS_HOST) return Promise.resolve(withScheme(env.DATABRICKS_HOST));
    cliHost ??= cli('describe', '--output', 'json').then(({ details }) =>
      withScheme((details as { host: string }).host),
    );
    return cliHost;
  };

  const appToken = cached(async () => {
    const login = `${env.DATABRICKS_CLIENT_ID}:${env.DATABRICKS_CLIENT_SECRET}`;
    const response = await fetch(`${await host()}/oidc/v1/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(login).toString('base64')}` },
      body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'all-apis' }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`The app couldn't sign in to Databricks: ${response.status}`);
    const answer = (await response.json()) as { access_token: string; expires_in: number };
    return { value: answer.access_token, expiresAt: Date.now() + answer.expires_in * 1000 };
  });
  const cliToken = cached(async () => {
    const answer = await cli('token');
    return { value: String(answer.access_token), expiresAt: Date.parse(String(answer.expiry)) };
  });

  const token = () => {
    if (env.DATABRICKS_CLIENT_ID && env.DATABRICKS_CLIENT_SECRET) return appToken();
    return env.DATABRICKS_TOKEN ? Promise.resolve(env.DATABRICKS_TOKEN) : cliToken();
  };

  return {
    host,
    token,
    call: async <T>(path: string, { method = 'GET', body, token: own }: CallOptions = {}) => {
      const response = await fetch(`${await host()}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${own ?? (await token())}`,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) {
        throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
      }
      return (await response.json()) as T;
    },
  };
}
