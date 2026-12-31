# Sign-in

Databricks signs people in before the app opens, so there is no login page to build.

1. Databricks adds the user's identity to every request as headers.
2. `server/server.mjs` reads them and answers `GET /api/_app/me`.
3. `src/app/auth/authClient.ts` gives that user to the app.

There is no sign-out button, because the session belongs to the Databricks workspace.

## Roles

By default everyone who can open the app is a `member`. To use Databricks groups, set `ROLE_GROUPS` in
`app.yaml`:

```yaml
- name: ROLE_GROUPS
  value: 'admin:my-app-admins,member:my-app-users'
```

- The app's roles are listed in `src/shared/auth/types.ts`.
- A user in several groups gets several roles. A user in none can sign in but opens only pages without a
  role.
- User authorization must be on for the app, because the server looks up groups with the user's own
  token.

## Calling your API

The server forwards `/api/*` to `API_URL` with `Authorization: Bearer <the user's token>`. Browser
cookies are not passed on. Your API must check the token and the user's permissions on every request.

## If something is wrong

| You see                                      | Likely cause                                                           |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| "We couldn't load your account"              | `ROLE_GROUPS` is set but user authorization is off. Check the app logs |
| "You can't open this page"                   | The user is not in the group for that role                             |
| "No API is configured (API_URL)." with a 404 | `API_URL` in `app.yaml` is empty                                       |
| "The API could not be reached." with a 502   | `API_URL` is wrong, or the app can't reach that address                |
