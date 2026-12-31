/**
 * The only sanctioned way to write to the console.
 *
 * Two problems this solves.
 *
 * **Logs leak.** `console.log(data)` inside a form submit handler writes the
 * entire form object — password included — into the browser console, where it
 * survives in devtools, in session-replay tools, and in any error reporter that
 * scrapes console output. It is one of the easiest findings for an auditor to
 * demonstrate, because it needs no exploit at all: open devtools and log in.
 *
 * **Verbosity leaks too.** Debug logging that ships to production tells an
 * attacker about internal structure, endpoints, and state transitions.
 *
 * So: every value passed as context is walked and redacted by key name before
 * it reaches the console, and `debug`/`info` do nothing in production builds.
 *
 * `eslint.config.js` bans `no-console` app-wide with a single override for this
 * file, which is what stops the pattern coming back.
 *
 * **Known limitation, stated plainly:** redaction here is *denylist*-based,
 * while this codebase is otherwise emphatic about allowlists. An allowlist is not
 * available for a logger — it accepts arbitrary objects and cannot know in
 * advance which keys are safe. The mitigation is that this is defence in depth,
 * not the primary control. The primary control is not logging user data at all.
 * An unredacted key is a bug in the call site, not a gap to patch here.
 */

import env from '../config/env';
import { maskAccountNumber, maskAadhaar, maskEmail, maskMobile, maskPan } from './mask';

/**
 * Keys whose values never reach the console in any form.
 *
 * Compared against the key name lowercased with non-letters removed, so
 * `new_password`, `newPassword` and `NEW-PASSWORD` all match the same entry.
 *
 * @type {ReadonlySet<string>}
 */
const FULL_REDACT = new Set([
  'password',
  'newpassword',
  'oldpassword',
  'currentpassword',
  'confirmpassword',
  'otp',
  'pin',
  'cvv',
  'cvc',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'authorization',
  'auth',
  'cookie',
  'secret',
  'apikey',
  'privatekey',
  'sessionid',
]);

/**
 * Keys that are masked rather than dropped.
 *
 * A fully redacted identifier makes a log useless for debugging; a masked one
 * stays correlatable ("the account ending 6789") without exposing the value.
 *
 * A `Map` rather than an object literal: the lookup key is derived from an
 * untrusted object's own key names, and a `Map` cannot return an inherited
 * member for a key like `constructor` or `toString`.
 *
 * @type {ReadonlyMap<string, (value: unknown) => string>}
 */
const MASKER_BY_KEY = new Map([
  ['email', maskEmail],
  ['mobile', maskMobile],
  ['phone', maskMobile],
  ['mobilenumber', maskMobile],
  ['accountnumber', maskAccountNumber],
  ['account', maskAccountNumber],
  ['pan', maskPan],
  ['aadhaar', maskAadhaar],
  ['aadhar', maskAadhaar],
  ['cardnumber', maskAccountNumber],
]);

/** Substrings that mark a key sensitive even when the full name is unrecognised. */
const SENSITIVE_FRAGMENTS = ['password', 'secret', 'token', 'apikey'];

const REDACTED = '[REDACTED]';

/** How deep to walk a context object before giving up. */
const MAX_DEPTH = 4;

/** How many array entries to keep. Logging a 10,000-row response helps nobody. */
const MAX_ARRAY = 20;

/**
 * @param {string} key
 * @returns {string}
 */
const normaliseKey = (key: string) => key.toLowerCase().replace(/[^a-z]/g, '');

/**
 * @param {string} key
 * @returns {boolean}
 */
function isSensitiveKey(key: string) {
  const normalised = normaliseKey(key);
  if (FULL_REDACT.has(normalised)) return true;
  return SENSITIVE_FRAGMENTS.some((fragment) => normalised.includes(fragment));
}

/**
 * Recursively redact a value before it is logged.
 *
 * @param {unknown} value
 * @param {number} [depth=0]
 * @param {WeakSet<object>} [seen] Guards against circular references.
 * @returns {unknown}
 */
