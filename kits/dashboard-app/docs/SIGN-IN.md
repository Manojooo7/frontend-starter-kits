# Sign-in

Your backend signs people in and keeps the session in an httpOnly cookie. It can use any identity
provider (Entra ID, Okta, ...). The browser never holds a token.

## What the backend provides

All paths are under `VITE_API_URL`, which is `/api` by default.

| Endpoint                      | What it does                                                         |
| ----------------------------- | -------------------------------------------------------------------- |
| `GET /auth/me`                | Returns the user, or 401 when signed out                             |
| `GET /auth/login?returnTo=/x` | Starts sign-in, sets the cookie, then redirects to `returnTo`        |
| `POST /auth/refresh`          | Renews the cookie, or 401 when it can't. Always 401 if you have none |
| `POST /auth/logout`           | Ends the session and clears the cookie                               |

`GET /auth/me` returns:

```json
{ "id": "42", "name": "Mia Chen", "email": "mia@example.com", "roles": ["admin"] }
```

Roles the app doesn't know are ignored. The list is in `src/shared/auth/types.ts`.

## What the backend must get right

- **Cookie:** `HttpOnly`, `Secure` and `SameSite=Strict` or `Lax`.
- **`returnTo`:** accept only paths on your own site. Otherwise anyone can use your login page to send
  people elsewhere.
- **CSRF:** set a readable `XSRF-TOKEN` cookie. The app sends it back as `X-CSRF-Token` on every POST,
  PUT, PATCH and DELETE, and the backend must compare the two.
- **Permissions:** check them on every request. Hiding a page in the browser protects nothing.

## What happens when a session expires

1. An API call gets a 401.
2. The app calls `/auth/refresh` once, even if several calls failed together, and retries them.
3. If that fails, a "You were signed out" dialog appears over the page.

## Using a different login

Replace `src/app/auth/authClient.ts`. It must satisfy `AuthClient` in `src/shared/auth/types.ts`:
`getUser` and `signIn`, plus `signOut` and `refresh` if your login has them.
