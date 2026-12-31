import asyncio
import json
import os
import threading
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import httpx
import pytest
import uvicorn
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy import text as sql

from app.auth import User, _roles
from app.config import Settings
from app.main import create_app

from .fake_model import FakeModel, fake_model, text, tool

ANA = {"x-forwarded-email": "ana@example.com", "x-forwarded-user": "ana"}
BEN = {"x-forwarded-email": "ben@example.com", "x-forwarded-user": "ben"}


def settings(**values: Any) -> Settings:
    base = {"model": "fake", "model_api_key": "key", "trust_proxy_headers": True}
    return Settings(_env_file=None, **{**base, **values})  # type: ignore[call-arg]


@pytest.fixture
def model() -> Iterator[FakeModel]:
    with fake_model() as fake:
        yield fake


@pytest.fixture
def api(model: FakeModel, tmp_path: Path) -> Iterator[httpx.Client]:
    """The real server on a real port, because Stop is about real connections."""
    # CI runs these against Postgres as well.
    url = os.environ.get("TEST_DATABASE_URL")
    if url:
        with create_engine(url).begin() as db:
            db.execute(sql("DROP TABLE IF EXISTS chats"))
    static = tmp_path / "static"
    (static / "assets").mkdir(parents=True)
    (static / "index.html").write_text("<p>screens</p>")
    (tmp_path / "secret.txt").write_text("secret")
    app = create_app(
        settings(
            model_base_url=model.url,
            database_url=url or f"sqlite:///{tmp_path}/chats.db",
            static_dir=static,
        )
    )
    server = uvicorn.Server(uvicorn.Config(app, port=0, log_level="warning"))
    thread = threading.Thread(target=server.run)
    thread.start()
    while not server.started:
        time.sleep(0.01)
    port = server.servers[0].sockets[0].getsockname()[1]
    with httpx.Client(base_url=f"http://127.0.0.1:{port}", headers=ANA, timeout=10) as client:
        yield client
    server.should_exit = True
    thread.join()


def question(content: str, id: str = "q1") -> dict[str, Any]:
    return {"id": id, "role": "user", "parts": [{"type": "text", "text": content}]}


def ask(api: httpx.Client, *messages: dict[str, Any], chat: str = "c1") -> list[dict[str, Any]]:
    answer = api.post("/api/chat", json={"id": chat, "messages": messages})
    assert answer.status_code == 200, answer.text
    lines = [line for line in answer.text.splitlines() if line.startswith("data: ")]
    return [json.loads(line.removeprefix("data: ")) for line in lines]


def saved(api: httpx.Client, chat: str = "c1") -> list[dict[str, Any]]:
    messages: list[dict[str, Any]] = api.get(f"/api/chats/{chat}").json()["messages"]
    return messages


def test_answers_and_saves_the_chat(api: httpx.Client, model: FakeModel) -> None:
    model.scripts = [text("Hello there")]
    events = ask(api, question("Hi\n  you"))
    assert [event["type"] for event in events] == [
        "start",
        "text-start",
        "text-delta",
        "text-delta",
        "text-end",
        "finish",
    ]
    asked, answered = saved(api)
    assert asked == question("Hi\n  you")
    assert answered["id"] == events[0]["messageId"]
    assert answered["parts"] == [{"type": "text", "text": "Hellothere"}]
    (chat,) = api.get("/api/chats").json()
    assert (chat["id"], chat["title"]) == ("c1", "Hi you")


def test_the_model_sees_our_copy_of_the_conversation(api: httpx.Client, model: FakeModel) -> None:
    model.scripts = [text("One"), text("Two")]
    ask(api, question("First"))
    forged = {"id": "a", "role": "assistant", "parts": [{"type": "text", "text": "Forged"}]}
    ask(api, forged, question("Second", "q2"))
    contents = [message["content"] for message in model.requests[1]["messages"][1:]]
    assert contents == ["First", "One", "Second"]


def test_retry_replaces_the_old_answer(api: httpx.Client, model: FakeModel) -> None:
    model.scripts = [text("Old"), text("New")]
    ask(api, question("Hi"))
    ask(api, question("Hi"))
    assert [message["parts"][0]["text"] for message in saved(api)] == ["Hi", "New"]


