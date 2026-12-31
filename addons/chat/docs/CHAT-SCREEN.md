# The chat screen

Everything is in `src/features/chat`. The page is `src/pages/ChatPage.tsx`. What the backend has to
provide is in [CHAT.md](CHAT.md).

## Make it yours

| To change                                        | Edit                          |
| ------------------------------------------------ | ----------------------------- |
| Greeting, suggestions, placeholder, small print  | `config.ts`                   |
| How a message looks, or a new kind of content    | `components/Message.tsx`      |
| The addresses, or an API with a different format | `services.ts`, `transport.ts` |
| The canned answers in mock mode                  | `mocks.ts`                    |
| The page the app opens on                        | `src/pages/HomePage.tsx`      |

## Not included

File upload, thumbs up/down, editing a sent message, approving a tool before it runs, and picking an
answer up again after a page reload. Code blocks have no colours; add the `@streamdown/code` package if
you want them.
