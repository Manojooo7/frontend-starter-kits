import type { AxiosRequestConfig } from 'axios';
import { api, extractErrorMessage } from '@/shared/lib/axios';
import { appToast } from '@/shared/lib/toast';

/**
 * Toast-aware HTTP client built on top of the configured axios instance.
 *
 * Toasts are OPT-IN per request: a call is silent unless you ask for feedback.
 * The one exception is errors, which always toast (set `silent: true` to mute).
 *
 * @typedef {Object} ToastOptions
 * @property {string} [loading]  Show a loading toast with this text while in flight.
 * @property {string|((data:any)=>string)} [success]  Show a success toast on resolve.
 * @property {string|((err:any)=>string)} [error]  Override the auto error message.
 * @property {boolean} [silent]  Suppress the automatic error toast.
 * @property {boolean} [raw]  Resolve with the full axios response instead of `.data`.
 * @property {(payload:any)=>void|Promise<void>} [validate]  Post-response hook
 *   that runs AFTER the HTTP request resolves but BEFORE the success toast.
 *   Throw to mark the whole flow as failed — the loading/success toast becomes
 *   an error toast and the returned promise rejects. Useful for business-level
 *   checks (role gates, license checks, 2FA verification) that should be
 *   treated as request failures by the caller.
 *
 * Usage:
 *   apiClient.get('/templates')                              // silent
 *   apiClient.post('/templates', body, {                     // full feedback
 *     loading: 'Saving template…',
 *     success: 'Template saved',
 *   })
 *
 * Extend here for: response envelopes, pagination unwrapping, caching, etc.
 */

/**
 * Core request runner. Wires the axios promise to sonner toasts according to
 * the supplied options, then resolves with the response data (or full response
 * when `raw` is set).
 */
export interface RequestOptions<T = unknown> {
  loading?: string;
  success?: string | ((data: T) => string);
  error?: string | ((err: unknown) => string);
  silent?: boolean;
  raw?: boolean;
  validate?: (payload: T) => void | Promise<void>;
}

async function request<T = unknown>(
  config: AxiosRequestConfig,
  options: RequestOptions<T> = {},
): Promise<T> {
  const { loading, success, error, silent = false, raw = false, validate } = options;

  // Compose the full flow: HTTP request → optional validate hook. A validate
  // throw rejects the whole promise, so toast.promise routes to the error
  // branch even though the underlying request succeeded.
  const flow = (async () => {
    const res = await api.request(config);
    const payload = (raw ? res : res.data) as T;
    if (validate) await validate(payload);
    return payload;
  })();

  if (loading) {
    appToast.promise(flow, {
      loading,
      success: (data: T) => (typeof success === 'function' ? success(data) : (success ?? 'Done')),
      error: (err: unknown) =>
        typeof error === 'function' ? error(err) : (error ?? extractErrorMessage(err)),
    });
    return flow;
  }

  try {
    const data = await flow;
    if (success) {
      appToast.success(typeof success === 'function' ? success(data) : success);
    }
    return data;
  } catch (err) {
    if (!silent) {
      const message =
        typeof error === 'function' ? error(err) : (error ?? extractErrorMessage(err));
      // Same id = same toast: a query retry or several cards failing together
      // update one toast instead of stacking duplicates.
      appToast.error(message, { id: message });
    }
    throw err;
  }
}

type Opts<T> = RequestOptions<T> | undefined;
type Cfg = AxiosRequestConfig | undefined;

export const apiClient = {
  request,
  get: <T = unknown>(url: string, options?: Opts<T>, config?: Cfg) =>
    request<T>({ ...config, method: 'get', url }, options),
  delete: <T = unknown>(url: string, options?: Opts<T>, config?: Cfg) =>
    request<T>({ ...config, method: 'delete', url }, options),
  post: <T = unknown>(url: string, data?: unknown, options?: Opts<T>, config?: Cfg) =>
    request<T>({ ...config, method: 'post', url, data }, options),
  put: <T = unknown>(url: string, data?: unknown, options?: Opts<T>, config?: Cfg) =>
    request<T>({ ...config, method: 'put', url, data }, options),
  patch: <T = unknown>(url: string, data?: unknown, options?: Opts<T>, config?: Cfg) =>
    request<T>({ ...config, method: 'patch', url, data }, options),
};

export default apiClient;
