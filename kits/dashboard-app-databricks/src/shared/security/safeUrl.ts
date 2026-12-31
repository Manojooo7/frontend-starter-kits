/**
 * URL allowlisting for anything user- or server-controlled that ends up in an
 * `href`, `src`, `action`, or `formAction`.
 *
 * The threat: `javascript:alert(1)` in an `href` executes on click, and React
 * does **not** escape it — JSX escapes text nodes, not URL schemes. A
 * `data:text/html;base64,...` href is the same bug wearing a different hat.
 *
 * The approach is an **allowlist of schemes**, never a blocklist. Blocklists
 * lose: `JaVaScRiPt:`, a tab inside the scheme, and a dozen other encodings all
 * survive a naive `startsWith('javascript:')` check, and auditors test exactly
 * those. We parse with the platform's own `URL` parser and compare the
 * resulting `.protocol` against a fixed set, so obfuscation is normalised away
 * before the comparison happens.
 */

/**
 * Schemes permitted in a rendered URL attribute.
 *
 * `http:` is deliberately absent. Mixed content is blocked by browsers on an
 * HTTPS page anyway, and allowing it here would let an attacker downgrade a
 * link. Add a scheme only with a written reason.
 *
 * @type {ReadonlySet<string>}
 */
const ALLOWED_PROTOCOLS = new Set(['https:', 'mailto:', 'tel:']);

/**
 * Characters stripped before parsing:
 *
 * - `U+0000`–`U+001F` and `U+007F`–`U+009F` — C0/C1 control characters
 * - `U+200B`–`U+200D` — zero-width space, non-joiner, joiner
 * - `U+FEFF` — byte-order mark
 *
 * Browsers ignore all of these when resolving a URL, but they survive naive
 * string comparison — which is precisely what makes them a bypass. A tab or
 * newline placed inside the scheme is a working payload against code that
 * checks the raw string.
 *
 * Built through the `RegExp` constructor rather than a literal so the ranges
 * stay written as visible escape sequences. A literal control character in
 * source is invisible in review, in diffs, and in most editors — which is how
 * this kind of guard silently rots.
 */
// Matching control characters is the entire purpose of this constant: they are
// the bypass vector being stripped. Verified behaviour: a tab inside
// `java<TAB>script:` folds to `javascript:`, which the protocol allowlist below
// then rejects. The disable directive must stay on the line directly above the
// statement — ESLint applies it to the next *line*, not the next statement.
// eslint-disable-next-line no-control-regex
const IGNORED_CHARS = new RegExp('[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200D\\uFEFF]', 'g');

/**
 * @typedef {object} SafeUrlOptions
 * @property {string|null} [fallback=null] Returned when the input is rejected.
 *   `null` is the right default for `href` — React omits the attribute entirely,
 *   producing a non-navigating element rather than a broken link.
 * @property {boolean} [allowRelative=true] Permit rooted same-origin paths
 *   (`/dashboard`). Set `false` for genuinely external-only fields.
 */

/**
 * Normalise and allowlist a URL for use in a DOM attribute.
 *
 * @param {unknown} value Untrusted input — user text, an API field, a query param.
 * @param {SafeUrlOptions} [options]
 * @returns {string|null} A URL safe to place in an attribute, or the fallback.
 *
 * @example
 * safeUrl('https://bank.example/statement')  // → 'https://bank.example/statement'
 * safeUrl('/dashboard')                      // → '/dashboard'
 * safeUrl('javascript:alert(1)')             // → null
 * safeUrl('//evil.com')                      // → null
 * safeUrl('/\\evil.com')                     // → null
 */
export interface SafeUrlOptions {
  fallback?: string | null;
  allowRelative?: boolean;
}

export function safeUrl(value: unknown, options: SafeUrlOptions = {}): string | null {
  const { fallback = null, allowRelative = true } = options;

  if (typeof value !== 'string') return fallback;

  const cleaned = value.replace(IGNORED_CHARS, '').trim();
  if (cleaned === '') return fallback;

  // Browsers normalise backslashes to forward slashes inside the authority
  // component, so `/\evil.com` and `\\evil.com` both navigate off-origin while
  // reading as harmless relative paths. Fold them first so the checks below
  // see what the browser will see, not what the string looks like.
  const normalised = cleaned.replace(/\\/g, '/');

  // Protocol-relative. `//evil.com` inherits the current scheme and is a fully
  // external navigation despite having no scheme of its own. This check must
  // run *after* backslash folding, or `/\evil.com` slips past it.
  if (normalised.startsWith('//')) return fallback;

  // Rooted same-origin path. Cannot change origin at this point: the `//` and
  // backslash cases are already gone, and a scheme cannot appear after a `/`.
  if (normalised.startsWith('/')) {
    return allowRelative ? normalised : fallback;
  }

  let parsed;
  try {
    parsed = new URL(normalised);
  } catch {
    // Not absolute and not rooted-relative — e.g. `dashboard` or `foo bar`.
    // Rejected rather than guessed at; ambiguity is not a safe default here.
    return fallback;
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return fallback;

  return parsed.toString();
}

/**
 * Predicate form, for validation and tests.
 *
 * @param {unknown} value
 * @param {SafeUrlOptions} [options]
 * @returns {boolean}
 */
export function isSafeUrl(value: unknown, options: SafeUrlOptions = {}): boolean {
  return safeUrl(value, { ...options, fallback: null }) !== null;
}

/**
 * Attributes required on any link opening in a new tab.
 *
 * Without `rel="noopener"` the opened page gets a live `window.opener` handle
 * and can rewrite this tab's location — reverse tabnabbing. Modern
 * browsers imply `noopener` for `target="_blank"`, but auditors check for the
 * explicit attribute and older browsers still need it.
 *
 * @param {unknown} href
 * @returns {{href: string|null, target: string, rel: string}}
 */
export function safeExternalLinkProps(href: unknown) {
  return {
    href: safeUrl(href, { allowRelative: false }),
    target: '_blank',
    rel: 'noopener noreferrer',
  };
}