function redact(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value !== 'object') return value;

  // A circular structure would otherwise recurse forever — and a logger that
  // can hang the app is a worse problem than the one it was added to solve.
  if (seen.has(value)) return '[Circular]';
  if (depth >= MAX_DEPTH) return '[Truncated]';
  seen.add(value);

  if (Array.isArray(value)) {
    const kept: unknown[] = value.slice(0, MAX_ARRAY).map((item) => redact(item, depth + 1, seen));
    if (value.length > MAX_ARRAY) kept.push(`[... ${value.length - MAX_ARRAY} more]`);
    return kept;
  }

  // Errors do not enumerate their own fields, so a plain walk loses everything
  // that makes them useful.
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }

  // `Object.create(null)`, not `{}`. Keys here come from an arbitrary object we
  // were handed, so a payload containing `__proto__` would, on a normal object
  // literal, reach the prototype instead of creating an own property — the
  // textbook prototype-pollution shape. A null-prototype object has no chain to
  // walk, which makes the whole class of bug structurally impossible rather
  // than merely unlikely. `console` prints it the same way.
  /** @type {Record<string, unknown>} */
  const output = Object.create(null);

  for (const [key, item] of Object.entries(value)) {
    if (isSensitiveKey(key)) {
      // eslint-disable-next-line security/detect-object-injection
      output[key] = REDACTED;
      continue;
    }

    const masker = MASKER_BY_KEY.get(normaliseKey(key));
    if (masker && (typeof item === 'string' || typeof item === 'number')) {
      // eslint-disable-next-line security/detect-object-injection
      output[key] = masker(item);
      continue;
    }

    // eslint-disable-next-line security/detect-object-injection
    output[key] = redact(item, depth + 1, seen);
  }

  return output;
}

/**
 * Exported for tests and for reuse by error reporting.
 *
 * @param {unknown} value
 * @returns {unknown}
 */
export function redactForLog(value: unknown): unknown {
  return redact(value);
}

/**
 * @param {'debug'|'info'|'warn'|'error'} level
 * @param {string} message A static, developer-written string. Never user data.
 * @param {unknown} [context]
 */
type Level = 'debug' | 'info' | 'warn' | 'error';

function emit(level: Level, message: string, context?: unknown) {
  // Diagnostic chatter is a development aid. In production it is reconnaissance
  // material, so it simply does not run.
  if (env.isProd && (level === 'debug' || level === 'info')) return;

  const args = context === undefined ? [message] : [message, redact(context)];

  // `console` is deliberately NOT stripped from production builds through
  // `esbuild.drop`. Dropping it would also remove `warn`
  // and `error` — the two levels worth keeping, and the ones a future error
  // reporter will hook into. Level gating above, plus the `no-console`
  // rule preventing stray calls elsewhere, reaches the same outcome without
  // blinding us in production.
  //
  // `level` is never user data: it is one of four literals supplied by the four
  // methods on `logger` below, and nothing else can reach this function.
  // eslint-disable-next-line security/detect-object-injection
  console[level](...args);
}

/**
 * Structured, redacting logger.
 *
 * `message` must be a static string written by a developer. Never interpolate
 * user or API data into it — interpolated values are already flattened into the
 * string by the time redaction would see them, so they bypass it entirely. Pass
 * data as `context`.
 *
 * @example
 * logger.debug('Login submitted', { username: values.username });
 * logger.error('Token refresh failed', error);
 */
export const logger = {
  /** Development-only detail. No-op in production. */
  debug: (message: string, context?: unknown) => emit('debug', message, context),
  /** Notable but unexceptional events. No-op in production. */
  info: (message: string, context?: unknown) => emit('info', message, context),
  /** Something recoverable went wrong. Kept in production. */
  warn: (message: string, context?: unknown) => emit('warn', message, context),
  /** Something failed. Kept in production; the error reporter hooks here. */
  error: (message: string, context?: unknown) => emit('error', message, context),
};

export default logger;
