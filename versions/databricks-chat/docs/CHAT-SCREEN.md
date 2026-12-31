# The chat screen

This is the Oxygen chat app's screen. Its code is in `src/features/chat/vendored`, under a
[license](../src/features/chat/vendored/LICENSE) that allows use only with Databricks services. The code
that talks to the backend is the kit's own, one folder up. What the backend has to provide is in
[CHAT.md](CHAT.md).

## Make it yours

| To change                                                       | Edit                                                     |
| --------------------------------------------------------------- | -------------------------------------------------------- |
| Greeting, suggestions, placeholder, small print, thumbs up/down | `src/features/chat/config.ts`                            |
| The name at the top of the sidebar                              | `src/app/layout/AppLayout.tsx`                           |
| Links in the sidebar                                            | `navLabel` in `src/app/router/routes.ts`                 |
| Colours and text sizes, for the whole app                       | the end of `src/index.css`                               |
| How a message looks                                             | `vendored/message.tsx`, `vendored/message-text-part.tsx` |
| The addresses, or an API with a different format                | `services.ts`, `transport.ts`                            |
| The canned answers in mock mode                                 | `mocks.ts`                                               |

## Two parts that need more from the backend

Sharing a chat, and picking an answer up again after a page reload. Turn them on with `SHARING` and
`RESUMABLE` in `src/features/chat/config.ts` once your backend has the endpoints for them
([CHAT.md](CHAT.md)). The `chat-app-databricks-express` kit has both.

## Not included

File upload. Code blocks have no colours; add the
`@streamdown/code` package if you want them.
