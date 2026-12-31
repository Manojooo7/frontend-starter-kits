# React Starter

A React app that runs anywhere Docker does. Vite 8, React 19, TypeScript, Tailwind 4, shadcn/ui,
TanStack Query and Table, React Hook Form + Zod.

## Start

Needs Node 24 (`.nvmrc`) and pnpm.

```bash
git init -b main      # first, so the install can set up the git hooks
pnpm install
pnpm dev:mock         # no backend needed
```

Then make it yours: the name in `package.json`, `<title>` in `index.html`, the heading in
`src/app/layout/AppLayout.tsx` and `src/pages/SignInPage.tsx`, and `NAMESPACE` in
`src/shared/security/storage.ts`.

How the code is organised and how to add a screen: [docs/GUIDE.md](docs/GUIDE.md). How sign-in works:
[docs/SIGN-IN.md](docs/SIGN-IN.md).

## Connect your backend

```bash
cp .env.example .env  # set VITE_DEV_API_PROXY to your API, e.g. http://localhost:3000
pnpm dev
```

Sign-in goes through your backend, which can use any identity provider (Entra ID, Okta, ...). It needs
four endpoints, listed in `src/app/auth/authClient.ts`. If your login works differently, replace that
file; nothing else changes.

## Deploy

```bash
docker build -t my-app .
docker run -p 8080:80 my-app
```

- **Send `/api` to your backend**, in `nginx.conf` (example inside) or at your load balancer. Until
  then `/api` answers 404.
- **API on another address?** Build with `--build-arg VITE_API_URL=https://...` and allow it in the
  `Content-Security-Policy` line in `nginx.conf`.
- Serve it over HTTPS. Browsers disable features the app uses on plain HTTP, except on localhost.

## Checks on pull requests

GitHub Actions: `.github/workflows/ci.yml`. GitLab: `.gitlab-ci.yml`. Delete the one you don't use.

## Dashboard, tables and multi-step form

The app opens on a dashboard with number tiles and charts. Requests has a table with search, filters and
column choice, and a form in three steps that is saved as a draft along the way. `pnpm dev:mock` has sample
data for all of it.

Your backend needs a few endpoints. They and how to make the screens yours are in
[docs/DASHBOARD.md](docs/DASHBOARD.md).
