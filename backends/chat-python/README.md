# Chat backend

The Python backend for the `chat-app` and `chat-app-databricks` kits: FastAPI, any model with an
OpenAI-style API, and chats saved in SQLite or Postgres.

## Start

Needs [uv](https://docs.astral.sh/uv/), which also installs Python.

```bash
cp .env.example .env     # fill in MODEL and MODEL_API_KEY
uv run python -m app.main               # http://localhost:8000
```

Then start the chat screen in its own folder, with this line in its `.env`:

```bash
VITE_DEV_API_PROXY=http://localhost:8000
```

and `pnpm dev`. `.env.example` also shows how to use a Databricks model from your laptop.

## Make it yours

| To change                                 | Edit            |
| ----------------------------------------- | --------------- |
| How the assistant behaves                 | `app/prompt.md` |
| What it can look up or do                 | `app/tools.py`  |
| Who is signed in                          | `app/auth.py`   |
| How an answer is written, limits on steps | `app/answer.py` |
| Where chats are kept                      | `app/store.py`  |

### Add a tool

A tool is its input, a function, and an entry in `TOOLS`:

```python
class SalesQuery(BaseModel):
    month: int = Field(ge=1, le=12)


def sales(query: SalesQuery, user: User) -> list[dict[str, object]]:
    return find_sales(month=query.month, region=region_of(user))
```

The model decides when to call it and with what. **Check in the function what this user may see**; the
model can be talked into asking for anything. On Databricks, `user.token` lets a tool act as the user.

## Deploy

### On Databricks

One app serves both the screen and the API, so you don't need the kit's own Node server.

```bash
# in the chat-app-databricks kit
pnpm build && rm -rf ../my-backend/static && cp -r dist ../my-backend/static
# here
databricks bundle deploy && databricks bundle run app
```

- **Model:** set the endpoint in `databricks.yml`. The app gets permission to call it.
- **Chats:** the disk is wiped at every restart. For anything real, uncomment the Lakebase lines in
  `databricks.yml` and set `LAKEBASE_ENDPOINT` in `app.yaml`. The table is created at the first start.
- **Roles:** set `ROLE_GROUPS` in `app.yaml` and turn on user authorization.

### Anywhere else

Use the `chat-app` kit here. The screen in `chat-app-databricks` may only be used with Databricks services.

```bash
docker build -t my-backend .
docker run -p 8000:8000 --env-file .env my-backend
```

- **Use Postgres:** a file inside a container is lost with it.
- **Sign-in is yours to add.** The backend believes the `X-Forwarded-Email` header once
  `TRUST_PROXY_HEADERS=true`, which fits a sign-in proxy such as oauth2-proxy. Only do that when the
  proxy is the only way in. For your own login, replace `current_user` in `app/auth.py` and add the
  `/auth/login`, `/auth/refresh` and `/auth/logout` addresses the `chat-app` kit calls. Until then its
  Sign out button shows an error.
- **Send `/api` here** and keep the path: in the kit's `nginx.conf`,
  `location /api/ { proxy_pass http://backend:8000; }` with no slash at the end.

## Checks

```bash
uv run ruff format . && uv run ruff check . && uv run mypy app tests && uv run pytest
```

The tests start the real server and a pretend model. To run them against Postgres too, set
`TEST_DATABASE_URL`. They drop and recreate the `chats` table there.

## Not included

Limits on use or cost per user, chat titles written by the model, file upload, asking before a tool
runs, and picking an answer up again after a page reload.
