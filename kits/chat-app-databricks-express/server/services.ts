import type { Server } from 'node:http';
import path from 'node:path';
import type { Services } from './chats.ts';
import { readConfig } from './config.ts';
import { connectDatabase } from './database/connect.ts';
import { createDatabaseStore } from './database/store.ts';
import { createModelFinder } from './model.ts';
import { RunningAnswers } from './running.ts';
import { createMemoryStore } from './store.ts';
import { connectWorkspace } from './workspace.ts';

/** Reads the settings and connects to everything the server needs. */
export async function createServices(env: NodeJS.ProcessEnv, here: string): Promise<Services> {
  const config = readConfig(env, here);
  const workspace = connectWorkspace(env);
  const sql = connectDatabase(env, workspace);

  if (!sql) console.warn('No database is set: chats are forgotten when the server restarts.');
  if (!config.endpoint && !config.agentUrl) {
    console.warn('DATABRICKS_SERVING_ENDPOINT is not set: questions will fail.');
  }
  // Next to the server in deploy/, inside database/ in the repository.
  const inSource = path.basename(here) === 'server';
  const migrations = path.join(here, inSource ? 'database/migrations' : 'migrations');
  return {
    config,
    workspace,
    store: sql ? await createDatabaseStore(sql, migrations) : createMemoryStore(),
    running: new RunningAnswers(),
    findModel: createModelFinder(config, workspace),
  };
}

/** Listens, and on the way out saves the answers that are still being written. */
export function serve(server: Server, { config, running, store }: Services) {
  server.listen(config.port, '0.0.0.0', () => {
    console.log(`Listening on http://localhost:${config.port}`);
  });
  const stop = async () => {
    server.close();
    // Databricks waits 15 seconds.
    setTimeout(() => process.exit(0), 10_000).unref();
    await running.stopAll();
    await store.close();
    process.exit(0);
  };
  process.once('SIGTERM', () => void stop());
  process.once('SIGINT', () => void stop());
}
