"""KrishiNexus OS public demo server: the built frontend and the API on one origin, in one process.

It serves what frontend/nginx.conf serves in the compose stack, for a host that runs one container on one port
(Cloud Run and Render send requests to $PORT):
- the API prefixes and /ws go to the FastAPI app in main.py;
- /api/* goes to it with the prefix stripped, so the API docs are at /api/docs;
- every other path is the built SPA, with index.html for the client routes (/, /os/*, /docs).
Per visitor, eight things are rate-limited: writes that change what every visitor sees (escrows, lots, truck pools, n8n
jobs, injected anomalies), drivers' truck locations (their own bucket, so a phone reporting often never blocks the room's
bids), sign-ups (kept for good, so a slower bucket), logins and account changes, MCP calls (a roomy bucket: the pages
poll telemetry every few seconds), the online Bangla voice (its own, stricter one), the CPU-heavy AI calls (a free
instance has a fraction of a CPU) and trace-socket opens. A
visitor is the address the host's edge saw (see visitor()); the API reads it from the scope's "knx.visitor".
Long-lived connections (the trace WebSocket, the live market stream) are capped per visitor and per node, and the
WebSocket takes only a few small messages from this site's own pages and never makes the server wait on a slow
reader (see socket()). Request bodies are capped
(8 MB for a crop photo, 512 KB otherwise). Every response carries the usual security headers, the site's pages a
content security policy that allows only this origin, and admin accounts need KNX_ADMIN_PASSWORD (a per-boot random
value unless the host sets one, so never quick login).
Responses are gzipped, which keeps a free host's bandwidth allowance (Render: 5 GB a month) far from its limit.

Run from the folder that holds main.py:  uvicorn serve:app --port 8080
(The image also sets FORWARDED_ALLOW_IPS=* so uvicorn trusts the host's proxy headers.)
"""

from __future__ import annotations

import asyncio
import contextlib
import ipaddress
import mimetypes
import os
import re
import secrets
import time
from collections import Counter, deque
from collections.abc import Mapping
from pathlib import Path
from urllib.parse import urlsplit

# A public host: config.py then refuses the public development signing key.
os.environ.setdefault("KNX_ENV", "production")
# Page and API share one origin, so no other site needs CORS; a host variable can still list origins.
os.environ.setdefault("KNX_CORS_ORIGINS", "")
# The default signing key is public on GitHub: sign receipts and certificates with a per-boot secret unless one is set.
os.environ.setdefault("KNX_RECEIPT_SIGNING_KEY", secrets.token_hex(32))
# Admin accounts open only with this password here (auth.py); unset, nobody can log in as admin until the host sets it.
os.environ.setdefault("KNX_ADMIN_PASSWORD", secrets.token_urlsafe(24))

# Imported after the defaults above, because config reads the environment on import.
from starlette.applications import Starlette  # noqa: E402
from starlette.exceptions import HTTPException  # noqa: E402
from starlette.middleware.gzip import GZipMiddleware  # noqa: E402
from starlette.responses import JSONResponse, Response  # noqa: E402
from starlette.routing import Mount  # noqa: E402
from starlette.staticfiles import StaticFiles  # noqa: E402
from starlette.types import ASGIApp, Message, Receive, Scope, Send  # noqa: E402

from config import settings  # noqa: E402
from main import app as api  # noqa: E402

