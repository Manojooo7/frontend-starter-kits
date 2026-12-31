/** Puts the server together. Add your own endpoints in `apiRoutes`. */
import path from 'node:path';
import express, { Router, type ErrorRequestHandler } from 'express';
import { refuseOtherSites, requireUser, sendMe } from './auth.ts';
import { chatRoutes, type Services } from './chats.ts';

function apiRoutes(services: Services) {
  const { config, workspace } = services;
  const api = Router();
  api.use(refuseOtherSites, requireUser(config), express.json({ limit: '20mb' }));
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/_app/me', sendMe(config, workspace));
  api.use(chatRoutes(services));
  // Yours: api.use('/reports', reportRoutes(services));

  api.use((_req, res) => void res.status(404).json({ message: 'Not found.' }));
  return api;
}

/** The chat screen shows `message` to the user, so it never holds details of a crash. */
const sendError: ErrorRequestHandler = (error: Error & { status?: number }, _req, res, next) => {
  const status = error.status ?? 500;
  if (status >= 500) console.error('Request failed:', error);
  if (res.headersSent) return next(error);
  const message = status === 413 ? 'This is too large to send.' : 'The request is not valid.';
  res.status(status).json({ message: status >= 500 ? 'Something went wrong.' : message });
};

/** Everything under /api. `pnpm dev` puts Vite behind it; a deployed app the built screen. */
export function createApi(services: Services) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', apiRoutes(services), sendError);
  return app;
}

export function createApp(services: Services) {
  const app = createApi(services);
  const { distDir } = services.config;

  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    });
    next();
  });
  // Names in assets/ change with their content; index.html must never be stale. A missing
  // asset is a 404: index.html in its place breaks the app in confusing ways.
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      immutable: true,
      maxAge: '1y',
      fallthrough: false,
    }),
  );
  app.use(express.static(distDir, { index: false, cacheControl: false }));
  app.get('/{*page}', (_req, res) => {
    res.set('Cache-Control', 'no-cache').sendFile(path.join(distDir, 'index.html'));
  });
  app.use(sendError);
  return app;
}
