import axios, { AxiosError, type AxiosResponse } from 'axios';

import { env } from '@/shared/config/env';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Skip the 401 → refresh → retry flow (used by the refresh call itself). */
    skipAuthRefresh?: boolean;
    _retried?: boolean;
  }
}

/**
 * The single configured axios instance for the whole application.
 *
 * SECURITY — this file is the reason the import-boundary lint rule exists.
 * No other module may import `axios` directly. Every outbound request must go
 * through this instance so it inherits credentials handling, CSRF protection,
 * timeouts, and error normalisation. A stray `axios.get()` elsewhere silently
 * bypasses all of it.
 *
 * Auth model: the session lives in an `httpOnly` + `Secure` + `SameSite=Strict`
 * cookie set by the API, attached automatically because of `withCredentials`.
 * The SPA never sees or stores a token. If your API uses bearer tokens instead,
 * attach them in the request interceptor below — keep them in memory, never in
 * localStorage.
 */

/** Requests that mutate state and therefore require a CSRF token. */
const UNSAFE_METHODS = new Set(['post', 'put', 'patch', 'delete']);

/**
 * Dispatched when the session is definitively gone and the user must sign in
 * again. The auth layer listens for this. Using an event rather than a direct
 * import keeps this module free of a circular dependency on the auth store.
 */
export const AUTH_LOGOUT_EVENT = 'app:auth-logout';

export const api = axios.create({
  baseURL: env.apiUrl,

  // Send the httpOnly session cookie. Without this the API sees every request
  // as anonymous.
  withCredentials: true,

  // A request that has not completed in 30s is treated as failed rather than
  // left hanging. Prevents indefinitely pending promises holding UI state.
  timeout: 30_000,

  // Axios reads this cookie and mirrors it into the header below on
  // same-origin requests. The API must expose the CSRF token as a readable
  // (non-httpOnly) `XSRF-TOKEN` cookie.
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-CSRF-Token',

  headers: {
    Accept: 'application/json',
    // No default Content-Type: axios sets application/json for plain objects on its own,
    // and a forced JSON header makes it serialize FormData to JSON (File → {}).
    // Signals to the API that this is a programmatic call, so it should answer
    // 401 with JSON rather than a redirect to a login page.
    'X-Requested-With': 'XMLHttpRequest',
  },
});

/* ------------------------------------------------------------------ */
/* Request pipeline                                                     */
/* ------------------------------------------------------------------ */

api.interceptors.request.use((config) => {
  // `headers.set()` rather than `headers[x] = y`. AxiosHeaders exposes a setter
  // precisely for this, and going through it keeps the interceptor free of
  // assignment-to-parameter-property, which `no-param-reassign` forbids for
  // good reason: silent mutation of a caller's object is hard to trace.
  //
  // Correlation ID: echoed back by the API in logs and error responses so a
  // user-reported failure can be traced to a specific server-side request
  // without exposing any internal detail in the UI.
  config.headers.set('X-Correlation-Id', crypto.randomUUID());

  // Defence in depth. Axios's built-in xsrf handling only applies to
  // same-origin requests; set it explicitly so a cross-origin API still
  // receives the token.
  const method = (config.method ?? 'get').toLowerCase();
  if (UNSAFE_METHODS.has(method)) {
    const token = readCsrfCookie();
    if (token) config.headers.set('X-CSRF-Token', token);
  }

  return config;
});

/** Reads the non-httpOnly CSRF cookie the API issues alongside the session. */
function readCsrfCookie() {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

/* ------------------------------------------------------------------ */
/* Response pipeline                                                    */
/* ------------------------------------------------------------------ */

/**
 * Single-flight refresh. If several requests 401 at once we must not fire
 * several refresh calls — that races, and with rotating refresh cookies it can
 * invalidate the session outright. The first 401 starts the refresh; every
 * other request awaits the same promise.
 */
let refreshPromise: Promise<unknown> | null = null;
let refresher: (() => Promise<unknown>) | undefined;

/**
 * Registers how to renew the session. Set by AuthProvider from the AuthClient,
 * because only the login system knows. Without one, a 401 ends the session.
 */
export function setSessionRefresher(refresh: (() => Promise<unknown>) | undefined) {
  refresher = refresh;
}

function refreshSession(refresh: () => Promise<unknown>) {
  // Not `async`: this returns the shared promise directly. Marking it async
  // would wrap it in a second promise for no benefit, and `require-await`
  // rightly flags an async function that never awaits.
  refreshPromise ??= refresh().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error;

    // No response at all: network failure, DNS, CORS rejection, or timeout.
    if (!response) return Promise.reject(error);

    const isAuthEndpoint =
      config?.skipAuthRefresh ||
      /\/auth\/(refresh|login|logout|saml\/exchange)$/.test(config?.url ?? '');

    if (response.status === 401 && refresher && !config?._retried && !isAuthEndpoint) {
      config._retried = true;
      try {
        await refreshSession(refresher);

        return api.request(config);
      } catch {
        // Refresh failed — the session is genuinely over.
        window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { reason: 'expired' } }));
        return Promise.reject(error);
      }
    }

    if (response.status === 401) {
      window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { reason: 'expired' } }));
    }

    return Promise.reject(error);
  },
);

