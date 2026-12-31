# Where this server comes from

It follows the `server/` part of [databricks/app-templates](https://github.com/databricks/app-templates),
folder `e2e-chatbot-app-next`, commit `c09cc0b`, by way of the Oxygen chat app. Files with code from there
say so on their first line.

**Its [license](LICENSE) allows use only with Databricks services.** Keep `LICENSE` and `NOTICE` with the
code.

## What was changed

- One app instead of four packages, and the endpoints in `docs/CHAT.md`.
- Express 5, AI SDK 7, and one file to deploy.
- Only the owner can delete a chat or stop sharing it.
- What people write is not logged.
- A question is checked and saved before it is answered. Earlier messages come from the database, not from
  the browser.
- Its own tables. Chats saved by the original app are not carried over.
- Left out: chat titles written by a model (the title is the start of the first question), and trying
  again without streaming when an endpoint can't stream (set `MODEL_STREAMING=false` instead).