STATIC_DIR = Path(os.getenv("KNX_STATIC_DIR", Path(__file__).with_name("static")))
# The API location of frontend/nginx.conf plus /ws; keep the two lists in step.
API_PATH = re.compile(r"/(mcp|rag|edge|agents|automation|guardrails|optimization|prompts|evals|market|health|auth|feedback|openapi\.json|ws)(/|$)")
# (name, "METHOD /path" pattern, requests per window per visitor, window in seconds); the first match counts. A judging
# room behind one address shares each bucket.
LIMITS = [
    ("locations", re.compile(r"POST /market/deliveries/[^/]+/location$"), 60, 60),
    # Accounts are kept and capped node-wide (auth.MAX_SELF_REGISTERED): one address must not use the cap up in minutes.
    ("signups", re.compile(r"POST /auth/register$"), 10, 600),
    ("writes", re.compile(r"POST /market/|POST /automation/|POST /mcp/simulate-anomaly|DELETE /mcp/anomalies|POST /feedback"), 30, 60),
    ("accounts", re.compile(r"(POST|PATCH|DELETE) /auth/"), 20, 60),
    # The pages poll telemetry through POST /mcp/call: one workspace makes 10 a minute (App.tsx, 6 s), up to 52 with the
    # Himagar console open (every chamber, 7 at most, every 10 s). 400 fits a room of seven such pages behind one address.
    ("mcp", re.compile(r"POST /mcp(/call|/servers/[^/]+)?$"), 400, 60),
    # One call per spoken answer, and it relays text to a third-party voice service: well under the generic AI bucket.
    ("tts", re.compile(r"POST /edge/tts$"), 10, 60),
    ("ai", re.compile(r"POST /(edge|agents|rag|evals|optimization|guardrails)/"), 20, 60),
    ("sockets", re.compile(r"WS /ws/"), 30, 60),  # each open replays up to 200 trace events
]
WRITES_PER_MINUTE = next(count for name, _, count, _ in LIMITS if name == "writes")
MAX_TRACKED = 10_000  # rate buckets kept; past it the least recently used go first
# Open trace sockets and market streams: a room of judges fits under one address; one address can't hold the node's.
STREAMS_PER_VISITOR, STREAMS_TOTAL = 50, 400
WS_MESSAGE_LIMIT = 4 * 1024  # bytes; the trace socket only ever receives "ping"
WS_MESSAGES_PER_10S = 5  # the web app pings every 25 s
WS_OUTBOX = 32  # frames waiting for one trace socket's client; one that falls this far behind is closed
WS_SEND_TIMEOUT_S = 10.0
BODY_LIMIT = 512 * 1024
PHOTO_BODY_LIMIT = 8 * 1024 * 1024  # POST /edge/grade-crop carries a base64 photo
SECURITY_HEADERS = [
    (b"strict-transport-security", b"max-age=31536000"),
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
    (b"permissions-policy", b"camera=(self), microphone=(self), geolocation=(self)"),
]
# The built app loads everything from this origin (fonts included); inline styles stay for the prerendered pages and
# React. A new outside origin (a CDN, map tiles, analytics) must be added here or the browser blocks it.
SITE_CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
            "media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; "
            "form-action 'self'; frame-ancestors 'none'")
SITE_HEADERS = [*SECURITY_HEADERS, (b"content-security-policy", SITE_CSP.encode())]
API_HEADERS = [*SECURITY_HEADERS, (b"content-security-policy", b"frame-ancestors 'none'")]  # /api/docs loads a CDN


def trusted_ip_header(env: Mapping[str, str] = os.environ) -> bytes:
    """The request header that carries the visitor's address as the host's edge saw it, one a client cannot set.
    Render puts Cloudflare in front of every service, which overwrites CF-Connecting-IP; there X-Forwarded-For ends with
    the Cloudflare server that took the request, which changes from request to request and is shared by strangers, so it
    can't name a visitor. KNX_CLIENT_IP_HEADER names another header, or, set empty, none (X-Forwarded-For decides)."""
    return env.get("KNX_CLIENT_IP_HEADER", "cf-connecting-ip" if env.get("RENDER") else "").strip().lower().encode()


CLIENT_IP_HEADER = trusted_ip_header()

# shortcut: counters live in this process, which is right while the demo runs one instance (its state is in memory too).
_recent: dict[tuple[str, str], deque[float]] = {}
_streams: Counter[str] = Counter()


class _Spa(StaticFiles):
    async def get_response(self, path: str, scope: Scope) -> Response:
        asset = scope["path"].startswith("/assets/")
        download = scope["path"].startswith("/download/")
        try:
            response = await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404 or asset or download:  # a missing file is a 404, never the shell saved as a file
                raise
            response = await super().get_response("index.html", scope)  # a client route
        # Hashed assets never change; the shell is re-checked, so a redeploy can't leave it pointing at deleted assets.
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable" if asset else "no-cache"
        if download and response.status_code in (200, 206):
            response.headers["Content-Disposition"] = f'attachment; filename="{Path(scope["path"]).name}"'
        return response


# The Android app is served from /download/, so the download works whatever happens to the GitHub repository. Android
# installs only a file typed as a package, and nosniff is on, so the type is registered here, not guessed.
mimetypes.add_type("application/vnd.android.package-archive", ".apk")
_site = Starlette(routes=[Mount("/", _Spa(directory=STATIC_DIR, html=True))])


