"""Writes one answer: asks the model, runs the tools it calls, and asks again.

Yields the events the chat screen reads. The format is in the kit's docs/CHAT.md.
"""

import json
import logging
from collections.abc import AsyncIterator, Sequence
from pathlib import Path
from typing import Any
from uuid import uuid4

from openai import AsyncOpenAI

from .auth import User
from .store import Message
from .tools import Tool

log = logging.getLogger(__name__)

PROMPT = (Path(__file__).parent / "prompt.md").read_text(encoding="utf-8")

# A model that keeps calling tools would otherwise never stop, or stop costing money.
MAX_STEPS = 10
# Older messages are left out, so a long chat still fits the model.
MAX_MESSAGES = 40

Event = dict[str, Any]


def to_model(messages: Sequence[Message]) -> list[dict[str, Any]]:
    """Our saved messages, in the form the model API takes."""
    recent = list(messages[-MAX_MESSAGES:])
    while recent and recent[0]["role"] != "user":
        recent.pop(0)

    result: list[dict[str, Any]] = [{"role": "system", "content": PROMPT}]
    for message in recent:
        for part in message["parts"]:
            if part["type"] == "text":
                result.append({"role": message["role"], "content": part["text"]})
            else:
                call = {"name": part["toolName"], "arguments": json.dumps(part["input"])}
                output = part.get("output", part.get("errorText"))
                result += _tool_messages(part["toolCallId"], call, output)
    return result


def _tool_messages(call_id: str, call: dict[str, str], output: Any) -> list[dict[str, Any]]:
    return [
        {
            "role": "assistant",
            "content": None,
            "tool_calls": [{"id": call_id, "type": "function", "function": call}],
        },
        {"role": "tool", "tool_call_id": call_id, "content": _as_text(output)},
    ]


def _as_text(value: Any) -> str:
    return value if isinstance(value, str) else json.dumps(value, default=str)


def _text_of(content: Any) -> str:
    """Usually a string. Some reasoning models send a list with their thoughts in between."""
    if isinstance(content, list):
        return "".join(item.get("text", "") for item in content if item.get("type") == "text")
    return content or ""


class Answer:
    """`message` is what to save. It is always valid, however early the answer stops."""

    def __init__(self, client: AsyncOpenAI, model: str, tools: Sequence[Tool], user: User) -> None:
        self._client = client
        self._model = model
        self._tools = {tool.name: tool for tool in tools}
        self._user = user
        self.message: Message = {"id": str(uuid4()), "role": "assistant", "parts": []}

    async def write(self, history: Sequence[Message]) -> AsyncIterator[Event]:
        yield {"type": "start", "messageId": self.message["id"]}
        for _ in range(MAX_STEPS):
            calls: dict[int, dict[str, str]] = {}
            async for event in self._ask([*history, self.message], calls):
                yield event
            if not calls:
                return
            ends_answer = False
            for call in calls.values():
                async for event in self._run(call):
                    yield event
                tool = self._tools.get(call["name"])
                ends_answer = ends_answer or (tool is not None and tool.ends_answer)
            if ends_answer:
                return
        raise RuntimeError(f"The model was still calling tools after {MAX_STEPS} steps.")

    async def _ask(
        self, messages: Sequence[Message], calls: dict[int, dict[str, str]]
    ) -> AsyncIterator[Event]:
        """One request to the model. Streams its text and collects its tool calls."""
        request: dict[str, Any] = {"model": self._model, "messages": to_model(messages)}
        if self._tools:
            request["tools"] = [tool.for_model() for tool in self._tools.values()]

        text: dict[str, str] | None = None
        text_id = str(uuid4())
        # Leaving this block closes the connection, which is what stops the model.
        async with await self._client.chat.completions.create(**request, stream=True) as stream:
            async for chunk in stream:
                if not chunk.choices:
                    continue
                delta = chunk.choices[0].delta
                if written := _text_of(delta.content):
                    if text is None:
                        text = {"type": "text", "text": ""}
                        self.message["parts"].append(text)
                        yield {"type": "text-start", "id": text_id}
                    text["text"] += written
                    yield {"type": "text-delta", "id": text_id, "delta": written}
                # A call arrives in pieces: first its id and name, then its input bit by bit.
                for piece in delta.tool_calls or []:
                    call = calls.setdefault(piece.index, {"id": "", "name": "", "arguments": ""})
                    call["id"] = call["id"] or piece.id or ""
                    if piece.function:
                        call["name"] += piece.function.name or ""
                        call["arguments"] += piece.function.arguments or ""
        if text is not None:
            yield {"type": "text-end", "id": text_id}

    async def _run(self, call: dict[str, str]) -> AsyncIterator[Event]:
        call_id, name = call["id"] or str(uuid4()), call["name"]
        base = {"toolCallId": call_id, "dynamic": True}
        try:
            arguments = json.loads(call["arguments"] or "{}")
        except ValueError:
            arguments = None
        yield {
            "type": "tool-input-available",
            "toolName": name,
            "input": arguments or {},
            **base,
        }

        part = {
            "type": "dynamic-tool",
            "toolCallId": call_id,
            "toolName": name,
            "input": arguments or {},
        }
        try:
            if arguments is None:
                raise ValueError("The input is not JSON.")
            output = await self._tools[name](arguments, self._user)
        except Exception:
            # The model can often work around it. The reason may hold internal details.
            log.exception("Tool %s failed", name)
            error = "The tool failed."
            self.message["parts"].append({**part, "state": "output-error", "errorText": error})
            yield {"type": "tool-output-error", "errorText": error, **base}
        else:
            # Through JSON once, so what is saved is what the browser got.
            output = json.loads(json.dumps(output, default=str))
            self.message["parts"].append({**part, "state": "output-available", "output": output})
            yield {"type": "tool-output-available", "output": output, **base}
