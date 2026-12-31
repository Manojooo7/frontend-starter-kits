# Sign-in

Databricks signs people in before the app opens, so there is no login page to build.

1. Databricks adds the user's identity to every request as headers.
2. `server/auth.ts` reads them, refuses requests without a user, and answers `GET /api/_app/me`.
3. `src/app/auth/authClient.ts` gives that user to the app.

There is no sign-out button, because the session belongs to the Databricks workspace. On your laptop,
`DEV_USER_EMAIL` in `.env` is the user. It is ignored once deployed.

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
- Roles only decide what the screen shows. An endpoint for admins must check the role itself.

## The app or the user

The server calls the model as the app. With `MODEL_AS_USER=true` it calls as the signed-in user, so an
agent sees only the data that user may see. For that, uncomment `user_api_scopes` in `databricks.yml` and
add the scopes your agent's own data needs.

## If something is wrong

| You see                          | Likely cause                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------- |
| "We couldn't load your account"  | `ROLE_GROUPS` is set but user authorization is off. Check the app logs        |
| The sign-in page, on your laptop | `DEV_USER_EMAIL` is not set in `.env`                                         |
| "You can't open this page"       | The user is not in the group for that role                                    |
| Every question ends in an error  | The endpoint's name is wrong, or the app may not query it. Check the app logs |
| Chats are gone after a restart   | No database is set                                                            |