/* ------------------------------------------------------------------ */
/* Error normalisation                                                  */
/* ------------------------------------------------------------------ */

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Fallback copy per HTTP status, used when a 4xx carries no API message.
 *
 * SECURITY: only the API envelope's `message` / `errors[].message` on a 4xx is
 * ever rendered (as text, never HTML). 5xx bodies, `stack`, and non-JSON
 * bodies can carry stack traces, SQL fragments or internal hostnames, so
 * those always map onto copy we control.
 */
const STATUS_MESSAGES = new Map([
  [400, 'The request could not be processed. Please check the details and try again.'],
  [401, 'Your session has expired. Please sign in again.'],
  [403, 'You do not have permission to perform this action.'],
  [404, 'The requested item could not be found.'],
  [409, 'This action conflicts with the current state. Please refresh and try again.'],
  [413, 'The file you selected is too large.'],
  [422, 'Some of the information provided is not valid.'],
  [429, 'Too many attempts. Please wait a moment and try again.'],
]);

/**
 * Business error codes the API may return in `{ code: "..." }`.
 *
 * ALLOWLIST — only codes listed here produce specific copy. An unrecognised
 * code falls back to the status message, so a new or unexpected server code can
 * never render arbitrary text.
 *
 * A `Map`, not an object literal, and that is a security choice rather than a
 * stylistic one. `LOOKUP[serverSuppliedCode]` on a plain object reaches inherited
 * keys — a response of `{ code: "constructor" }` returns a function, and
 * `"__proto__"` reaches the prototype. A `Map` has no prototype chain to walk,
 * so the whole class of object-injection bug is structurally impossible.
 */
const ERROR_CODE_MESSAGES = new Map([
  ['INVALID_CREDENTIALS', 'The details you entered are incorrect.'],
  ['ACCOUNT_LOCKED', 'This account is locked. Please contact support.'],
  ['OTP_INVALID', 'That code is not valid.'],
  ['OTP_EXPIRED', 'That code has expired. Please request a new one.'],
  ['SESSION_EXPIRED', 'Your session has expired. Please sign in again.'],
]);

/** A non-empty string, trimmed — anything else is treated as absent. */
function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/**
 * The API's own explanation of a 4xx, from its `{ message, errors }` envelope.
 *
 * The first field error wins over the envelope `message`, which for validation
 * failures is just "Validation failed". Only these two fields are read — the
 * API also sends `stack`, which must never reach the UI.
 */
function serverClientErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const envelope = data as { errors?: unknown; message?: unknown };
  const firstFieldError = Array.isArray(envelope.errors)
    ? asText(envelope.errors[0]?.message)
    : null;
  return firstFieldError ?? asText(envelope.message);
}

/**
 * Turns any thrown error into a user-facing string.
 *
 * 4xx responses show the API's own message: those are deliberate, per-request
 * explanations ("Record not found", "\"email\" is required") and far more
 * useful than a generic line. 5xx responses never do — server-side failures
 * are where stack traces and internal detail leak, so they stay generic.
 *
 * @param {unknown} error
 * @returns {string}
 */
export function extractErrorMessage(error: unknown): string {
  if (axios.isCancel?.(error)) return 'The request was cancelled.';

  if (!axios.isAxiosError(error)) return GENERIC_MESSAGE;

  if (error.code === 'ECONNABORTED') {
    return 'The request timed out. Please check your connection and try again.';
  }

  const response = error.response;

  if (!response) {
    // The proxy's 413 page carries no CORS headers, so the browser hides it
    // and an oversized upload surfaces here as if the network were down.
    if (error.config?.data instanceof FormData) {
      return 'The upload failed. The file may be too large — try a smaller file.';
    }
    return 'Unable to reach the server. Please check your connection and try again.';
  }

  const code = response.data?.error_code ?? response.data?.code;
  if (typeof code === 'string' && ERROR_CODE_MESSAGES.has(code)) {
    return ERROR_CODE_MESSAGES.get(code)!;
  }

  // 5xx: never surface server detail. Give the correlation ID so support can
  // trace it in the server logs.
  if (response.status >= 500) {
    const correlationId = response.headers?.['x-correlation-id'];
    return correlationId ? `${GENERIC_MESSAGE} (Reference: ${correlationId})` : GENERIC_MESSAGE;
  }

  // 413 comes from the proxy as an HTML page, never the API envelope.
  if (response.status === 413) return STATUS_MESSAGES.get(413)!;

  return (
    serverClientErrorMessage(response.data) ??
    STATUS_MESSAGES.get(response.status) ??
    GENERIC_MESSAGE
  );
}

async function parseJsonBlob(response: AxiosResponse): Promise<AxiosResponse> {
  const data = response?.data;

  if (!(data instanceof Blob && data.type.includes('json'))) return response;

  return { ...response, data: JSON.parse(await data.text()) };
}

api.interceptors.response.use(parseJsonBlob, async (error) => {
  if (!error.response) return Promise.reject(error);
  const response = await parseJsonBlob(error.response);
  return Promise.reject(
    new AxiosError(error.message, error.code, error.config, error.request, response),
  );
});

export default api;
