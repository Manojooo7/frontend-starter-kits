# Why it is built this way

**One shared core.** The two hostings differ only in hosting and sign-in, so everything else lives in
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

**The chat is an add-on to both hostings.** It is one folder, `addons/chat/`, put on top of either
version. Apps without a chat don't carry its code or packages.

**The dashboard is an add-on too.** `addons/dashboard/` goes on top of either hosting. It follows the ideas of a
real client app (steps saved as drafts, a leave warning, table filters) with a neutral example, "Requests".

**The steps of a form are a list.** `steps.ts` names each step's schema and fields. The current step is worked
out from the saved data, so reload, links and the back button can't skip an unfinished step.

**Table filters are in `core/`.** They are off unless a table asks for them, and useful in every kit.

**The dashboard kits use a data router.** React Router can only stop someone leaving an unsaved form with that
kind. The routes themselves are listed the same way as in the other kits.

**The two chat kits have different screens.** `oxygen-chat-app` started from a Databricks template whose
license allows use only with Databricks services. So its screen is only in `kits/chat-app-databricks`,
from `versions/databricks-chat/`, with the license next to it. `kits/chat-app` runs anywhere, so its screen
is new code that shares none of Oxygen's.

**Both screens talk to the backend in the same way.** The calls, stream handling and mocks are in
`addons/chat/`. The Oxygen screen was moved onto them, so one backend serves both and a fix is made once.

**The Express server is a kit of its own.** It follows the Oxygen chat app's server, so the same license
applies and it is only in a Databricks kit. It uses the same endpoints as any other backend for the screen,
which is why the screen needed no second version.

**The Express kit deploys as one file.** Its packages are bundled at build time, so a start on Databricks
installs nothing, as with the other Databricks kits.

**The chat uses a public stream format.** Answers arrive in the AI SDK's UI message stream, which other
backends already produce and any language can write. The format is in `addons/chat/docs/CHAT.md`.

**Open chats live in the query cache.** An answer keeps arriving while the user reads another chat, and
signing out clears chats like all other data.

**The chat backend calls models directly.** No agent framework: a short loop in `app/answer.py` asks the
model, runs tools and asks again. It uses the OpenAI-style API because Databricks and most other services
offer it.

**One Databricks app for the chat.** The backend can serve the built screen, so there is one app to
deploy, sign in to and give permissions.

## Not proven yet

The dashboard kits have only been used with mock data, not with a real API.

The Databricks kits are tested with simulated sign-in headers and group lookups, not in a real workspace.
On the first deploy, check that:

- the user's name and email appear in the header
- `ROLE_GROUPS` gives the right roles, with user authorization turned on
- `/api` reaches your API and the API accepts the user's token
- the app recovers when a Databricks session expires while a page is open
- long chat answers arrive word by word and are not cut off

The chat and both its backends, Express and Python, are tested with a pretend model and an ordinary
Postgres. A real model or agent, Lakebase and MLflow are still to be tried.
