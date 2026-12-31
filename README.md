# Frontend starter kits

Ready-to-copy React projects. Pick a hosting and what the app starts with. They share the same core.

| Kit                                                                  | Hosting                                               | Sign-in                    | Comes with                         |
| -------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------- | ---------------------------------- |
| [kits/standard](kits/standard)                                       | Anywhere: Docker + nginx                              | Your backend, any provider | The basics                         |
| [kits/databricks](kits/databricks)                                   | Databricks Apps: small Node server                    | Databricks                 | The basics                         |
| [kits/dashboard-app](kits/dashboard-app)                             | Anywhere: Docker + nginx                              | Your backend, any provider | Dashboard, tables, multi-step form |
| [kits/dashboard-app-databricks](kits/dashboard-app-databricks)       | Databricks Apps: small Node server                    | Databricks                 | Dashboard, tables, multi-step form |
| [kits/chat-app](kits/chat-app)                                       | Anywhere: Docker + nginx                              | Your backend, any provider | Chat                               |
| [kits/chat-app-databricks](kits/chat-app-databricks)                 | Databricks Apps: small Node server                    | Databricks                 | Oxygen's chat                      |
| [kits/chat-app-databricks-express](kits/chat-app-databricks-express) | Databricks Apps: Express server with the chat backend | Databricks                 | Oxygen's chat                      |

## Start an app

Copy one kit. It is a complete project and doesn't need the rest of this repo.

```bash
git clone --depth 1 https://github.com/Manojooo7/frontend-starter-kits.git
cp -r frontend-starter-kits/kits/standard my-app      # or another kit
cd my-app
git init -b main
pnpm install
pnpm dev:mock                                         # no backend needed
```

You need pnpm, and Node 22 for the Databricks kits or Node 24 for the others.

GitHub's "Use this template" button would copy every kit and the tooling around them, so copy a folder
instead.

## What you get

- Sign-in, roles, protected pages and an expired-session dialog
- One API client with timeouts, error messages and toasts
- A mock mode for building screens before the API exists
- shadcn/ui components, validated forms, and a table with search, filters, sorting and paging
- One example feature, Users, that shows the full pattern
- Unit, component and browser tests, secret scanning, git hooks and pull request checks

The dashboard kits add number tiles, charts, a table whose filters can be linked to, and a form in steps that
saves drafts, checks each step and warns before unsaved changes are lost.

The chat kits add streamed answers, tool steps, choice forms, stop, retry and a chat history. The
Databricks ones have the Oxygen chat app's screen, which can also edit a question and rate an answer.

`chat-app-databricks-express` is the only complete one: its Express server calls your model or agent, saves
chats in Lakebase, shares them by link and keeps answering when the page is reloaded.

**The two `chat-app-databricks` kits may only be used with Databricks services.** The Oxygen screen and
parts of the Express server come from a Databricks template, and that is its
[license](versions/databricks-chat/src/features/chat/vendored/LICENSE). The other kits have no such limit.

The other kits have no backend. For the chat there is one in Python, in
[backends/chat-python](backends/chat-python): copy that folder next to your app.

## Docs

| To do this                                  | Read                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Set up a kit and deploy it                  | Its README: [standard](kits/standard/README.md), [Databricks](kits/databricks/README.md) |
| Find your way around the code, add a screen | [GUIDE.md](core/docs/GUIDE.md), also in every kit under `docs/`                          |
| Connect sign-in                             | [Standard](kits/standard/docs/SIGN-IN.md), [Databricks](kits/databricks/docs/SIGN-IN.md) |
| Change the dashboard, table or form steps   | [DASHBOARD.md](addons/dashboard/docs/DASHBOARD.md), also in the dashboard kits           |
| Connect the chat to a backend               | [CHAT.md](addons/chat/docs/CHAT.md), also in the chat kits under `docs/`                 |
| Know why it was built this way              | [DECISIONS.md](docs/DECISIONS.md)                                                        |

## Changing the kits

`kits/` is generated. Don't edit it by hand.

```
core/                      everything the kits share; never mentions a hosting platform
versions/standard/         hosting and sign-in for anywhere
versions/databricks/       hosting and sign-in for Databricks Apps
addons/chat/               the chat screen; never mentions a hosting platform
addons/dashboard/          the dashboard, table and multi-step form; never mentions a hosting platform
versions/databricks-chat/  the Oxygen screen, put over addons/chat; Databricks only
versions/databricks-chat-express/  the Express server, for that screen; Databricks only
backends/chat-python/      the Python backend for the other chat kits; a project of its own, not generated
kits/                      the result: core + one version, with or without an add-on
```

1. Edit `core/`, `versions/` or `addons/`.
2. Run `node scripts/sync.mjs`.
3. In the kit, run `pnpm install && pnpm verify && pnpm test:e2e`.
4. Commit both the source and `kits/`.

New dependency? Run `pnpm add` inside a kit, then copy its `package.json` change and `pnpm-lock.yaml`
to `core/`. The other kits have more packages, so they have their own lockfiles in `addons/dashboard/`, `addons/chat/`,
`versions/databricks-chat/` and `versions/databricks-chat-express/`: after any dependency change, run
`pnpm install` in `dashboard-app` and the three chat kits too and copy their lockfiles there.

Pull requests fail if `kits/` is out of date or `core/` or `addons/` depends on Databricks.
