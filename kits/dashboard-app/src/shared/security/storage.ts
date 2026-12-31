/**
 * The only sanctioned path to browser storage.
 *
 * `localStorage` holding a JWT or PII is the single most-reported finding in
 * SPA penetration tests, because any XSS drains it in one line. This app holds **no token at all** — the session lives in an `httpOnly`
 * cookie that JavaScript cannot read.
 *
 * Enforcement is the point of this file. `eslint.config.js` bans
 * `localStorage` and `sessionStorage` app-wide, with a single override here.
 * The question "where does this app store session data?" then has
 * a one-file answer, and the allowlist below *is* that answer — an auditor can
 * read it in ten seconds and see that nothing sensitive is persisted.
 *
 * Adding a key is a security decision. If a key would ever hold a token, a
 * password, an account number, a PAN, an Aadhaar number, or anything else
 * sensitive, the answer is no — it belongs in memory or in an `httpOnly` cookie.
 */

/**
 * Keys this application may persist.
 *
 * Every entry is a non-sensitive UI preference: losing it costs the user a
 * setting, and leaking it tells an attacker nothing.
 *
 * @type {ReadonlySet<string>}
 */
const ALLOWED_KEYS = new Set([
  'theme',
  'locale',
  'tableDensity',
  'sidebarCollapsed',
  'chunkReloadAt', // timestamp of the last stale-chunk auto-reload (app/main.jsx)
]);

/**
 * Namespace applied to every key we write.
 *
 * Prevents collisions with anything else served from the same origin, and lets
 * `clear()` remove *our* data without destroying a co-hosted app's.
 */
// Rename per project so two apps on one origin never share keys.
const NAMESPACE = 'app';

/** @param {string} key */
const namespaced = (key: string) => `${NAMESPACE}:${key}`;

/**
 * Reject any key outside the allowlist.
 *
 * This throws in **all** environments, production included, which is a
 * deliberate choice. Keys here are compile-time string constants, never derived
 * from user input or API data — so a rejected key is a programming error that
 * cannot be triggered by an attacker or by unusual data. Failing loudly in
 * development is how the rule gets noticed; failing silently in production is
 * how a token quietly ends up in `localStorage` a year from now.
 *
 * @param {string} key
 * @throws {Error} If the key is not allowlisted.
 */
function assertAllowed(key: string) {
  if (!ALLOWED_KEYS.has(key)) {
    throw new Error(
      `storage: "${key}" is not an allowlisted key. ` +
        `Permitted keys are: ${[...ALLOWED_KEYS].join(', ')}. ` +
        `Never persist tokens, credentials, or PII in browser storage — ` +
        `session state belongs in an httpOnly cookie.`,
    );
  }
}

/**
 * Whether `localStorage` can actually be used.
 *
 * Storage can be unavailable for reasons that are nobody's fault: Safari
 * private browsing historically threw on write, embedded webviews disable it,
 * and a blocked-cookies setting removes it entirely. Unlike a bad key, this is
 * an *environmental* condition rather than a programming error, so the module
 * degrades to a no-op instead of throwing and taking the UI down with it.
 *
 * Probed once at module load rather than on every call.
 *
 * @type {boolean}
 */
const isAvailable = (() => {
  try {
    const probe = `${NAMESPACE}:__probe__`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
})();

/**
 * Read a persisted preference.
 *
 * @param {string} key An allowlisted key.
 * @param {unknown} [fallback=null] Returned when absent, unreadable, or corrupt.
 * @returns {unknown} The stored value, or the fallback.
 * @throws {Error} If the key is not allowlisted.
 */
export function get<T = unknown>(key: string, fallback: T | null = null): T | null {
  assertAllowed(key);
  if (!isAvailable) return fallback;

  try {
    const raw = window.localStorage.getItem(namespaced(key));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    // Corrupt or hand-edited JSON. Treat a preference we cannot read as one
    // that was never set — there is nothing here worth surfacing an error over,
    // and throwing would break render for a cosmetic setting.
    return fallback;
  }
}

/**
 * Persist a preference.
 *
 * @param {string} key An allowlisted key.
 * @param {unknown} value JSON-serialisable value.
 * @returns {boolean} Whether the write succeeded.
 * @throws {Error} If the key is not allowlisted.
 */
export function set(key: string, value: unknown): boolean {
  assertAllowed(key);
  if (!isAvailable) return false;

  try {
    window.localStorage.setItem(namespaced(key), JSON.stringify(value));
    return true;
  } catch {
    // Quota exceeded, or storage revoked since the probe ran.
    return false;
  }
}

/**
 * Remove a single preference.
 *
 * @param {string} key An allowlisted key.
 * @returns {void}
 * @throws {Error} If the key is not allowlisted.
 */
export function remove(key: string) {
  assertAllowed(key);
  if (!isAvailable) return;

  try {
    window.localStorage.removeItem(namespaced(key));
  } catch {
    // Nothing actionable — the value is unreachable either way.
  }
}

/**
 * Remove everything this application wrote.
 *
 * Scoped to the `app:` namespace rather than calling `localStorage.clear()`,
 * which would destroy data belonging to anything else on the same origin.
 *
 * Call on logout alongside `queryClient.clear()`. Note that client-side
 * clearing is housekeeping, not a security control: the session is invalidated
 * server-side, and that is what actually ends it.
 *
 * @returns {void}
 */
export function clear() {
  if (!isAvailable) return;

  try {
    for (const key of ALLOWED_KEYS) {
      window.localStorage.removeItem(namespaced(key));
    }
  } catch {
    // Nothing actionable.
  }
}

/**
 * The allowlist, exposed for tests. Copied so callers cannot mutate the live set.
 *
 * @returns {string[]}
 */
export function allowedKeys() {
  return [...ALLOWED_KEYS];
}
