import postgres from 'postgres';
import type { Workspace } from '../workspace.ts';

/** A connection pool, or null when no database is set. */
export function connectDatabase(env: NodeJS.ProcessEnv, workspace: Workspace) {
  const options = { max: 10, idle_timeout: 20, onnotice: () => undefined };
  if (env.POSTGRES_URL) return postgres(env.POSTGRES_URL, options);
  if (!env.PGHOST) return null;

  // Lakebase. Databricks sets the PG* variables; the password is a token that lasts an hour,
  // so each new connection asks for a fresh one.
  const endpoint = env.LAKEBASE_ENDPOINT;
  const password = async () => {
    // An older "provisioned" instance takes the app's own token.
    if (!endpoint) return workspace.token();
    const body = { endpoint };
    const credential = await workspace.call<{ token: string }>('/api/2.0/postgres/credentials', {
      method: 'POST',
      body,
    });
    return credential.token;
  };
  return postgres({
    ...options,
    host: env.PGHOST,
    port: Number(env.PGPORT ?? 5432),
    database: env.PGDATABASE ?? 'databricks_postgres',
    username: env.PGUSER,
    password,
    ssl: env.PGSSLMODE === 'disable' ? false : 'require',
  });
}
