# Chat App for Databricks, with an Express server

The Oxygen chat screen and its own Express server, in one app on Databricks Apps. Express 5, AI SDK,
Drizzle, Vite 8, React 19, TypeScript, Tailwind 4, shadcn/ui.

**The [license](server/LICENSE) allows use only with Databricks services.** The screen and parts of the
server come from a Databricks template. Keep the `LICENSE` and `NOTICE` files, and don't move this kit to
another host.

## Start

Needs Node 22 (`.nvmrc`, the version Databricks Apps runs) and pnpm.

```bash
git init -b main      # first, so the install can set up the git hooks
pnpm install
pnpm dev:mock         # canned answers: no server, model or workspace needed
```

With the real server and a real model:

```bash
databricks auth login --profile my-profile
cp .env.example .env  # then set DATABRICKS_CONFIG_PROFILE and DATABRICKS_SERVING_ENDPOINT
pnpm dev              # http://localhost:8000, screen and server together
```

Then make it yours: the name in `package.json` and `databricks.yml`, `<title>` in `index.html`, the
heading in `src/app/layout/AppLayout.tsx` and `src/pages/SignInPage.tsx`, and `NAMESPACE` in
`src/shared/security/storage.ts`.

## What the chat does

Streamed answers, tool steps, choice forms, stop, retry, editing a question, thumbs up and down, a chat
history, and:

- **An answer survives a reload.** The server keeps writing when the page closes and saves the result.
- **A chat can be shared by link.** Anyone who can open the app can then read it, but not change it.

## The server

| File                  | What it does                                                        |
| --------------------- | ------------------------------------------------------------------- |
| `server/assistant.ts` | **Instructions and tools for a plain model. Start here**            |
| `server/app.ts`       | Puts the server together. Your own endpoints go in `apiRoutes`      |
| `server/chats.ts`     | The chat endpoints, described in [docs/CHAT.md](docs/CHAT.md)       |
| `server/answer.ts`    | Writes one answer and saves it                                      |
| `server/running.ts`   | Keeps answers going when the page closes                            |
| `server/model.ts`     | Calls the model or agent                                            |
| `server/auth.ts`      | Who is signed in and their roles, see [SIGN-IN.md](docs/SIGN-IN.md) |
| `server/database/`    | Tables, queries and migrations                                      |
| `server/config.ts`    | Reads the settings                                                  |

**Model or agent.** The server asks Databricks what the endpoint is. A plain model gets the instructions
and tools from `assistant.ts`. An agent brings its own, so those are not used.

**Add an endpoint.** Write a router in a new file and add it to `apiRoutes` in `server/app.ts`. The user is
already checked; `userOf(res)` tells you who it is.

**Change a table.** Edit `server/database/schema.ts`, run `pnpm db:generate`, and commit the new file in
`migrations/`. The server applies it at the next start.

The Users page is the kit's example screen and has data only in mock mode. Give it an endpoint, or remove
it: [docs/GUIDE.md](docs/GUIDE.md).

## Settings

In `app.yaml` when deployed, in `.env` on your laptop.

| Setting                       | What it does                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `DATABRICKS_SERVING_ENDPOINT` | The model or agent that answers                                                |
| `API_PROXY`                   | The full address of an agent that is not a serving endpoint, used instead      |
| `ROLE_GROUPS`                 | Which Databricks groups give which role. Empty makes everyone a `member`       |
| `MODEL_AS_USER`               | `true`: ask as the user, so an agent sees only what they may. Default: the app |
| `MODEL_STREAMING`             | `false` for an endpoint that can't stream. The answer then arrives in one go   |
| `LAKEBASE_ENDPOINT`           | The database for saved chats                                                   |
| `MLFLOW_EXPERIMENT_ID`        | Also sends ratings to MLflow, next to the agent's trace                        |

Without a database, chats are lost when the app restarts. That is fine for a demo only.

## Deploy

With the [Databricks CLI](https://docs.databricks.com/dev-tools/cli/) installed and signed in:

1. Set `serving_endpoint` in `databricks.yml`.
2. To keep chats, uncomment `postgres` in `databricks.yml` and `LAKEBASE_ENDPOINT` in `app.yaml`. The
   server makes its own tables, in a schema named `chat_app`.
3. Run `pnpm run deploy`. This deploys the "dev" target.

It builds the screen, puts the server and its packages into one file, and uploads only that. Databricks has
nothing to install or build. For production, run `pnpm run package`, then `databricks bundle deploy -t prod`
and `databricks bundle run app -t prod`.

**Run one instance** (the default). Answers being written are kept in the server's memory, so with more
instances, Stop and picking up an answer after a reload would not always work.

## Test

`pnpm verify` runs the checks and the unit tests, `pnpm test:e2e` the browser tests. The server is tested
against a stand-in for Databricks. To run its tests on a real database too:

```bash
TEST_DATABASE_URL=postgres://user:password@localhost:5432/test pnpm vitest run server
```

Use a database just for this: the tests drop the schema `chat_app` in it.

## More

How the code is organised and how to add a screen: [docs/GUIDE.md](docs/GUIDE.md). Changing the chat
screen: [docs/CHAT-SCREEN.md](docs/CHAT-SCREEN.md). What came from the template and what was changed:
[server/README.md](server/README.md).