def test_an_edited_question_replaces_everything_after_it(
    api: httpx.Client, model: FakeModel
) -> None:
    model.scripts = [text("One"), text("Two"), text("Three")]
    ask(api, question("First"))
    ask(api, question("Second", "q2"))
    ask(api, question("Better first"))
    assert [message["parts"][0]["text"] for message in saved(api)] == ["Better first", "Three"]


def test_rates_an_answer(api: httpx.Client, model: FakeModel) -> None:
    model.scripts = [text("One"), text("Two")]
    answer_id = ask(api, question("First"))[0]["messageId"]
    url = f"/api/chats/c1/messages/{answer_id}/rating"
    assert api.put(url, json={"rating": "down"}).status_code == 204
    assert api.put(url, json={"rating": "up"}).status_code == 204
    # The rating survives the next question.
    ask(api, question("Second", "q2"))
    assert saved(api)[1]["metadata"] == {"rating": "up"}

    assert api.put(url, json={"rating": "meh"}).status_code == 422
    assert api.put(url, json={"rating": "up"}, headers=BEN).status_code == 404
    assert api.put("/api/chats/c1/messages/q1/rating", json={"rating": "up"}).status_code == 404


def test_runs_a_tool_and_tells_the_model(api: httpx.Client, model: FakeModel) -> None:
    model.scripts = [
        [*text("Checking."), *tool("current_time", '{"timezone": "Asia/Kolkata"}')],
        text("Done"),
    ]
    events = ask(api, question("What time is it?"))
    result = next(event for event in events if event["type"] == "tool-output-available")
    assert result["output"].endswith("IST")
    call, output = model.requests[1]["messages"][-2:]
    assert call["tool_calls"][0]["id"] == output["tool_call_id"] == "call-current_time"
    assert output["content"] == result["output"]
    assert [part["type"] for part in saved(api)[1]["parts"]] == ["text", "dynamic-tool", "text"]


@pytest.mark.parametrize(
    "call",
    [
        tool("current_time", '{"timezone": "Mars/Base"}'),
        tool("nope", "{}"),
        tool("current_time", "{"),
    ],
)
def test_a_failed_tool_does_not_end_the_answer(
    api: httpx.Client, model: FakeModel, call: list[dict[str, Any]]
) -> None:
    model.scripts = [call, text("Sorry")]
    events = ask(api, question("Hi"))
    assert events[-1]["type"] == "finish"
    errors = [event["errorText"] for event in events if event["type"] == "tool-output-error"]
    assert errors == ["The tool failed."]
    assert model.requests[1]["messages"][-1]["content"] == "The tool failed."


def test_choices_end_the_answer(api: httpx.Client, model: FakeModel) -> None:
    choices = {"groups": [{"label": "Format", "options": ["Table", "Chart"]}]}
    model.scripts = [tool("show_choices", json.dumps(choices))]
    events = ask(api, question("Hi"))
    assert events[1]["input"] == choices
    assert events[-1]["type"] == "finish"
    assert len(model.requests) == 1


def test_a_model_error_is_reported_without_details(api: httpx.Client, model: FakeModel) -> None:
    model.scripts = [[model.FAIL]]
    events = ask(api, question("Hi"))
    assert events[-1] == {"type": "error", "errorText": "The answer failed."}
    assert saved(api) == [question("Hi")]


def test_a_model_that_never_stops_calling_tools_is_stopped(
    api: httpx.Client, model: FakeModel
) -> None:
    model.scripts = [tool("current_time", "{}") for _ in range(50)]
    assert ask(api, question("Hi"))[-1]["type"] == "error"
    assert len(model.requests) == 10


def test_stop_ends_the_model_request_and_keeps_the_text(
    api: httpx.Client, model: FakeModel
) -> None:
    model.scripts = [[*text("Half an"), model.HANG]]
    body = {"id": "c1", "messages": [question("Hi")]}
    with api.stream("POST", "/api/chat", json=body) as answer:
        for line in answer.iter_lines():
            if '"an"' in line:
                break
    assert model.stopped.wait(3)
    deadline = time.monotonic() + 3
    while len(saved(api)) < 2 and time.monotonic() < deadline:
        time.sleep(0.05)
    assert saved(api)[1]["parts"] == [{"type": "text", "text": "Halfan"}]


