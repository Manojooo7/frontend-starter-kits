/** `pnpm dev`: the API and Vite together, so there is one address and nothing to proxy. */
import http from 'node:http';
import { createServer } from 'vite';
import { createApi } from './app.ts';
import { createServices, serve } from './services.ts';

const services = await createServices(process.env, import.meta.dirname);
const app = createApi(services);
const server = http.createServer(app);
const vite = await createServer({
  server: { middlewareMode: { server } },
  // The default writes a temporary file, which makes `node --watch` restart forever.
  configLoader: 'native',
});
app.use(vite.middlewares);
serve(server, services);