def visitor(scope: Scope) -> str:
    """The address in the host's trusted header (see trusted_ip_header) or, without one, the rightmost public address
    in X-Forwarded-For, which the host's edge proxy saw. Internal hops after it (private or link-local, as a host's own
    proxies add) are skipped; anything unparseable counts as public. The entries before it are the client's to forge,
    so they are never read. An IPv6 visitor counts per /64, the block one phone or home gets, so picking new addresses
    inside it doesn't reset the limits."""
    headers = dict(scope["headers"])
    forwarded = (headers.get(CLIENT_IP_HEADER) or headers.get(b"x-forwarded-for", b"")).decode("latin-1")
    addresses = [address.strip() for address in forwarded.split(",") if address.strip()]
    for address in reversed(addresses):
        try:
            ip = ipaddress.ip_address(address)
        except ValueError:
            return address
        if ip.is_global:
            return str(ipaddress.ip_network(f"{ip}/64", strict=False)) if ip.version == 6 else address
    if addresses:
        return addresses[-1]
    return scope["client"][0] if scope.get("client") else ""


def over_limit(scope: Scope, now: float) -> int:
    """Seconds until this visitor may send this request again; 0 when it may go now (and is counted)."""
    request = f"{scope.get('method', 'WS')} {scope['path']}"
    for name, pattern, count, window in LIMITS:
        if pattern.match(request):
            key = (name, scope.get("knx.visitor") or visitor(scope))
            recent = _recent[key] = _recent.pop(key, None) or deque()  # moved to the end: the dict is in LRU order
            while len(_recent) > MAX_TRACKED:  # visitors who came and went, or a stream of fresh addresses
                del _recent[next(iter(_recent))]
            while recent and recent[0] <= now - window:
                recent.popleft()
            if len(recent) >= count:
                return int(recent[0] + window - now) + 1
            recent.append(now)
            return 0
    return 0


async def live(scope: Scope, receive: Receive, send: Send) -> None:
    """A long-lived connection (the trace WebSocket, the market stream), while its visitor and the node have room."""
    who = scope.get("knx.visitor") or visitor(scope)
    if _streams[who] >= STREAMS_PER_VISITOR or _streams.total() >= STREAMS_TOTAL:
        if scope["type"] == "websocket":
            return await send({"type": "websocket.close", "code": 1013})  # try again later
        full = JSONResponse({"detail": "The live feed is full; poll GET /market/events instead."}, status_code=503,
                            headers={"Retry-After": "30"})
        return await full(scope, receive, send)
    _streams[who] += 1
    try:
        await api(scope, receive, send)
    finally:
        _streams[who] -= 1
        if not _streams[who]:
            del _streams[who]


async def route(scope: Scope, receive: Receive, send: Send) -> None:
    if scope["type"] in ("http", "websocket"):
        if scope["path"].startswith("/api/"):
            scope = {**scope, "path": scope["path"][4:]}
        elif not API_PATH.match(scope["path"]):
            if scope["type"] == "http":
                return await _site(scope, receive, send)
        scope = {**scope, "knx.visitor": visitor(scope)}  # auth.visitor_address and the escrow book read it
        if wait := over_limit(scope, time.monotonic()):
            if scope["type"] == "websocket":
                return await send({"type": "websocket.close", "code": 1013})  # try again later
            limited = JSONResponse({"detail": f"Too many requests from this address; try again in {wait} s."},
                                   status_code=429, headers={"Retry-After": str(wait)})
            return await limited(scope, receive, send)
        if scope["type"] == "websocket" or (scope["method"], scope["path"]) == ("GET", "/market/stream"):
            return await live(scope, receive, send)
    await api(scope, receive, send)


# An open /os tab polls pools and telemetry every few seconds: about 5.8 MB an hour raw, 1.1 MB gzipped.
# Server-sent events (MCP streaming, GET /market/stream) pass through uncompressed and unbuffered: Starlette's
# GZipMiddleware skips text/event-stream (check_serve.py checks it still does).
_gzipped = GZipMiddleware(route, minimum_size=1_000, compresslevel=6)


