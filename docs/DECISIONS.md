# Why it is built this way

**One shared core, two kits.** The kits differ only in hosting and sign-in, so everything else lives in
`core/` and a fix is made once. A check on every pull request keeps Databricks out of `core/`.

**The finished kits are committed.** `kits/` is generated, but keeping it in the repo means a team can
copy a folder without running anything first.

**TypeScript only.** A JavaScript copy would double the work of every change.

**Sign-in is one replaceable file.** Screens ask `useAuth()` who the user is. Only
`src/app/auth/authClient.ts` knows how that is found out, so a new login system means one new file.

**No tokens in the browser.** The session is an httpOnly cookie, or belongs to Databricks. A script
injected into the page can't read either.

**Mocks replace the network, not the services.** Error handling, toasts and caching behave the same with
mocks as with the real API. Mocks are off by default, and a normal build leaves them out.

**The Databricks server has no npm packages.** There is nothing to install when the app starts and
nothing to patch. If your API already serves the built app, you don't need this server.

**Databricks gets a ready-built folder.** `pnpm run package` collects only what is needed to run, so
Databricks doesn't rebuild the app.

**Roles fail closed.** If the user's Databricks groups can't be read, the app shows an error with a
retry button. It never guesses a role.

## Not proven yet

The Databricks kit is tested with simulated sign-in headers and group lookups, not in a real workspace.
On the first deploy, check that:

- the user's name and email appear in the header
- `ROLE_GROUPS` gives the right roles, with user authorization turned on
- `/api` reaches your API and the API accepts the user's token
- the app recovers when a Databricks session expires while a page is open
