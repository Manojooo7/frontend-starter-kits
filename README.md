# Frontend starter kits

Two ready-to-copy React projects. They share the same code and differ only in hosting and sign-in.

| Kit                                | Use it when                        | Hosting           | Sign-in                    |
| ---------------------------------- | ---------------------------------- | ----------------- | -------------------------- |
| [kits/standard](kits/standard)     | The app does not run on Databricks | Docker + nginx    | Your backend, any provider |
| [kits/databricks](kits/databricks) | The app runs on Databricks Apps    | Small Node server | Databricks                 |

**To start an app**, copy one folder out of `kits/` and follow its README. Each one is complete.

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
