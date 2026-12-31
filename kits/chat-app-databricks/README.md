# React Starter for Databricks Apps

A React app hosted on Databricks Apps. Vite 8, React 19, TypeScript, Tailwind 4, shadcn/ui, TanStack
Query and Table, React Hook Form + Zod.

## Start

Needs Node 22 (`.nvmrc`, the version Databricks Apps runs) and pnpm.

```bash
git init -b main      # first, so the install can set up the git hooks
pnpm install
pnpm dev:mock         # no backend or workspace needed
```

Then make it yours: the name in `package.json` and `databricks.yml`, `<title>` in `index.html`, the
heading in `src/app/layout/AppLayout.tsx` and `src/pages/SignInPage.tsx`, and `NAMESPACE` in
`src/shared/security/storage.ts`.

How the code is organised and how to add a screen: [docs/GUIDE.md](docs/GUIDE.md). How sign-in works:
[docs/SIGN-IN.md](docs/SIGN-IN.md).

## How it runs

Databricks signs people in before the app opens. `server/server.mjs` has no npm packages and does three
things:

| Address        | What it does                                                                 |
| -------------- | ---------------------------------------------------------------------------- |
| `/api/_app/me` | Tells the app who is signed in, from the headers Databricks adds             |
| `/api/*`       | Forwards to your API (`API_URL`) with the user's own token as a bearer token |
| anything else  | Serves the built app                                                         |

If your API already serves the built app itself (for example one FastAPI app for both), you don't need
this server. Serve `dist/` from there and provide `/api/_app/me`.

## Settings

In `app.yaml`:

- **`API_URL`**: where `/api/*` goes. Empty means there is no API yet.
- **`ROLE_GROUPS`**: which Databricks groups give which role, e.g.
  `admin:my-app-admins,member:my-app-users`. Empty makes everyone a `member`. This reads the user's
  groups with their own token, so user authorization must be on for the app.

## Deploy

With the [Databricks CLI](https://docs.databricks.com/dev-tools/cli/) installed and signed in:

```bash
pnpm run deploy                      # the "dev" target
```

This builds the app, collects `dist/`, the server and `app.yaml` into `deploy/`, and uploads only that.
Databricks has nothing to install or build. For production, run `pnpm run package`, then
`databricks bundle deploy -t prod` and `databricks bundle run app -t prod`.

## Try the real server on your laptop

```bash
pnpm build
DEV_USER_EMAIL=you@example.com API_URL=http://localhost:3000 pnpm start   # http://localhost:8000
```

For hot reload against it, also set `VITE_DEV_API_PROXY=http://localhost:8000` in `.env` and run
`pnpm dev`. `DEV_USER_EMAIL` is ignored once deployed.

## Chat

The app opens on a chat screen: streamed answers, tool steps, choice forms, stop, retry and a history.
`pnpm dev:mock` answers with canned text, so you can try all of it without a model.

Your backend needs a few endpoints, listed in [docs/CHAT.md](docs/CHAT.md). To make the screen yours, see
[docs/CHAT-SCREEN.md](docs/CHAT-SCREEN.md).

The screen is the Oxygen chat app's, in `src/features/chat/vendored`. **Its
[license](src/features/chat/vendored/LICENSE) allows use only with Databricks services.** Keep that file,
and don't move this kit to another host.
