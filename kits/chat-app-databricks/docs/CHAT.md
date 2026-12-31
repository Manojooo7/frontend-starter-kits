# The chat backend

What your backend has to provide for the chat screen. The screen itself is in
[CHAT-SCREEN.md](CHAT-SCREEN.md).

## Endpoints

A ready one in Python is in
[backends/chat-python](https://github.com/Manojooo7/frontend-starter-kits/tree/main/backends/chat-python).
Read on to write your own.

All under `VITE_API_URL` (`/api`). Every endpoint must check that the chat belongs to the signed-in user.

| Endpoint            | Answers with                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `POST /chat`        | The answer, streamed (below)                                             |
| `GET /chats`        | `[{ id, title, updatedAt }]`. Limit the number; the screen has no paging |
| `GET /chats/:id`    | `{ id, title, updatedAt, messages }`, or 404                             |
| `DELETE /chats/:id` | Any 2xx                                                                  |

No database yet? Answer `GET /chats` with `[]`. Chats then last until the page is reloaded.

### `POST /chat`

The body is `{ id, messages }`. The browser makes up the `id`, so the first message creates the chat.
`messages` is the whole conversation, the new question last. Each one looks like this:

```json
{ "id": "m1", "role": "user", "parts": [{ "type": "text", "text": "How were sales in June?" }] }
```

- **Save the question before you start answering**, so a reload finds the chat.
- **Don't trust earlier messages if you store them.** The browser can send anything; use your own copy.
- **On Retry** the same question arrives again without the failed answer. Replace, don't add.
- **When the connection closes, stop the model.** That is all the Stop button does, unless you add
  "Surviving a reload" below.

Answer with `Content-Type: text/event-stream`, one JSON object per event. This is the
[AI SDK UI message stream](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol), so any backend that
already speaks it works. By hand, in any language, it is:

```
data: {"type":"start","messageId":"m2"}

data: {"type":"tool-input-available","toolCallId":"c1","toolName":"query_sales","input":{"month":6},"dynamic":true}

data: {"type":"tool-output-available","toolCallId":"c1","output":{"rows":1},"dynamic":true}

data: {"type":"text-start","id":"t1"}

data: {"type":"text-delta","id":"t1","delta":"Sales were "}

data: {"type":"text-delta","id":"t1","delta":"**135**."}

data: {"type":"text-end","id":"t1"}

data: {"type":"finish"}

```

- **`finish` is required.** Without it the screen says the answer was interrupted and offers Retry.
- **Before the stream starts**, refuse with a normal status and `{ "message": "..." }`. A 4xx message is
  shown to the user; a 5xx message never is.
- **During the stream**, send `{"type":"error","errorText":"..."}`. The text is not shown.
- **Nothing to say for a while?** Send a comment line (`: ping` and a blank line) every 15 seconds or so,
  or a proxy may close the connection.
- **Proxies must not collect the answer first.** In nginx: `proxy_buffering off;`.

## Surviving a reload

Optional. Out of the box an answer stops when the page closes. To let it go on, have the backend keep
answering after the connection closes and save the result, then set `RESUMABLE` to `true` in
`src/features/chat/config.ts`. The screen then also picks an answer up when the connection drops. It needs:

- `GET /chats/:id/stream`: the answer being written, **from its beginning**, in the same format as
  `POST /chat`. An answer that ended a moment ago is fine too. 204 when there is none.
- `POST /chats/:id/stop`: the Stop button, since closing the connection no longer stops the model. Any 2xx,
  after what was written so far is saved.
- `"answering": true` in `GET /chats/:id` while an answer is being written, with `messages` up to the
  question.

## Choice forms

To ask with radio buttons, have the agent call a tool named `show_choices` with this input:

```json
{
  "groups": [{ "label": "Format", "options": ["Table", "Chart"], "default": "Table" }],
  "submit": "Continue"
}
```

Give the tool a result straight away (any text) and end the answer. The user's picks come back as a
normal message, one line per group: `Format: Chart`. Input that can't be drawn as a form shows as an
ordinary tool step.

## Safety

- Answers are shown as Markdown without raw HTML, and links ask before leaving the app.
- An answer can contain an image address that leaks data when it loads. The hosting's
  Content-Security-Policy blocks images from other sites; keep it that way (`img-src 'self' data:`).
- Chats are kept in memory only and are cleared at sign-out.

## More that this screen can do

### Thumbs up and down

`PUT /chats/:id/messages/:messageId/rating` with `{ "rating": "up" }` or `"down"`. Any 2xx will do.
`:messageId` is the `messageId` you sent in the `start` event. To show the rating again later, return it on
the message in `GET /chats/:id`: `"metadata": { "rating": "up" }`. No such endpoint? Set `RATINGS` to
`false` in `src/features/chat/config.ts`.

### Editing a question

The edited question arrives with **the id it already had**. Replace it and drop everything after it, just
as on Retry.

### Sharing

Set `SHARING` to `true` in `src/features/chat/config.ts` to let people share a chat by link. It needs:

- `PUT /chats/:id/shared` with `{ "shared": true }` or `false`. Any 2xx will do. **Owner only.**
- `"shared": true` on a shared chat in `GET /chats` and `GET /chats/:id`.
- `GET /chats/:id` also answers other signed-in users when the chat is shared, with `"readOnly": true`.
  Every other endpoint must keep refusing them.

### A form without a tool

An agent without tools can write the form as a line in its answer:

```
[[choices: {"groups":[{"label":"Any to leave out?","options":["No","Yes"],"textWhen":"Yes"}],"submit":"Start"}]]
```

`textWhen` adds a small text box when that option is picked. It also works in the `show_choices` tool.

### Errors in the chat

Send `{"type":"data-error","data":"..."}` to show a text to the user as an error. When the text is
Databricks' own "Credential for user identity ... is not found for the connection ..." message, the screen
shows a Login button instead.

### Asking before a tool runs

After the tool's `tool-input-available`, send
`{"type":"tool-approval-request","toolCallId":"c1","approvalId":"a1"}`, then `finish`. The user sees Allow
and Deny. On Allow, `POST /chat` arrives again with your own message last, where the tool step has
`"state":"approval-responded"` and `"approval":{"id":"a1","approved":true}`. Check it against what you
asked, run the tool, and continue with the same `messageId`. On Deny nothing is sent.
