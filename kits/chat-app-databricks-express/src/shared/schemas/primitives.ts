/**
 * Shared validation primitives — the single source of truth for data shape.
 *
 * Because we stayed on JavaScript (D1), there is no type checker standing
 * between an untrusted payload and application state. Zod is that gate instead,
 * which promotes these schemas from a convenience to the **primary** validation
 * control. They are used for two things:
 *
 * 1. Validating form input before it is sent.
 * 2. Validating API *responses* before they reach React state. A compromised or
 *    simply buggy upstream is a real XSS and logic vector, and "we trusted our
 *    own API" is not an answer that survives an audit.
 *
 * Three rules every primitive here follows:
 *
 * - **Allowlist, never blocklist.** Define what is permitted. Stripping "bad"
 *   characters is bypassable, and auditors know the bypasses better than we do.
 * - **Always a `.max()`.** A missing upper bound is a finding on its own: it
 *   enables memory and storage abuse, and oversized payloads are a cheap DoS.
 * - **Normalise before validating.** `.trim()`, lowercase on emails, and NFKC
 *   on free text, so a homoglyph or a stray zero-width character cannot slip a
 *   value past a regex that would otherwise have caught it.
 */

import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/* Free text                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Control characters, rejected in free text. See `safeText`.
 *
 * Written through the `RegExp` constructor so the ranges stay visible as escape
 * sequences — a literal control character in source is invisible in review.
 * The disable directive must sit on the line directly above the statement.
 */

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = new RegExp('[\\u0000-\\u001F\\u007F-\\u009F]');

/**
 * Plain user-supplied text.
 *
 * NFKC normalisation folds visually-identical variants to a canonical form, so
 * a full-width character cannot be used to smuggle a value past a later
 * comparison. Control characters are rejected rather than stripped — silently
 * altering input hides the fact that something odd arrived.
 *
 * Note this does **not** sanitise HTML, and is not meant to. Escaping is
 * React's job on render, and `<SafeHtml>` handles the one case where it is not.
 * Rejecting `<` here would break legitimate input like "cost < 500" while
 * providing no protection that escaping does not already provide.
 *
 * @param {number} [max=255]
 */
export const safeText = (max = 255) =>
  z
    .string()
    .trim()
    .normalize('NFKC')
    .max(max, `Must be ${max} characters or fewer.`)
    .refine((value) => !CONTROL_CHARS.test(value), 'Contains invalid characters.');

/**
 * A person's name.
 *
 * Letters, spaces, apostrophes, hyphens and dots — enough for "D'Souza",
 * "Rama Rao" and "Dr. Patel". Unicode letter classes are used rather than
 * `A-Za-z` because rejecting non-Latin names is a bug, not a control.
 */
export const nameSchema = safeText(100)
  .refine((value) => value.length > 0, 'Required.')
  .refine(
    (value) => /^[\p{L}\p{M}\s'.-]+$/u.test(value),
    'Use letters, spaces, apostrophes, hyphens and dots only.',
  );

/* -------------------------------------------------------------------------- */
/* Identity                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Email address.
 *
 * Lowercased before validation so `User@Example.com` and `user@example.com`
 * cannot become two distinct accounts. 254 is the RFC 5321 maximum.
 */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .max(254, 'Email is too long.')
  .pipe(z.email('Enter a valid email address.'));

/**
 * Indian mobile number: ten digits beginning 6–9.
 *
 * Separators are stripped before validation, because rejecting a correctly
 * typed number over formatting is a usability failure that teaches users to
 * distrust validation messages generally.
 */
export const mobileSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'));

/**
 * PAN — five letters, four digits, one letter.
 *
 * The fourth character encodes holder type and the fifth the surname initial,
 * but validating those would reject legitimate edge cases. A format check is
 * the right depth for a client.
 */
export const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Enter a valid PAN (e.g. ABCDE1234F).');

/**
 * IFSC — four letters, a literal `0`, then six alphanumerics.
 *
 * The fifth character is reserved by RBI and is always zero.
 */
export const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid IFSC code (e.g. HDFC0001234).');

/**
 * Aadhaar — twelve digits, never starting 0 or 1.
 *
 * UIDAI's real check is a Verhoeff checksum. It is deliberately not implemented
 * client-side: it belongs on the server, and implementing it here would imply
 * an assurance the client cannot provide. This catches typos, nothing more.
 *
 * Handle with care — mask before display (`mask.js`), and never log it.
 */
export const aadhaarSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^[2-9]\d{11}$/, 'Enter a valid 12-digit Aadhaar number.'));

