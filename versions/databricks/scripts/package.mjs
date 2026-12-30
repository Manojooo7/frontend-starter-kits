/**
 * Collects exactly what the app needs to run into deploy/: the built files, the
 * server and app.yaml. No package.json on purpose, so Databricks has nothing to
 * install or build and starts the same files CI tested.
 */
import { cpSync, mkdirSync, rmSync } from 'node:fs';

rmSync('deploy', { recursive: true, force: true });
mkdirSync('deploy');
cpSync('dist', 'deploy/dist', { recursive: true });
cpSync('server/server.mjs', 'deploy/server.mjs');
cpSync('app.yaml', 'deploy/app.yaml');
console.log('Packaged into deploy/');
