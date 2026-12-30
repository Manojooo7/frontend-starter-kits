# Working in this project

## Structure

```
src/
  app/        startup, routes, layout, login    (composes pages)
  pages/      one file per screen               (composes features)
  features/   business features, each with an index.ts public API
  shared/     reusable code, no business logic
    auth/       who is signed in, roles, session expiry
    mocks/      answers API calls without a backend
    components/ DataTable, ErrorBoundary
    ui/         shadcn components (`pnpm dlx shadcn@latest add <name>`)
    lib/        axios instance, apiClient (toast-aware), queryClient, toast
    security/   storage allowlist, redacting logger, sanitizeHtml, safeUrl
    schemas/    zod primitives (email, name, safeText, ...)
    config/     env.ts: validated env vars
```

Imports go one way: `app → pages → features → shared`. Import a feature through its `index.ts`,
never its internals. ESLint enforces both.

## Add a screen

`src/features/users` shows the whole pattern. For a new "reports" screen:

1. Copy `src/features/users` to `src/features/reports`.
2. `services.ts` calls the API, `hooks.ts` wraps it in TanStack Query, `components/` renders it.
3. Export what pages need from `index.ts`.
4. Add `src/pages/ReportsPage.tsx`, then one entry in `src/app/router/routes.ts`. That gives you the
   route, the nav link and the role check.
5. No API yet? Write `mocks.ts` and add it in `src/app/mocks.ts`.

Then delete the `users` example when you no longer need it.

## Sign-in and roles

- `useAuth()` from `@/shared/auth` gives the user. Roles are listed in `src/shared/auth/types.ts`.
- `src/app/auth/authClient.ts` is the only file that knows which login is used. To change the login,
  replace that file.
- Role checks in the browser only hide screens. **The API must check permissions on every request.**

## Mocks

`pnpm dev:mock` runs the app with fixtures and a pretend login. Mocks are off everywhere else, and a
normal build leaves the fixtures out. Set `VITE_MOCK_ROLE=member` in `.env.mock` to see the app
without admin rights. The header shows a "Mock data" badge whenever mocks are on.

## Conventions

- **HTTP:** `apiClient` from `@/shared/lib/apiClient`. A bare `axios` import is a lint error. Errors
  show a toast by default; pass `silent: true` to handle one yourself.
- **Server data:** TanStack Query. **Client-only state:** `useState`, or a Zustand store in the
  feature when several components share it.
- **Forms:** React Hook Form + Zod, reusing `@/shared/schemas`.
- **Toasts:** `appToast` from `@/shared/lib/toast`, not `sonner`.
- **Storage:** `@/shared/security/storage` (key allowlist). Never store tokens or personal data.
- **Env vars:** every `VITE_*` value is public. Add new ones to `.env.example` and
  `src/shared/config/env.ts`.
- **Commits:** `type(scope): subject`. **Branches:** `type/short-description`.

## Checks

| Script          | What it does                                              |
| --------------- | --------------------------------------------------------- |
| `pnpm verify`   | lint, types, format, unit tests and build (runs pre-push) |
| `pnpm test`     | unit and component tests (Vitest)                         |
| `pnpm test:e2e` | browser tests against mocks (Playwright)                  |
| `pnpm secrets`  | scan the project for secrets                              |

The first browser test run needs `pnpm exec playwright install chromium`.

The same checks run on every pull request. They only block a merge once you protect `main` and make
them required, in the repository's settings.
