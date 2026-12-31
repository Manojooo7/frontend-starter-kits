"""Puts the app together. Start it with `uv run python -m app.main`."""

import asyncio
import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from openai import AsyncOpenAI
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import auth, chats
from .config import Settings
from .store import Store, make_engine

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": (
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
        "object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    ),
}


def make_model_client(settings: Settings) -> AsyncOpenAI:
    """Any service with an OpenAI-style chat API, or a Databricks model with the app's own login."""
    if settings.model_api_key:
        return AsyncOpenAI(base_url=settings.model_base_url, api_key=settings.model_api_key)

    from databricks.sdk import WorkspaceClient

    config = WorkspaceClient().config

    async def token() -> str:
        # The SDK renews it when needed, which can take a moment.
        headers = await asyncio.to_thread(config.authenticate)
        return headers["Authorization"].removeprefix("Bearer ")

    base_url = settings.model_base_url or f"{config.host}/serving-endpoints"
    return AsyncOpenAI(base_url=base_url, api_key=token)


def refuse_other_sites(request: Request) -> None:
    """The browser adds the user's cookie to a request from another site too."""
    site = request.headers.get("sec-fetch-site", "same-origin")
    if request.method not in {"GET", "HEAD"} and site != "same-origin":
        raise HTTPException(403, "Cross-site request refused.")


def create_app(settings: Settings) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        engine = make_engine(settings)
        app.state.store = await asyncio.to_thread(Store, engine)
        async with make_model_client(settings) as client:
            app.state.model_client = client
            yield
        engine.dispose()

    # No public API docs: they would describe the app to anyone who can open it.
    app = FastAPI(lifespan=lifespan, openapi_url=None)
    app.state.settings = settings
    for router in (auth.router, chats.router):
        app.include_router(router, prefix="/api", dependencies=[Depends(refuse_other_sites)])

    # The chat screen shows `message` to the user.
    @app.exception_handler(StarletteHTTPException)
    async def http_error(_request: Request, error: StarletteHTTPException) -> Response:
        return JSONResponse({"message": error.detail}, error.status_code)

    @app.exception_handler(RequestValidationError)
    async def bad_request(_request: Request, _error: RequestValidationError) -> Response:
        return JSONResponse({"message": "The request is not valid."}, 422)

    if (settings.static_dir / "index.html").is_file():
        _serve_screens(app, settings.static_dir.resolve())
    return app


def _serve_screens(app: FastAPI, folder: Path) -> None:
    """Serves the built chat-app kit, so one app is enough. Optional."""

    @app.get("/{path:path}")
    def screens(path: str) -> Response:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Not found.")
        file = (folder / path).resolve()
        if not file.is_relative_to(folder) or not file.is_file():
            # index.html in place of a missing script breaks the app in confusing ways.
            if path.startswith("assets/"):
                raise HTTPException(404, "Not found.")
            file = folder / "index.html"
        # Names in assets/ change with their content; index.html must never be stale.
        cache = "public, max-age=31536000, immutable" if path.startswith("assets/") else "no-cache"
        return FileResponse(file, headers={**SECURITY_HEADERS, "Cache-Control": cache})


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    settings = Settings()  # type: ignore[call-arg]  # read from the environment
    uvicorn.run(
        create_app(settings),
        host="0.0.0.0",  # noqa: S104  # a container is reached from outside
        port=settings.databricks_app_port or int(os.environ.get("PORT", "8000")),
        # Databricks and most hosts stop waiting soon after; answers in progress are saved.
        timeout_graceful_shutdown=10,
    )


if __name__ == "__main__":
    main()
