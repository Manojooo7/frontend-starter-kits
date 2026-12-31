/**
 * The small server Databricks Apps needs to run a static React app. No npm
 * packages, so there is nothing to install when the app starts.
 *
 *   /api/_app/me   who is signed in, from the headers Databricks adds
 *   /api/*         forwarded to API_URL with the user's own token
 *   everything else: the built files, falling back to index.html
 *
 * The identity headers can be trusted only because Databricks sits in front and
 * sets them. Do not expose this server directly to the internet.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';

const TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
  ['.txt', 'text/plain; charset=utf-8'],
]);

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

// Headers about one connection, not the request; a proxy must not pass them on.
const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** "admin:group-a,member:group-b" → [['admin', 'group-a'], ['member', 'group-b']] */
export function parseRoleGroups(text = '') {
  return text
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const at = pair.indexOf(':');
      if (at < 1 || at === pair.length - 1) {
        throw new Error(`ROLE_GROUPS: "${pair}" must look like role:group-name`);
      }
      return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()];
    });
}

async function fetchGroups(databricksHost, token) {
  const base = databricksHost.startsWith('http') ? databricksHost : `https://${databricksHost}`;
  const response = await fetch(new URL('/api/2.0/preview/scim/v2/Me', base), {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Group lookup failed: ${response.status}`);
  const me = await response.json();
  return (me.groups ?? []).map((group) => group.display);
}

async function sendUser(req, res, config) {
  const email = req.headers['x-forwarded-email'] ?? config.devUserEmail;
  if (!email) return sendJson(res, 401, { message: 'Not signed in.' });

  let roles = ['member'];
  if (config.roleGroups.length > 0 && !config.devUserEmail) {
    const token = req.headers['x-forwarded-access-token'];
    // Fail instead of guessing: a wrong role is worse than a retry button.
    if (!token || !config.databricksHost) {
      console.error('ROLE_GROUPS is set but no user token arrived. Is user authorization on?');
      return sendJson(res, 502, { message: 'Could not read your roles.' });
    }
    const groups = await fetchGroups(config.databricksHost, token);
    roles = config.roleGroups.filter(([, group]) => groups.includes(group)).map(([role]) => role);
  }

  return sendJson(res, 200, {
    id: req.headers['x-forwarded-user'] ?? email,
    name: req.headers['x-forwarded-preferred-username'] ?? email,
    email,
    roles: [...new Set(roles)],
  });
}

function proxy(req, res, config) {
  if (!config.apiUrl) return sendJson(res, 404, { message: 'No API is configured (API_URL).' });

  // The browser's Databricks cookie would sign another site's request too.
  const site = req.headers['sec-fetch-site'];
  if (!['GET', 'HEAD'].includes(req.method) && site && site !== 'same-origin') {
    return sendJson(res, 403, { message: 'Cross-site request refused.' });
  }

  const target = new URL(config.apiUrl.replace(/\/$/, '') + req.url.slice('/api'.length));
  const headers = { ...req.headers, host: target.host };
  const token = headers['x-forwarded-access-token'];
  for (const name of [...HOP_BY_HOP, 'cookie', 'authorization', 'x-forwarded-access-token']) {
    delete headers[name];
  }
  if (token) headers.authorization = `Bearer ${token}`;

  const client = target.protocol === 'https:' ? https : http;
  const upstream = client.request(target, { method: req.method, headers }, (answer) => {
    const answerHeaders = { ...answer.headers };
    for (const name of HOP_BY_HOP) delete answerHeaders[name];
    res.writeHead(answer.statusCode, answerHeaders);
    // Streams chunk by chunk, so server-sent events reach the browser as they arrive.
    pipeline(answer, res, () => undefined);
  });
  upstream.on('error', (error) => {
    console.error('API request failed:', error.message);
    if (res.headersSent) res.destroy();
    else sendJson(res, 502, { message: 'The API could not be reached.' });
  });
  // Browser went away: stop the work upstream too.
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
  return undefined;
}

async function sendFile(req, res, distDir) {
  if (!['GET', 'HEAD'].includes(req.method)) return sendJson(res, 405, { message: 'Not allowed.' });

  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = path.join(distDir, pathname);
  const inside = file.startsWith(distDir + path.sep);
  const found = inside && (await stat(file).catch(() => null))?.isFile();

  if (!found) {
    // A missing asset must be a 404: index.html in its place breaks the app
    // with a confusing error after a deploy.
    if (pathname.startsWith('/assets/')) return sendJson(res, 404, { message: 'Not found.' });
    file = path.join(distDir, 'index.html');
  }

  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': TYPES.get(path.extname(file)) ?? 'application/octet-stream',
    // Hashed names never change; index.html must never be stale after a deploy.
    'Cache-Control': pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  return pipeline(createReadStream(file), res, () => undefined);
}

export function createApp(config) {
  return http.createServer(async (req, res) => {
    try {
      const pathname = req.url.split('?')[0];
      if (pathname === '/api/_app/me') await sendUser(req, res, config);
      else if (pathname === '/api' || pathname.startsWith('/api/')) proxy(req, res, config);
      else await sendFile(req, res, config.distDir);
    } catch (error) {
      if (error instanceof URIError) return void sendJson(res, 400, { message: 'Bad address.' });
      console.error('Request failed:', error.message);
      if (res.headersSent) res.destroy();
      else sendJson(res, 502, { message: 'Something went wrong.' });
    }
  });
}

export function readConfig(env, here) {
  const onDatabricks = Boolean(env.DATABRICKS_APP_PORT);
  return {
    // Next to this file in deploy/, one level up in the repository.
    distDir: path.resolve(here, onDatabricks || !here.endsWith('server') ? 'dist' : '../dist'),
    apiUrl: env.API_URL,
    databricksHost: env.DATABRICKS_HOST,
    roleGroups: parseRoleGroups(env.ROLE_GROUPS),
    // Stands in for the platform's login on a laptop. Ignored once deployed.
    devUserEmail: onDatabricks ? undefined : env.DEV_USER_EMAIL,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.DATABRICKS_APP_PORT ?? process.env.PORT ?? 8000);
  const config = readConfig(process.env, import.meta.dirname);
  const server = createApp(config).listen(port, '0.0.0.0', () => {
    console.log(`Listening on port ${port}`);
  });
  process.on('SIGTERM', () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}
