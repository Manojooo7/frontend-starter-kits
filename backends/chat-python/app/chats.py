"""The endpoints of the chat screen."""

import json
import logging
from collections.abc import AsyncIterator
from typing import Annotated, Any, Literal

import anyio
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sse_starlette import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from .answer import Answer
from .auth import CurrentUser
from .store import Store
from .tools import TOOLS

log = logging.getLogger(__name__)
router = APIRouter()

Id = Annotated[str, Field(min_length=1, max_length=100)]


class IncomingMessage(BaseModel):
    id: Id
    role: Literal["user", "assistant", "system"]
    parts: list[dict[str, Any]]


class ChatRequest(BaseModel):
    id: Id
    messages: list[IncomingMessage] = Field(min_length=1)


# Plain `def`: FastAPI runs these in a thread, so the database may block.


@router.get("/chats")
def list_chats(user: CurrentUser, request: Request) -> list[dict[str, str]]:
    store: Store = request.app.state.store
    return store.recent(user.id)


@router.get("/chats/{chat_id}")
def get_chat(chat_id: str, user: CurrentUser, request: Request) -> dict[str, Any]:
    store: Store = request.app.state.store
    chat = store.get(user.id, chat_id)
    if chat is None:
        raise HTTPException(404, "This chat no longer exists.")
    return chat


class Rated(BaseModel):
    rating: Literal["up", "down"]


# Only the Databricks kit's screen has thumbs up and down.
@router.put("/chats/{chat_id}/messages/{message_id}/rating", status_code=204)
def rate_answer(
    chat_id: str, message_id: str, body: Rated, user: CurrentUser, request: Request
) -> Response:
    store: Store = request.app.state.store
    if not store.rate(user.id, chat_id, message_id, body.rating):
        raise HTTPException(404, "This answer no longer exists.")
    return Response(status_code=204)


@router.delete("/chats/{chat_id}", status_code=204)
def delete_chat(chat_id: str, user: CurrentUser, request: Request) -> Response:
    store: Store = request.app.state.store
    store.delete(user.id, chat_id)
    return Response(status_code=204)


@router.post("/chat")
async def ask(body: ChatRequest, user: CurrentUser, request: Request) -> EventSourceResponse:
    state = request.app.state
    store: Store = state.store

    # Only the question is taken from the browser. The rest of the conversation comes
    # from our own copy, because a browser can send anything.
    last = body.messages[-1]
    texts = [part.get("text") for part in last.parts if part.get("type") == "text"]
    text = "\n\n".join(t for t in texts if isinstance(t, str)).strip()
    if last.role != "user" or not text:
        raise HTTPException(422, "There is no question to answer.")
    if len(text) > state.settings.max_question_chars:
        raise HTTPException(413, "This message is too long.")

    question = {"id": last.id, "role": "user", "parts": [{"type": "text", "text": text}]}
    history = await run_in_threadpool(store.add_question, user.id, body.id, question)
    answer = Answer(state.model_client, state.settings.model, TOOLS, user)

    async def save() -> None:
        if answer.message["parts"]:
            # Shielded: after Stop, everything else in this request is being cancelled.
            with anyio.CancelScope(shield=True):
                await run_in_threadpool(store.add_answer, user.id, body.id, last.id, answer.message)

    async def events() -> AsyncIterator[dict[str, str]]:
        failed = False
        try:
            async for event in answer.write(history):
                yield {"data": json.dumps(event)}
        except Exception:
            # Not saved, so Retry starts clean. The browser gets no details.
            failed = True
            log.exception("Answer failed")
            yield {"data": json.dumps({"type": "error", "errorText": "The answer failed."})}
        finally:
            # Also after Stop: what the user has read should still be there tomorrow.
            if not failed:
                await save()
        if not failed:
            yield {"data": json.dumps({"type": "finish"})}

    # The ping keeps proxies from closing a connection that is quiet for a while.
    return EventSourceResponse(events(), ping=15, headers={"X-Accel-Buffering": "no"})
