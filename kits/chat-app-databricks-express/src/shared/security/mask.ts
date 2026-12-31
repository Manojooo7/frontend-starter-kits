/**
 * Display masking for sensitive identifiers.
 *
 * Account numbers, PAN, Aadhaar and card numbers are masked in the UI by
 * default, with explicit reveal where a screen genuinely needs it. The same
 * helpers are used by `logger.js` when redacting, so "masked on screen" and
 * "masked in logs" cannot drift apart.
 *
 * **These functions are for display only.** Masking is not encryption and not
 * access control: the unmasked value still travelled over the wire and still
 * sits in application memory, where anyone with devtools can read it. The
 * control that actually matters is not sending the full value to a client that
 * has no need for it — that is a backend decision.
 *
 * Every function **fails closed**: input that does not match the expected shape
 * is masked entirely rather than passed through. A masking helper that returns
 * the raw value when it gets confused is worse than no masking at all, because
 * the call site still looks safe.
 */

const MASK_CHAR = '*';

/**
 * Keep the last `visible` characters, replace everything before them.
 *
 * @param {unknown} value
 * @param {number} [visible=4] How many trailing characters stay readable.
 * @param {string} [maskChar='*']
 * @returns {string} Masked value, or a fully masked placeholder.
 */
export function maskTail(value: unknown, visible = 4, maskChar = MASK_CHAR): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';

  const text = String(value).trim();
  if (text === '') return '';

  // Too short to partially mask: revealing 4 of 5 characters is not masking.
  // Fail closed and hide all of it.
  if (text.length <= visible) return maskChar.repeat(text.length);

  return maskChar.repeat(text.length - visible) + text.slice(-visible);
}

/**
 * Mask a bank account number, keeping the last four digits.
 *
 * Last-four is the banking convention for customer-facing confirmation: enough
 * for a human to recognise their own account, not enough for someone else to
 * use it.
 *
 * @param {unknown} value Account number; separators are tolerated.
 * @returns {string}
 *
 * @example maskAccountNumber('000123456789') // → '********6789'
 */
export function maskAccountNumber(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 5) return MASK_CHAR.repeat(digits.length);
  return maskTail(digits, 4);
}

/**
 * Mask an Indian PAN (`AAAAA9999A`).
 *
 * Keeps the final four characters — the last three digits plus the check
 * letter. The first five letters encode name and holder type, so they are the
 * identifying part and stay hidden.
 *
 * @param {unknown} value
 * @returns {string}
 *
 * @example maskPan('ABCDE1234F') // → '******234F'
 */
export function maskPan(value: unknown): string {
  if (typeof value !== 'string') return '';
  const pan = value.trim().toUpperCase();
  if (pan.length !== 10) return MASK_CHAR.repeat(pan.length);
  return maskTail(pan, 4);
}

/**
 * Mask an Aadhaar number, keeping the last four digits.
 *
 * UIDAI's own guidance is that only the last four digits may be displayed.
 * Grouped as `XXXX XXXX 1234` because that is the format holders recognise.
 *
 * @param {unknown} value
 * @returns {string}
 *
 * @example maskAadhaar('999988887777') // → 'XXXX XXXX 7777'
 */
export function maskAadhaar(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const digits = String(value).replace(/\D/g, '');
  if (digits.length !== 12) return 'XXXX XXXX XXXX';
  return `XXXX XXXX ${digits.slice(-4)}`;
}

/**
 * Mask a card number, keeping the last four digits.
 *
 * PCI DSS permits first-six plus last-four, but first-six identifies the
 * issuing bank and card product and buys the user nothing. Last-four only.
 *
 * @param {unknown} value
 * @returns {string}
 *
 * @example maskCardNumber('4111111111111111') // → '************1111'
 */
export function maskCardNumber(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return MASK_CHAR.repeat(digits.length);
  return maskTail(digits, 4);
}

/**
 * Mask a mobile number, keeping the last four digits.
 *
 * @param {unknown} value
 * @returns {string}
 *
 * @example maskMobile('9876543210') // → '******3210'
 */
export function maskMobile(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 6) return MASK_CHAR.repeat(digits.length);
  return maskTail(digits, 4);
}

/**
 * Mask an email address, keeping the first character and the domain.
 *
 * The domain stays visible because it is rarely the sensitive part and it helps
 * a user identify which of their addresses is on file.
 *
 * @param {unknown} value
 * @returns {string}
 *
 * @example maskEmail('user@example.com')  // → 'u***@example.com'
 * @example maskEmail('a@example.com')     // → '*@example.com'
 */
export function maskEmail(value: unknown): string {
  if (typeof value !== 'string') return '';

  const email = value.trim();
  const at = email.lastIndexOf('@');

  // Not an address we recognise — mask the whole thing rather than guess.
  if (at < 1 || at === email.length - 1) return MASK_CHAR.repeat(email.length);

  const local = email.slice(0, at);
  const domain = email.slice(at);

  if (local.length === 1) return `${MASK_CHAR}${domain}`;

  return `${local[0]}${MASK_CHAR.repeat(Math.min(local.length - 1, 3))}${domain}`;
}
