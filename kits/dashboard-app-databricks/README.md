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

## Dashboard, tables and multi-step form

The app opens on a dashboard with number tiles and charts. Requests has a table with search, filters and
column choice, and a form in three steps that is saved as a draft along the way. `pnpm dev:mock` has sample
data for all of it.

Your backend needs a few endpoints. They and how to make the screens yours are in
[docs/DASHBOARD.md](docs/DASHBOARD.md).
