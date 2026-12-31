import { defineConfig } from 'vite';

/** Bundles the server and its packages into one file, so Databricks has nothing to install. */
export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: 'server/index.ts',
    outDir: 'deploy',
    target: 'node22',
    rolldownOptions: { output: { entryFileNames: 'server.mjs', codeSplitting: false } },
  },
});
