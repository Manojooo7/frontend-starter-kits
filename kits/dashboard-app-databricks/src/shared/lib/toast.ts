import { toast, type ExternalToast } from 'sonner';

/**
 * The application's toast vocabulary.
 *
 * Every toast renders the same three things — icon, type label, message:
 *
 *     [✓]  Success
 *          Your file was uploaded
 *
 * The icon comes from `shared/ui/sonner.jsx`, which maps one per type. The
 * label is the toast *title* and the caller's message is the *description*, so
 * both land in sonner's own `[data-title]` / `[data-description]` slots that
 * `index.css` already styles. Callers pass only the message.
 *
 * Pass `title` in options to override the label for a one-off:
 * `appToast.error('…', { title: 'Upload failed' })`.
 */

/**
 * Label, duration and sonner function for each type.
 *
 * A `Map` keyed by an explicit type, rather than `toast[type]` on an object
 * literal — the same reasoning as the error-code table in `shared/lib/axios.js`:
 * indexing a plain object reaches inherited keys, so a `type` of `constructor`
 * or `__proto__` resolves to something from the prototype chain. A Map has no
 * chain to walk, which is also what keeps the object-injection lint quiet.
 *
 * Errors run longer than the rest: they carry something to act on and vanish
 * too fast at the 4s default. Loading never expires — `promise` replaces it.
 */
type ToastType = 'success' | 'error' | 'warning' | 'info' | 'loading';
type ToastOptions = ExternalToast & { title?: string };
type Template<T> = string | ((value: T) => string) | undefined;

const TOAST_TYPES = new Map<
  ToastType,
  { label: string; duration: number; show: typeof toast.success }
>([
  ['success', { label: 'Success', duration: 4000, show: toast.success }],
  ['error', { label: 'Error', duration: 8000, show: toast.error }],
  ['warning', { label: 'Warning', duration: 6000, show: toast.warning }],
  ['info', { label: 'Information', duration: 4000, show: toast.info }],
  ['loading', { label: 'Loading', duration: Infinity, show: toast.loading }],
]);

function show(type: ToastType, message?: string, options: ToastOptions = {}) {
  const { title, ...rest } = options;
  const config = TOAST_TYPES.get(type)!;

  return config.show(title ?? config.label, {
    description: message,
    duration: config.duration,
    ...rest,
  });
}

export const appToast = {
  success: (message?: string, options?: ToastOptions) => show('success', message, options),
  error: (message?: string, options?: ToastOptions) => show('error', message, options),
  info: (message?: string, options?: ToastOptions) => show('info', message, options),
  warning: (message?: string, options?: ToastOptions) => show('warning', message, options),
  loading: (message?: string, options?: ToastOptions) => show('loading', message, options),

  /**
   * Loading toast that turns into success or error in place.
   *
   * Built on `show` rather than sonner's `toast.promise`, which takes a single
   * string per state and offers no way to split it into title and description —
   * the three states would lose the icon+label+message shape every other toast
   * has. Reusing the returned id replaces the toast instead of stacking a
   * second one on top.
   *
   * The original promise is returned untouched, so the caller still owns
   * rejection handling; the internal handler only drives the toast.
   */
  promise: <T>(
    promise: Promise<T>,
    {
      loading,
      success,
      error,
    }: { loading?: string; success?: Template<T>; error?: Template<unknown> } = {},
  ) => {
    const id = show('loading', loading);

    const settle = <V>(value: V, type: ToastType, template: Template<V>) => {
      show(type, typeof template === 'function' ? template(value) : template, { id });
    };

    promise
      .then((data) => settle(data, 'success', success))
      .catch((err) => settle(err, 'error', error));
    return promise;
  },

  dismiss: (toastId?: string | number) => toast.dismiss(toastId),
};

export default appToast;
