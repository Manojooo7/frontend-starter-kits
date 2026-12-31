# The Oxygen chat screen

The code in this folder comes from the `client/` part of
[databricks/app-templates](https://github.com/databricks/app-templates), folder
`e2e-chatbot-app-next`, commit `c09cc0b`, by way of the Oxygen chat app.

**Its [license](LICENSE) allows use only with Databricks services.** Don't copy it into an app that runs
elsewhere; the `chat-app` kit has a chat screen without that limit. Keep `LICENSE` and `NOTICE` with the
code, and keep the note at the top of each file.

## What was changed

Every file was changed to fit this kit:

- It uses the kit's sign-in, API client, toasts and query cache, and the endpoints in `docs/CHAT.md`,
  instead of the template's own server.
- Animations use CSS. `framer-motion`, `swr`, `usehooks-ts` and `fast-deep-equal` are gone.
- React 19 and AI SDK 7.
- The sidebar also links to the app's other pages.
- Labels for screen readers.
- Sharing a chat and picking up an answer after a page reload are off until `config.ts` turns them on.
- Left out: keeping a half-written question
  after a page reload, `?query=` links, and the "Ephemeral", "Feedback disabled" and missing-scope notices.