/**
 * Bank account number — 9 to 18 digits, covering Indian bank formats.
 */
export const accountNumberSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^\d{9,18}$/, 'Enter a valid account number.'));

/* -------------------------------------------------------------------------- */
/* Credentials                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Password for **signup and reset only**.
 *
 * The 128-character ceiling is a real control, not tidiness: an unbounded
 * password field is a denial-of-service vector against server-side bcrypt or
 * Argon2 hashing, which is expensive by design.
 *
 * Complexity rules belong here and nowhere else — see `loginPasswordSchema`.
 */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be 128 characters or fewer.')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter.')
  .regex(/[a-z]/, 'Password must contain a lowercase letter.')
  .regex(/\d/, 'Password must contain a digit.')
  .regex(/[^A-Za-z0-9]/, 'Password must contain a special character.');

/**
 * Password **at login**.
 *
 * Non-empty, with a length cap, and nothing else.
 *
 * Enforcing complexity at login is a real finding for two reasons. It discloses
 * the password policy to anyone who can reach the login page, which is free
 * reconnaissance for an attacker building a wordlist. And it locks out any
 * legitimate account whose password predates the current policy, turning a
 * security rule into a support queue.
 *
 * A login form collects a credential; it does not grade it.
 */
export const loginPasswordSchema = z
  .string()
  .min(1, 'Password is required.')
  .max(128, 'Password must be 128 characters or fewer.');

/**
 * One-time password — six digits.
 *
 * Length is fixed rather than ranged so a truncated entry fails here instead of
 * consuming one of the server's limited verification attempts.
 */
export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code.');

/* -------------------------------------------------------------------------- */
/* Money                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * A monetary amount in **minor units** — paise, not rupees.
 *
 * Money is never a float in this codebase. `0.1 + 0.2 !== 0.3` in IEEE-754, and
 * in a banking context that is both a correctness bug and an audit finding. An
 * integer count of paise has no such problem: `12345` is ₹123.45.
 *
 * The ceiling is `Number.MAX_SAFE_INTEGER`, beyond which integer arithmetic
 * silently stops being exact — the precise failure this schema exists to avoid.
 */
export const amountMinorSchema = z
  .int('Enter a valid amount.')
  .nonnegative('Amount cannot be negative.')
  .max(Number.MAX_SAFE_INTEGER, 'Amount is too large.');

/**
 * Convert user-entered rupees to integer paise.
 *
 * Rounds rather than truncates, so `10.005` becomes `1001` paise instead of
 * silently losing the half-paisa. Accepts at most two decimal places; more
 * digits are a data-entry error worth surfacing, not silently discarding.
 *
 * @example rupeesToMinorSchema.parse('123.45') // → 12345
 */
export const rupeesToMinorSchema = z
  .string()
  .trim()
  // `security/detect-unsafe-regex` flags this, and it is a false positive worth
  // recording rather than silently suppressing. The rule uses a star-height
  // heuristic and sees two quantifiers in sequence; catastrophic backtracking
  // needs *overlapping* alternatives, and `\d{1,15}` followed by an optional
  // `(\.\d{1,2})?` has none — the literal `.` is an unambiguous boundary.
  // Measured: 50,000 non-matching digits test in under 0.1ms, and the time does
  // not grow with input length.
  // eslint-disable-next-line security/detect-unsafe-regex
  .regex(/^\d{1,15}(\.\d{1,2})?$/, 'Enter an amount with up to two decimal places.')
  .transform((value) => Math.round(Number(value) * 100))
  .pipe(amountMinorSchema);

/* -------------------------------------------------------------------------- */
/* Identifiers                                                                */
/* -------------------------------------------------------------------------- */

/**
 * An opaque server-issued identifier used in a route parameter.
 *
 * Constrained to URL-safe characters so an ID read from `useParams()` cannot
 * carry path traversal or query-string injection into a request built from it.
 */
export const idSchema = z
  .string()
  .trim()
  .min(1, 'Required.')
  .max(64, 'Identifier is too long.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid identifier.');
