"""A stand-in for the model service: a real HTTP server with scripted answers."""

import json
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, ClassVar

Delta = dict[str, Any]


def text(value: str) -> list[Delta]:
    return [{"content": word} for word in value.split(" ")]


def tool(name: str, arguments: str) -> list[Delta]:
    """A call whose input arrives in two pieces, as real ones do."""
    half = len(arguments) // 2
    start = {"index": 0, "id": f"call-{name}", "function": {"name": name, "arguments": ""}}
    pieces = [
        {"index": 0, "function": {"arguments": a}} for a in (arguments[:half], arguments[half:])
    ]
    return [{"tool_calls": [piece]} for piece in (start, *pieces)]


class FakeModel:
    """Each request takes the next script. HANG keeps the connection open."""

    HANG: ClassVar[Delta] = {"hang": True}
    FAIL: ClassVar[Delta] = {"fail": True}

    def __init__(self) -> None:
        self.scripts: list[list[Delta]] = []
        self.requests: list[dict[str, Any]] = []
        self.stopped = threading.Event()
        self.url = ""


@contextmanager
def fake_model() -> Iterator[FakeModel]:
    fake = FakeModel()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args: Any) -> None:
            pass

        def do_POST(self) -> None:
            body = self.rfile.read(int(self.headers["content-length"]))
            fake.requests.append(json.loads(body))
            script = fake.scripts.pop(0)
            if script == [fake.FAIL]:
                self.send_error(400, "secret detail")
                return
            self.send_response(200)
            self.send_header("content-type", "text/event-stream")
            self.end_headers()
            for delta in script:
                if delta is fake.HANG:
                    self._wait_until_closed()
                    return
                chunk = {
                    "id": "x",
                    "object": "chat.completion.chunk",
                    "created": 0,
                    "model": "fake",
                    "choices": [{"index": 0, "delta": delta, "finish_reason": None}],
                }
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
            self.wfile.write(b"data: [DONE]\n\n")

        def _wait_until_closed(self) -> None:
            self.wfile.flush()
            for _ in range(100):
                time.sleep(0.05)
                try:
                    self.wfile.write(b": still here\n\n")
                except OSError:
                    fake.stopped.set()
                    return

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    fake.url = f"http://127.0.0.1:{server.server_port}"
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield fake
    server.shutdown()