async def limit_body(scope: Scope, receive: Receive, send: Send, call: ASGIApp) -> None:
    """413 for a body over its limit: by Content-Length before reading, or, for a body streamed without one, counted
    here (at most the limit is held in memory) and handed on whole."""
    path = scope["path"].removeprefix("/api")
    limit = PHOTO_BODY_LIMIT if (scope["method"], path) == ("POST", "/edge/grade-crop") else BODY_LIMIT
    too_large = JSONResponse({"detail": f"Request body over the {limit // 1024:,} KB limit."}, status_code=413)
    length = dict(scope["headers"]).get(b"content-length")
    if length is not None:
        if not length.isdigit() or int(length) > limit:
            return await too_large(scope, receive, send)
        return await call(scope, receive, send)
    chunks, size, message = [], 0, {"more_body": True}
    while message.get("more_body"):
        message = await receive()
        if message["type"] != "http.request":  # the client went away
            return
        chunks.append(message.get("body", b""))
        size += len(chunks[-1])
        if size > limit:
            return await too_large(scope, receive, send)
    pending: list[Message] = [{"type": "http.request", "body": b"".join(chunks), "more_body": False}]

    async def replay() -> Message:
        return pending.pop() if pending else await receive()

    await call(scope, replay, send)


async def socket(scope: Scope, receive: Receive, send: Send) -> None:
    """The trace WebSocket. Only this site's pages (or a listed CORS origin) may open it from a browser.
    The trace broadcaster sends each event to every socket in turn and every agent run waits for it, so it must never
    wait on a client: frames go into a short queue per socket that a writer task drains (each send given up after
    WS_SEND_TIMEOUT_S), and a client that falls WS_OUTBOX frames behind or stops reading is closed (1008).
    A message over WS_MESSAGE_LIMIT bytes closes the socket (1009), and so do more than WS_MESSAGES_PER_10S (1008)."""
    headers = dict(scope["headers"])
    origin, host = headers.get(b"origin", b"").decode("latin-1"), headers.get(b"host", b"").decode("latin-1")
    if origin and urlsplit(origin).netloc != host and not {origin, "*"} & set(settings.cors_origins):
        return await send({"type": "websocket.close", "code": 1008})  # policy violation
    outbox: asyncio.Queue[Message | None] = asyncio.Queue()
    dropped = asyncio.Event()  # the client fell behind or a send to it failed
    received: deque[float] = deque()

    async def writer() -> None:
        while (message := await outbox.get()) is not None:
            try:
                await asyncio.wait_for(send(message), WS_SEND_TIMEOUT_S)
            except Exception:  # noqa: BLE001  (timed out, or the client is gone)
                return dropped.set()

    async def queued_send(message: Message) -> None:
        if not dropped.is_set() and message["type"] == "websocket.send" and outbox.qsize() >= WS_OUTBOX:
            dropped.set()
        if dropped.is_set():
            raise OSError("the trace client stopped reading")  # the broadcaster drops a socket whose send raises
        outbox.put_nowait(message)

    async def small_receive() -> Message:
        receiving, closing = asyncio.ensure_future(receive()), asyncio.ensure_future(dropped.wait())
        await asyncio.wait({receiving, closing}, return_when=asyncio.FIRST_COMPLETED)
        closing.cancel()
        if not receiving.done():
            receiving.cancel()
            return {"type": "websocket.disconnect", "code": 1008}
        message = receiving.result()
        if message["type"] == "websocket.receive":
            now = time.monotonic()
            received.append(now)
            while received[0] <= now - 10:
                received.popleft()
            too_big = len(message.get("bytes") or (message.get("text") or "").encode()) > WS_MESSAGE_LIMIT
            if too_big or len(received) > WS_MESSAGES_PER_10S:
                code = 1009 if too_big else 1008
                with contextlib.suppress(OSError):
                    await queued_send({"type": "websocket.close", "code": code})
                return {"type": "websocket.disconnect", "code": code}
        return message

    writing = asyncio.ensure_future(writer())
    try:
        await route(scope, small_receive, queued_send)
    finally:
        outbox.put_nowait(None)  # what the app sent last (a close among it) still goes out, then the writer stops
        if not dropped.is_set():
            await asyncio.wait({writing}, timeout=WS_SEND_TIMEOUT_S)
        writing.cancel()
        if dropped.is_set():
            with contextlib.suppress(Exception):
                await asyncio.wait_for(send({"type": "websocket.close", "code": 1008}), WS_SEND_TIMEOUT_S)


async def app(scope: Scope, receive: Receive, send: Send) -> None:
    if scope["type"] == "websocket":
        return await socket(scope, receive, send)
    if scope["type"] != "http":
        return await _gzipped(scope, receive, send)
    headers = API_HEADERS if scope["path"].startswith("/api/") or API_PATH.match(scope["path"]) else SITE_HEADERS

    async def with_headers(message: dict) -> None:
        if message["type"] == "http.response.start":
            message = {**message, "headers": [*message.get("headers", []), *headers]}
        await send(message)

    await limit_body(scope, receive, with_headers, _gzipped)
