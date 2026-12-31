# The chat screen

Everything is in `src/features/chat`. The page is `src/pages/ChatPage.tsx`.

## Make it yours

| To change                                        | Edit                          |
| ------------------------------------------------ | ----------------------------- |
| Greeting, suggestions, placeholder, small print  | `config.ts`                   |
| How a message looks, or a new kind of content    | `components/Message.tsx`      |
| The addresses, or an API with a different format | `services.ts`, `transport.ts` |
| The canned answers in mock mode                  | `mocks.ts`                    |
| The page the app opens on                        | `src/pages/HomePage.tsx`      |

## What the backend provides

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
- **When the connection closes, stop the model.** That is all the Stop button does.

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

## Not included

File upload, thumbs up/down, editing a sent message, approving a tool before it runs, and picking an
answer up again after a page reload. Code blocks have no colours; add the `@streamdown/code` package if
you want them.
