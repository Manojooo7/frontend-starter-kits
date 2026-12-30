# Frontend starter kits

Two ready-to-copy React projects. They share the same code and differ only in hosting and sign-in.

| Kit                                | Use it when                        | Hosting           | Sign-in                    |
| ---------------------------------- | ---------------------------------- | ----------------- | -------------------------- |
| [kits/standard](kits/standard)     | The app does not run on Databricks | Docker + nginx    | Your backend, any provider |
| [kits/databricks](kits/databricks) | The app runs on Databricks Apps    | Small Node server | Databricks                 |

## Start an app

Copy one kit. It is a complete project and doesn't need the rest of this repo.

```bash
git clone --depth 1 https://github.com/Manojooo7/frontend-starter-kits.git
cp -r frontend-starter-kits/kits/standard my-app      # or kits/databricks
cd my-app
git init -b main
pnpm install
pnpm dev:mock                                         # no backend needed
```

You need pnpm and Node 24 for the standard kit, or Node 22 for Databricks.

GitHub's "Use this template" button would copy both kits and the tooling around them, so copy a folder
instead.

## What you get

- Sign-in, roles, protected pages and an expired-session dialog
- One API client with timeouts, error messages and toasts
- A mock mode for building screens before the API exists
- shadcn/ui components, validated forms, and a table with search, sorting and paging
- One example feature, Users, that shows the full pattern
- Unit, component and browser tests, secret scanning, git hooks and pull request checks

It has no backend, database or chat screen.

## Docs

| To do this                                  | Read                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Set up a kit and deploy it                  | Its README: [standard](kits/standard/README.md), [Databricks](kits/databricks/README.md) |
| Find your way around the code, add a screen | [GUIDE.md](core/docs/GUIDE.md), also in every kit under `docs/`                          |
| Connect sign-in                             | [Standard](kits/standard/docs/SIGN-IN.md), [Databricks](kits/databricks/docs/SIGN-IN.md) |
| Know why it was built this way              | [DECISIONS.md](docs/DECISIONS.md)                                                        |

## Changing the kits

`kits/` is generated. Don't edit it by hand.

```
core/                  everything both kits share; never mentions a hosting platform
versions/standard/     what only the standard kit has
versions/databricks/   what only the Databricks kit has
kits/                  the result: core + one version
```

1. Edit `core/` or `versions/`.
2. Run `node scripts/sync.mjs`.
3. In the kit, run `pnpm install && pnpm verify && pnpm test:e2e`.
4. Commit both the source and `kits/`.

New dependency? Run `pnpm add` inside a kit, then copy its `package.json` change and `pnpm-lock.yaml`
to `core/`. Both kits use the same lockfile.

Pull requests fail if `kits/` is out of date or `core/` depends on Databricks.
