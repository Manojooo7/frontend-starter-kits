import { z } from 'zod';

// Zod tests for `eval` support, which the Content-Security-Policy blocks and
// browsers report as a violation. This skips the test; validation is unchanged.
z.config({ jitless: true });

/**
 * Validated application environment.
 *
 * SECURITY — read before adding anything here:
 *
 * Every `VITE_*` variable is inlined into the JavaScript bundle at build time
 * and is readable by anyone who opens devtools. They are PUBLIC configuration,
 * not secrets. Never put an API key, signing key, encryption key, database
 * credential, or any other secret in a `VITE_*` variable. If a value must stay
 * secret, it belongs on the server, behind an endpoint.
 *
 * Parsing happens once, at module load, so a malformed configuration fails
 * immediately at startup rather than surfacing as a confusing runtime error
 * deep inside a request.
 */

const envSchema = z.object({
  /**
   * Base URL for the API.
   *
   * Defaults to the same-origin path `/api`, which is the preferred setup:
   * with a same-origin API the `SameSite=Strict` session cookie works without
   * relaxation and there is no CORS surface at all. Only set an absolute URL
   * when the API genuinely lives on another origin.
   */
  VITE_API_URL: z
    .string()
    .trim()
    .default('/api')
    .refine(
      (value) => value.startsWith('/') || /^https?:\/\//.test(value),
      'VITE_API_URL must be a same-origin path (e.g. "/api") or an absolute http(s) URL.',
    )
    .refine(
      (value) => !value.startsWith('http://') || import.meta.env.DEV,
      'VITE_API_URL must use https in a production build.',
    ),
  /** Answer API calls from fixtures in the browser. Off unless exactly "true". */
  VITE_USE_MOCKS: z.enum(['true', 'false']).default('false'),
});

const parsed = envSchema.safeParse({
  VITE_API_URL: import.meta.env.VITE_API_URL,
  VITE_USE_MOCKS: import.meta.env.VITE_USE_MOCKS,
});

if (!parsed.success) {
  // Deliberately loud and specific: a misconfigured API origin is a
  // deployment defect, and silently falling back would hide it.
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');

  throw new Error(
    `Invalid environment configuration.\n${issues}\n\n` +
      `Copy .env.example to .env and fill in the values.`,
  );
}

export const env = Object.freeze({
  apiUrl: parsed.data.VITE_API_URL,
  useMocks: parsed.data.VITE_USE_MOCKS === 'true',
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
  mode: import.meta.env.MODE,
});

export default env;
