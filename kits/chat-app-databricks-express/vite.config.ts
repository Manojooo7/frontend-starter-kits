import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Dev-only reverse proxy: the browser calls same-origin `/api`, Vite forwards
  // it to the real backend server-to-server, so CORS never comes into play.
  const proxyTarget = env.VITE_DEV_API_PROXY;

  return {
    plugins: [tailwindcss(), react()],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    server: proxyTarget
      ? { proxy: { '/api': { target: proxyTarget, changeOrigin: true } } }
      : undefined,
  };
});
