import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { api } from '@/shared/lib/axios';

/**
 * Answers API calls in the browser, so screens can be built before the backend
 * exists. It replaces only axios's network step: services, interceptors, error
 * handling and toasts all run exactly as they do against the real API.
 *
 * Loaded only when VITE_USE_MOCKS=true. In any other build this file and every
 * fixture are left out of the bundle.
 */
export interface MockRequest {
  params: Map<string, string>;
  query: Record<string, unknown>;
  body: unknown;
}

export interface MockRoute {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Path as the service calls it, with `:name` for parameters, e.g. `/users/:id`. */
  path: string;
  handle: (request: MockRequest) => unknown;
}

/** Throw from a handler to answer with an error status. */
export class MockError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Mock ${status}`);
    this.status = status;
    this.body = body;
  }
}

function matchPath(pattern: string, path: string): Map<string, string> | null {
  const wanted = pattern.split('/');
  const actual = path.split('/');
  if (wanted.length !== actual.length) return null;

  const params = new Map<string, string>();
  const matches = wanted.every((part, index) => {
    const value = actual.at(index) ?? '';
    if (!part.startsWith(':')) return part === value;
    params.set(part.slice(1), decodeURIComponent(value));
    return true;
  });
  return matches ? params : null;
}

function answer(routes: MockRoute[], config: InternalAxiosRequestConfig) {
  const path = (config.url ?? '').split('?')[0] ?? '';

  for (const route of routes) {
    const params = route.method === config.method ? matchPath(route.path, path) : null;
    if (!params) continue;
    const body: unknown = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    try {
      const data = route.handle({ params, query: config.params ?? {}, body });
      return { status: 200, data };
    } catch (error) {
      if (error instanceof MockError) return { status: error.status, data: error.body };
      throw error;
    }
  }
  return { status: 404, data: { message: `No mock for ${config.method} ${path}` } };
}

export function installMockApi(routes: MockRoute[], delayMs = 250) {
  api.defaults.adapter = async (config) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    const { status, data } = answer(routes, config);
    // Cloned, like a real response: callers can't mutate the fixtures by accident.
    // A stream can only be read once, so it is handed over as it is.
    const response = {
      status,
      statusText: '',
      data: data instanceof ReadableStream ? data : structuredClone(data),
      headers: new AxiosHeaders(),
      config,
    };
    if (status < 400) return response;
    const code = status < 500 ? AxiosError.ERR_BAD_REQUEST : AxiosError.ERR_BAD_RESPONSE;
    throw new AxiosError(`Request failed: ${status}`, code, config, null, response);
  };
}
