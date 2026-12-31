"""Who is asking. To use another login, replace `current_user`; nothing else knows about it."""

import logging
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from .config import Settings

log = logging.getLogger(__name__)
router = APIRouter()


class User(BaseModel):
    id: str
    name: str
    email: str
    # For tools that act as the user. Never sent to the browser or the logs.
    token: str | None = Field(default=None, exclude=True, repr=False)


def current_user(request: Request) -> User:
    """The user named by the proxy in front (Databricks, oauth2-proxy, ...).

    Anyone who can reach this server directly could write these headers, so they
    are read only when TRUST_PROXY_HEADERS says that is impossible.
    """
    settings: Settings = request.app.state.settings
    if settings.dev_user_email:
        email = settings.dev_user_email
        return User(id=email, name=email, email=email)

    headers = request.headers
    mail = headers.get("x-forwarded-email") if settings.trust_proxy_headers else None
    if not mail:
        raise HTTPException(401, "Not signed in.")
    return User(
        id=headers.get("x-forwarded-user") or mail,
        name=headers.get("x-forwarded-preferred-username") or mail,
        email=mail,
        token=headers.get("x-forwarded-access-token"),
    )


CurrentUser = Annotated[User, Depends(current_user)]


async def _roles(user: User, settings: Settings) -> list[str]:
    if not settings.groups_by_role or settings.dev_user_email:
        return ["member"]
    # Fail instead of guessing: a wrong role is worse than a retry button.
    if not user.token or not settings.databricks_host:
        log.error("ROLE_GROUPS is set but no user token arrived. Is user authorization on?")
        raise HTTPException(502, "Could not read your roles.")
    host = settings.databricks_host.removeprefix("https://").rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            answer = await client.get(
                f"https://{host}/api/2.0/preview/scim/v2/Me",
                headers={"Authorization": f"Bearer {user.token}"},
            )
            answer.raise_for_status()
    except httpx.HTTPError as error:
        log.error("Group lookup failed: %s", error)
        raise HTTPException(502, "Could not read your roles.") from error
    groups = {group.get("display") for group in answer.json().get("groups", [])}
    # A user in two groups for the same role has it once.
    return list(dict.fromkeys(r for r, group in settings.groups_by_role if group in groups))


@router.get("/auth/me")  # asked by the chat-app kit
@router.get("/_app/me")  # asked by the chat-app-databricks kit
async def me(user: CurrentUser, request: Request) -> dict[str, object]:
    return {**user.model_dump(), "roles": await _roles(user, request.app.state.settings)}
