import type { Server } from 'node:http';

export interface ServerConfig {
  distDir: string;
  apiUrl?: string;
  databricksHost?: string;
  roleGroups: [role: string, group: string][];
  devUserEmail?: string;
}

export function createApp(config: ServerConfig): Server;
export function parseRoleGroups(text?: string): [role: string, group: string][];
export function readConfig(env: Record<string, string | undefined>, here: string): ServerConfig;
