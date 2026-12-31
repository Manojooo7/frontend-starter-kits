"""What the assistant can do besides writing. Add your own to TOOLS.

A tool is a Pydantic model for its input, which the model must fill in, and a
function that gets that input and the user. The result goes back to the model and
into the tool step on screen, so return only what this user may see.
"""

import asyncio
import inspect
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any
from zoneinfo import ZoneInfo

from pydantic import BaseModel, Field, StringConstraints

from .auth import User

Text = Annotated[str, StringConstraints(min_length=1)]


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    input: type[BaseModel]
    # A plain function runs in a thread, so it may block. An async one must not.
    run: Callable[[Any, User], Any]
    # The answer stops after this tool and the user goes next.
    ends_answer: bool = False

    def for_model(self) -> dict[str, Any]:
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": self.input.model_json_schema(),
            },
        }

    async def __call__(self, arguments: Any, user: User) -> Any:
        checked = self.input.model_validate(arguments)
        if inspect.iscoroutinefunction(self.run):
            return await self.run(checked, user)
        return await asyncio.to_thread(self.run, checked, user)


class CurrentTime(BaseModel):
    timezone: str = Field(default="UTC", description="An IANA name, e.g. Asia/Kolkata")


def current_time(arguments: CurrentTime, _user: User) -> str:
    return datetime.now(ZoneInfo(arguments.timezone)).strftime("%A %d %B %Y, %H:%M %Z")


class ChoiceGroup(BaseModel):
    label: Text = Field(description="The question, in a few words")
    options: list[Text] = Field(min_length=1)
    default: str | None = Field(default=None, description="The option picked at first")


class ShowChoices(BaseModel):
    groups: list[ChoiceGroup] = Field(min_length=1)
    submit: str | None = Field(default=None, description="Text on the button")


def show_choices(_arguments: ShowChoices, _user: User) -> str:
    return "Shown to the user. Their picks arrive as the next message."


TOOLS = [
    Tool(
        name="current_time",
        description="The date and time now.",
        input=CurrentTime,
        run=current_time,
    ),
    Tool(
        # The chat screen draws this one as a form of radio buttons.
        name="show_choices",
        description="Ask the user to pick from a few options, instead of listing them in text.",
        input=ShowChoices,
        run=show_choices,
        ends_answer=True,
    ),
]