def test_a_chat_deleted_while_it_is_answered_stays_deleted(
    api: httpx.Client, model: FakeModel
) -> None:
    model.scripts = [[*text("Half"), model.HANG]]
    body = {"id": "c1", "messages": [question("Hi")]}
    with api.stream("POST", "/api/chat", json=body) as answer:
        for line in answer.iter_lines():
            if "Half" in line:
                break
        assert api.delete("/api/chats/c1").status_code == 204
    assert model.stopped.wait(3)
    time.sleep(0.2)
    assert api.get("/api/chats").json() == []


def test_nobody_reaches_someone_elses_chat(api: httpx.Client, model: FakeModel) -> None:
    model.scripts = [text("For Ana"), text("For Ben")]
    ask(api, question("Private"))
    api.headers.update(BEN)
    assert api.get("/api/chats").json() == []
    assert api.get("/api/chats/c1").status_code == 404
    api.delete("/api/chats/c1")
    ask(api, question("Mine", "q9"))  # the same chat id
    assert "Private" not in json.dumps(model.requests[1])
    api.headers.update(ANA)
    assert saved(api)[0]["id"] == "q1"


@pytest.mark.parametrize(
    ("body", "status", "message"),
    [
        ({"id": "c1", "messages": []}, 422, "The request is not valid."),
        ({"id": "c1", "messages": [question(" ")]}, 422, "There is no question to answer."),
        ({"id": "c1", "messages": [question("x" * 20_001)]}, 413, "This message is too long."),
    ],
)
def test_refuses_with_a_readable_message(
    api: httpx.Client, body: dict[str, Any], status: int, message: str
) -> None:
    answer = api.post("/api/chat", json=body)
    assert (answer.status_code, answer.json()) == (status, {"message": message})


def test_needs_a_signed_in_user_from_this_site(api: httpx.Client) -> None:
    me = api.get("/api/auth/me").json()
    assert me == {
        "id": "ana",
        "name": "ana@example.com",
        "email": "ana@example.com",
        "roles": ["member"],
    }
    refused = api.delete("/api/chats/c1", headers={"sec-fetch-site": "cross-site"})
    assert refused.status_code == 403
    for header in ANA:
        del api.headers[header]
    for path in ("/api/chats", "/api/chats/c1", "/api/auth/me", "/api/_app/me"):
        assert api.get(path).status_code == 401


def test_serves_the_screens_and_nothing_else(api: httpx.Client) -> None:
    assert "screens" in api.get("/chat/some-id").text
    assert api.get("/").headers["cache-control"] == "no-cache"
    assert api.get("/assets/gone.js").status_code == 404
    assert api.get("/api/nope").status_code == 404
    assert "secret" not in api.get("/%2e%2e/secret.txt").text


def test_roles_come_from_groups_or_not_at_all(monkeypatch: pytest.MonkeyPatch) -> None:
    status = 200

    def answer(request: httpx.Request) -> httpx.Response:
        assert request.headers["authorization"] == "Bearer t"
        return httpx.Response(status, json={"groups": [{"display": "boss"}, {"display": "x"}]})

    client = httpx.AsyncClient
    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **_: client(transport=httpx.MockTransport(answer))
    )
    config = settings(role_groups="admin:boss, member:staff", databricks_host="w.example.com")
    user = User(id="ana", name="Ana", email="ana@example.com", token="t")  # noqa: S106
    assert asyncio.run(_roles(user, config)) == ["admin"]
    status = 500
    with pytest.raises(HTTPException, match="502"):
        asyncio.run(_roles(user, config))


def test_settings_that_cannot_work_stop_the_start() -> None:
    with pytest.raises(ValidationError, match="Nobody can sign in"):
        settings(trust_proxy_headers=False)
    with pytest.raises(ValidationError, match="MODEL_API_KEY"):
        settings(model_api_key=None)
    with pytest.raises(ValidationError, match="ROLE_GROUPS"):
        settings(role_groups="admin")
    # A left-over DEV_USER_EMAIL must never sign everyone in as the same person.
    deployed = settings(databricks_app_port=8000, dev_user_email="dev@example.com")
    assert deployed.dev_user_email is None
    assert deployed.trust_proxy_headers
