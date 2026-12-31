/** Settings, read once at the start. `.env.example` and `app.yaml` explain each one. */
import path from 'node:path';

export type RoleGroup = [role: string, group: string];

export interface Config {
  port: number;
  onDatabricks: boolean;
  distDir: string;
  /** Stands in for the platform's login on a laptop. Ignored once deployed. */
  devUserEmail?: string;
  roleGroups: RoleGroup[];
  /** The serving endpoint that answers. */
  endpoint?: string;
  /** An agent at its own address, instead of a serving endpoint. */
  agentUrl?: string;
  modelAsUser: boolean;
  streaming: boolean;
  /** Ratings also go to MLflow. */
  mlflow: boolean;
}

/** "admin:group-a,member:group-b" → [['admin', 'group-a'], ['member', 'group-b']] */
export function parseRoleGroups(text = ''): RoleGroup[] {
  return text
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const [role = '', ...rest] = pair.split(':');
      const group = rest.join(':').trim();
      if (!role.trim() || !group) {
        throw new Error(`ROLE_GROUPS: "${pair}" must look like role:group-name`);
      }
      return [role.trim(), group];
    });
}

export function readConfig(env: NodeJS.ProcessEnv, here: string): Config {
  const onDatabricks = Boolean(env.DATABRICKS_APP_PORT);
  return {
    port: Number(env.DATABRICKS_APP_PORT ?? env.PORT ?? 8000),
    onDatabricks,
    // Next to the server in deploy/, one level up in the repository.
    distDir: path.resolve(here, path.basename(here) === 'server' ? '../dist' : 'dist'),
    devUserEmail: onDatabricks ? undefined : env.DEV_USER_EMAIL || undefined,
    roleGroups: parseRoleGroups(env.ROLE_GROUPS),
    endpoint: env.DATABRICKS_SERVING_ENDPOINT || undefined,
    agentUrl: env.API_PROXY || undefined,
    modelAsUser: env.MODEL_AS_USER === 'true',
    streaming: env.MODEL_STREAMING !== 'false',
    mlflow: Boolean(env.MLFLOW_EXPERIMENT_ID),
  };
}
