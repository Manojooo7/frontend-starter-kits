// Based on the server in databricks/app-templates, rewritten for this kit. License: ./LICENSE (Databricks use only).
/** Finds out what kind of model or agent answers, and how to call it. */
import { createDatabricksProvider } from '@databricks/ai-sdk-provider';
import {
  extractReasoningMiddleware,
  simulateStreamingMiddleware,
  wrapLanguageModel,
  type LanguageModel,
} from 'ai';
import type { User } from './auth.ts';
import type { Config } from './config.ts';
import type { Workspace } from './workspace.ts';

export interface Model {
  model: LanguageModel;
  /** An agent runs its own tools, on Databricks. */
  isAgent: boolean;
}

export type FindModel = (user: User, chatId: string) => Promise<Model>;

export function createModelFinder(config: Config, workspace: Workspace): FindModel {
  let kind: Promise<string | undefined> | undefined;

  /** Such as `llm/v1/chat` for a model, or `agent/v1/responses`. Asked once. */
  const kindOf = (endpoint: string) => {
    kind ??= workspace
      .call<{ task?: string }>(`/api/2.0/serving-endpoints/${encodeURIComponent(endpoint)}`)
      .then(({ task }) => task)
      .catch((error: unknown) => {
        kind = undefined;
        throw error;
      });
    return kind;
  };

  return async (user, chatId) => {
    const { endpoint, agentUrl } = config;
    if (!endpoint && !agentUrl) throw new Error('DATABRICKS_SERVING_ENDPOINT is not set.');
    const task = agentUrl || !endpoint ? 'agent/v1/responses' : await kindOf(endpoint);
    const isAgent = task !== 'llm/v1/chat';

    const send: typeof fetch = async (url, init) => {
      const headers = new Headers(init?.headers);
      // As the user, an agent sees only what that user may see.
      const own = config.modelAsUser ? user.token : undefined;
      if (config.modelAsUser && !own) {
        throw new Error('MODEL_AS_USER is on but no user token came. Is user authorization on?');
      }
      // A laptop may have no Databricks login; a local agent doesn't need one.
      const token =
        own ?? (agentUrl ? await workspace.token().catch(() => null) : await workspace.token());
      if (token) headers.set('Authorization', `Bearer ${token}`);
      if (own) headers.set('x-forwarded-access-token', own);
      if (agentUrl) headers.set('x-mlflow-return-trace-id', 'true');

      let body = init?.body;
      if (typeof body === 'string' && (agentUrl || task?.startsWith('agent/'))) {
        const context = { conversation_id: chatId, user_id: user.email };
        body = JSON.stringify({ ...(JSON.parse(body) as object), context });
      }
      return fetch(url, { ...init, headers, body });
    };

    const provider = createDatabricksProvider({
      baseURL: agentUrl ?? `${await workspace.host()}/serving-endpoints`,
      formatUrl: ({ baseUrl, path }) => agentUrl ?? `${baseUrl}${path}`,
      useRemoteToolCalling: isAgent,
      fetch: send,
    });
    const name = endpoint ?? 'agent';
    const pick = () => {
      if (!isAgent) return provider.chatCompletions(name);
      return task === 'agent/v2/chat' ? provider.chatAgent(name) : provider.responses(name);
    };

    const middleware = [extractReasoningMiddleware({ tagName: 'think' })];
    if (!config.streaming) middleware.push(simulateStreamingMiddleware());
    return { model: wrapLanguageModel({ model: pick(), middleware }), isAgent };
  };
}
