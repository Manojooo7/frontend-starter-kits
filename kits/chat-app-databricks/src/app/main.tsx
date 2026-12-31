import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { logger } from '@/shared/security/logger';
import * as storage from '@/shared/security/storage';
import App from './App';
import { authClient } from './auth/authClient';

// After a deploy, an open tab still points at old chunk hashes that no longer exist,
// so lazy pages fail to load. Reload once to pick up the new index.html. The
// timestamp guard stops a reload loop if the chunk is genuinely broken — the
// ErrorBoundary shows instead.
window.addEventListener('vite:preloadError', (event) => {
  if (Date.now() - Number(storage.get<number>('chunkReloadAt', 0)) < 10_000) return;
  // storage blocked — no loop guard, so don't reload
  if (!storage.set('chunkReloadAt', Date.now())) return;
  logger.warn('Stale chunk after deploy, reloading', { error: event.payload?.message });
  event.preventDefault();
  window.location.reload();
});

async function start() {
  // Read directly, not through env.ts: a literal `false` here is what lets the
  // build drop the mocks and their fixtures from the bundle.
  const client =
    import.meta.env.VITE_USE_MOCKS === 'true' ? (await import('./mocks')).startMocks() : authClient;

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App authClient={client} />
    </StrictMode>,
  );
}

void start();
