/**
 * Collects exactly what the app needs to run into deploy/: the built files, the
 * server in one file, the database migrations and app.yaml. No package.json on
 * purpose, so Databricks has nothing to install or build and starts the same files
 * CI tested.
 */
import { cpSync } from 'node:fs';
import { build } from 'vite';

// Empties deploy/ first.
await build({ configFile: 'vite.server.config.ts' });
cpSync('dist', 'deploy/dist', { recursive: true });
cpSync('server/database/migrations', 'deploy/migrations', { recursive: true });
cpSync('app.yaml', 'deploy/app.yaml');
console.log('Packaged into deploy/');
