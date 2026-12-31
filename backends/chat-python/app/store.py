"""Saved chats: one row per chat, in SQLite or Postgres.

Every method takes the user's id and every query uses it, so nobody can reach
someone else's chat, not even by guessing its id.
"""

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import JSON, Column, MetaData, String, Table, create_engine, event
from sqlalchemy import delete as sql_delete
from sqlalchemy.engine import Connection, Engine

from .config import Settings

Message = dict[str, Any]

TITLE_CHARS = 60
LIST_LIMIT = 100

metadata = MetaData()
chats = Table(
    "chats",
    metadata,
    # The browser makes up chat ids, so an id alone doesn't say whose chat it is.
    Column("user_id", String, primary_key=True),
    Column("id", String, primary_key=True),
    Column("title", String, nullable=False),
    Column("updated_at", String, nullable=False, index=True),  # ISO, UTC: sorts as text
    Column("messages", JSON, nullable=False),
)


def _now() -> str:
    return datetime.now(UTC).isoformat()


def make_engine(settings: Settings) -> Engine:
    if not settings.lakebase_endpoint:
        return create_engine(settings.database_url, pool_pre_ping=True)

    from databricks.sdk import WorkspaceClient

    workspace = WorkspaceClient()
    endpoint = settings.lakebase_endpoint
    # Host, user and database come from the PG* variables Databricks sets.
    engine = create_engine("postgresql+psycopg://", pool_pre_ping=True)

    @event.listens_for(engine, "do_connect")
    def _fresh_password(_dialect: Any, _record: Any, _args: Any, params: dict[str, Any]) -> None:
        # Lakebase passwords last an hour, so each new connection gets its own.
        params["password"] = workspace.postgres.generate_database_credential(endpoint).token

    return engine


class Store:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine
        # Enough until the table changes. Then add a migration tool such as Alembic.
        metadata.create_all(engine)

    def recent(self, user_id: str) -> list[dict[str, str]]:
        query = (
            chats.select()
            .with_only_columns(chats.c.id, chats.c.title, chats.c.updated_at)
            .where(chats.c.user_id == user_id)
            .order_by(chats.c.updated_at.desc())
            .limit(LIST_LIMIT)
        )
        with self._engine.connect() as db:
            rows = db.execute(query).all()
        return [{"id": r.id, "title": r.title, "updatedAt": r.updated_at} for r in rows]

    def get(self, user_id: str, chat_id: str) -> dict[str, Any] | None:
        with self._engine.connect() as db:
            row = db.execute(chats.select().where(*_is(user_id, chat_id))).one_or_none()
        if row is None:
            return None
        return {
            "id": row.id,
            "title": row.title,
            "updatedAt": row.updated_at,
            "messages": row.messages,
        }

    def delete(self, user_id: str, chat_id: str) -> None:
        with self._engine.begin() as db:
            db.execute(sql_delete(chats).where(*_is(user_id, chat_id)))

    def add_question(self, user_id: str, chat_id: str, question: Message) -> list[Message]:
        """Saves the question, creating the chat if it is new. Returns the whole conversation."""
        with self._engine.begin() as db:
            saved = _locked_messages(db, user_id, chat_id)
            if saved is None:
                messages = [question]
                title = " ".join(question["parts"][0]["text"].split())[:TITLE_CHARS]
                db.execute(
                    chats.insert().values(
                        user_id=user_id,
                        id=chat_id,
                        title=title,
                        updated_at=_now(),
                        messages=messages,
                    )
                )
                return messages
            # Retry and Edit send a question we have: drop it and whatever came after.
            ids = [message["id"] for message in saved]
            kept = saved[: ids.index(question["id"])] if question["id"] in ids else saved
            messages = [*kept, question]
            _save(db, user_id, chat_id, messages)
            return messages

    def add_answer(self, user_id: str, chat_id: str, question_id: str, answer: Message) -> None:
        """Saves the answer, unless the chat was deleted or has moved on in the meantime."""
        with self._engine.begin() as db:
            saved = _locked_messages(db, user_id, chat_id)
            if saved and saved[-1]["id"] == question_id:
                _save(db, user_id, chat_id, [*saved, answer])

    def rate(self, user_id: str, chat_id: str, message_id: str, rating: str) -> bool:
        """Keeps what the user thought of an answer. False if there is no such answer."""
        with self._engine.begin() as db:
            messages = _locked_messages(db, user_id, chat_id) or []
            rated = [m for m in messages if m["id"] == message_id and m["role"] == "assistant"]
            for message in rated:
                message["metadata"] = {"rating": rating}
            if rated:
                # Not _save: a rating doesn't move the chat to the top.
                db.execute(chats.update().where(*_is(user_id, chat_id)).values(messages=messages))
            return bool(rated)


def _is(user_id: str, chat_id: str) -> tuple[Any, Any]:
    return chats.c.user_id == user_id, chats.c.id == chat_id


def _locked_messages(db: Connection, user_id: str, chat_id: str) -> list[Message] | None:
    query = chats.select().where(*_is(user_id, chat_id)).with_for_update()
    row = db.execute(query).one_or_none()
    return None if row is None else row.messages


def _save(db: Connection, user_id: str, chat_id: str, messages: list[Message]) -> None:
    db.execute(
        chats.update().where(*_is(user_id, chat_id)).values(messages=messages, updated_at=_now())
    )
