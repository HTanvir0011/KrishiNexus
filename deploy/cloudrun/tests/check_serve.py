"""Self-check for serve.py: the nginx.conf routing, the SPA fallback, the rate limits, the body-size limits, the security
headers, the live market stream and the trace WebSocket, then the hardening checks (visitor identity behind Render,
the sign-up bucket, bounded rate buckets, live-connection caps, the socket rules, trace sockets that stop reading, the
page CSP, downloads, per-visitor login pauses), each reported by name.

Run it with the backend's Python from the repo root:  backend/.venv/Scripts/python deploy/cloudrun/tests/check_serve.py
It changes no demo state: the limited requests carry empty bodies (422) or are refused logins until the limit answers 429,
and the market event it streams is published straight onto the event bus.
"""

import asyncio
import json
import os
import sys
import tempfile
import time
from collections import deque
from collections.abc import Callable
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]  # deploy/cloudrun, where serve.py is
tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)  # removed when the script exits
static = Path(tmp.name) / "site"
(Path(tmp.name) / "secret.txt").write_text("top secret", encoding="utf-8")  # beside the site, never served
(static / "assets").mkdir(parents=True)
(static / "index.html").write_text("<!doctype html><title>spa shell</title>", encoding="utf-8")
(static / "assets" / "app.js").write_text("export {};", encoding="utf-8")
(static / "download").mkdir()
(static / "download" / "KrishiNexus.apk").write_bytes(b"PK test package")
os.environ["KNX_STATIC_DIR"] = str(static)
sys.path[:0] = [str(HERE), str(HERE.parent.parent / "backend")]  # serve.py, then main.py in the repo layout

from starlette.testclient import TestClient  # noqa: E402
from starlette.websockets import WebSocketDisconnect  # noqa: E402

import serve  # noqa: E402  (first: it sets the host's environment defaults before the backend reads its config)
import marketplace  # noqa: E402,I001

failures: list[str] = []


def check(fn: Callable[[], None]) -> Callable[[], None]:
    """Runs a hardening check now and records it by name, so one run shows every check that fails."""
    try:
        fn()
    except Exception as exc:  # noqa: BLE001  (a broken check is reported, then the next one runs)
        failures.append(fn.__name__)
        print(f"FAIL {fn.__name__}: {type(exc).__name__}: {exc}")
    return fn


def refused_socket_code(path: str, headers: dict[str, str]) -> int:
    """The close code of a socket the server refuses before accepting; AssertionError when it is accepted."""
    try:
        with client.websocket_connect(path, headers=headers):
            pass
    except WebSocketDisconnect as exc:
        return exc.code
    raise AssertionError("the socket was accepted")


with TestClient(serve.app) as client:
    for route in ("/", "/os/field", "/docs"):  # client routes; /docs is the whitepaper, not FastAPI's docs
        page = client.get(route)
        assert page.status_code == 200 and "spa shell" in page.text, route
        assert page.headers["cache-control"] == "no-cache", route
    assert client.get("/assets/app.js").headers["cache-control"].startswith("public")
    assert client.get("/assets/gone.js").status_code == 404
    assert "swagger-ui" in client.get("/api/docs").text
    assert client.get("/openapi.json").json()["info"]["title"]
    assert client.get("/health").json()["status"] == "ok"
    assert client.post("/os").status_code == 405

    visitor = {"X-Forwarded-For": "1.2.3.4, 5.6.7.8"}  # the client wrote 1.2.3.4; the edge proxy appended 5.6.7.8
    # 401: the lock route needs a session, and the limiter counts the request before the route answers.
    for _ in range(serve.WRITES_PER_MINUTE):
        assert client.post("/market/bids/lock", json={}, headers=visitor).status_code == 401
    # The same visitor stays limited: through /api/, whatever the client writes first, and behind an internal hop.
    assert client.post("/api/market/bids/lock", json={}, headers={"X-Forwarded-For": "9.9.9.9, 5.6.7.8"}).status_code == 429
    assert client.delete("/mcp/anomalies", headers={"X-Forwarded-For": "5.6.7.8, 169.254.1.1"}).status_code == 429
    assert client.post("/market/bids/lock", json={}, headers={"X-Forwarded-For": "5.6.7.9"}).status_code == 401
    assert client.get("/mcp/anomalies", headers=visitor).status_code == 200  # reads stay open

    # Logins, MCP calls, the online voice and the heavy AI calls have their own buckets; the MCP one is roomy, because
    # the pages poll telemetry through it.
    other = {"X-Forwarded-For": "7.7.7.7"}
    assert client.post("/auth/login", json={"user_id": "ADMIN-01"}, headers=other).status_code == 401  # admin needs the host password
    for _ in range(19):
        client.post("/auth/login", json={}, headers=other)
    assert client.post("/auth/login", json={}, headers=other).status_code == 429
    assert client.post("/edge/grade-crop", json={}, headers=other).status_code == 422  # a separate bucket
    for _ in range(40):
        assert client.post("/mcp/call", json={}, headers=other).status_code != 429
    mcp_limit = next(count for name, _, count, _ in serve.LIMITS if name == "mcp")
    assert mcp_limit >= 400  # one workspace polls 10 to 52 times a minute; a room of pages shares the address
    poller = {"X-Forwarded-For": "6.6.6.7"}
    for _ in range(mcp_limit):
        assert client.post("/mcp", json={}, headers=poller).status_code != 429
    assert client.post("/mcp/call", json={}, headers=poller).status_code == 429
    assert client.get("/mcp/tools", headers=poller).status_code == 200  # reads stay open
    voice = {"X-Forwarded-For": "6.6.6.6"}  # /edge/tts has its own bucket, counted before the generic AI one
    for _ in range(10):
        assert client.post("/edge/tts", json={}, headers=voice).status_code == 422
    assert client.post("/edge/tts", json={}, headers=voice).status_code == 429
    assert client.post("/edge/grade-crop", json={}, headers=voice).status_code == 422  # the AI bucket is untouched

    page = client.get("/")
    assert page.headers["x-frame-options"] == "DENY" and page.headers["x-content-type-options"] == "nosniff"
    assert client.get("/health").headers["strict-transport-security"].startswith("max-age=")
    assert page.headers["permissions-policy"] == "camera=(self), microphone=(self), geolocation=(self)"

    # A driver's location reports have their own bucket: the visitor whose writes are used up can still send them.
    assert client.post("/market/deliveries/LOT-SEED06/location", json={}, headers={"X-Forwarded-For": "5.6.7.8"}).status_code == 401
    # IPv6 visitors count per /64; anything unparseable is still a visitor of its own.
    v6 = [serve.visitor({"headers": [(b"x-forwarded-for", f"2a00:1450:4001:81{x}::{y}".encode())]}) for x, y in ("a1", "a2", "b1")]
    assert v6[0] == v6[1] == "2a00:1450:4001:81a::/64" != v6[2]
    assert serve.visitor({"headers": [(b"x-forwarded-for", b"1.2.3.4:5678")]}) == "1.2.3.4:5678"

    # Request bodies: 413 over 512 KB (8 MB for a crop photo), by Content-Length or counted when streamed without one.
    big, kb = {"Content-Type": "application/json", "X-Forwarded-For": "8.8.4.4"}, 1024
    assert client.post("/market/bids/lock", content=b" " * (512 * kb + 1), headers=big).status_code == 413
    assert client.post("/market/bids/lock", content=b"{}" + b" " * (512 * kb - 2), headers=big).status_code == 401  # at the limit
    assert client.post("/edge/grade-crop", content=b"{}" + b" " * (2 * kb * kb), headers=big).status_code == 422  # a photo fits
    assert client.post("/api/edge/grade-crop", content=b" " * (8 * kb * kb + 1), headers=big).status_code == 413
    assert client.post("/edge/verify-certificate", content=b" " * (600 * kb), headers=big).status_code == 413
    chunked = client.post("/auth/login", content=(part for part in [b" " * (300 * kb)] * 2), headers=big)
    assert chunked.status_code == 413 and "content-length" not in chunked.request.headers
    small = client.post("/auth/login", content=(part for part in [b'{"user_id": ', b'"NOPE-01"}']), headers=big)
    assert small.status_code == 403  # a small streamed body reaches the API whole
    assert client.post("/os", content=b" " * (600 * kb), headers=big).status_code == 413  # site paths too

    # Polled JSON is gzipped; a server-sent event stream is not.
    assert client.get("/automation/truck-pools", headers={"Accept-Encoding": "gzip"}).headers.get("content-encoding") == "gzip"
    stream = client.post("/mcp/servers/dam-market-mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
                         headers={"Accept": "text/event-stream", "Accept-Encoding": "gzip"})
    assert stream.headers["content-type"].startswith("text/event-stream") and "content-encoding" not in stream.headers

    # The live market stream passes through unbuffered and uncompressed, also for a visitor whose writes are used up.
    for path in ("/market/stream", "/api/market/stream"):
        with client.stream("GET", path, headers={"Accept-Encoding": "gzip", "X-Forwarded-For": "5.6.7.8"}) as sse:
            assert sse.status_code == 200 and "content-encoding" not in sse.headers, sse.headers
            assert sse.headers["content-type"].startswith("text/event-stream") and sse.headers["x-accel-buffering"] == "no"
            assert sse.headers["x-frame-options"] == "DENY"
            lines = sse.iter_lines()
            assert next(lines) == "retry: 5000" and next(lines) == ""
            marketplace.EVENTS.publish("market_reset")
            assert next(lines) == f"id: {marketplace.EVENTS.seq}" and next(lines) == "event: market"
            assert json.loads(next(lines).removeprefix("data: "))["kind"] == "market_reset"
    assert client.get("/market/events", headers={"X-Forwarded-For": "5.6.7.8"}).json()["seq"] == marketplace.EVENTS.seq

    with client.websocket_connect("/ws/agent-trace") as ws:
        assert ws.receive_json()["type"] == "hello"

    # The Android app is downloaded from the site itself: typed as a package (nosniff is on) and saved as a file.
    apk = client.get("/download/KrishiNexus.apk")
    assert apk.status_code == 200 and apk.content.startswith(b"PK"), apk.status_code
    assert apk.headers["content-type"] == "application/vnd.android.package-archive", apk.headers["content-type"]
    assert apk.headers["content-disposition"] == 'attachment; filename="KrishiNexus.apk"'
    assert "content-disposition" not in client.get("/").headers

    @check
    def render_visitor_is_cloudflares_client_not_the_edge_server() -> None:
        assert serve.trusted_ip_header({"RENDER": "true"}) == b"cf-connecting-ip"
        assert serve.trusted_ip_header({}) == b"" == serve.trusted_ip_header({"RENDER": "true", "KNX_CLIENT_IP_HEADER": ""})
        saved, serve.CLIENT_IP_HEADER = serve.CLIENT_IP_HEADER, b"cf-connecting-ip"
        try:
            # On Render X-Forwarded-For is "<whatever the client wrote>, <client>, <the Cloudflare server it reached>".
            seen = {serve.visitor({"headers": [(b"cf-connecting-ip", b"203.0.113.9"),
                                               (b"x-forwarded-for", f"{spoof}, 203.0.113.9, 172.70.{edge}.1".encode())]})
                    for spoof, edge in (("1.1.1.1", 10), ("8.8.8.8", 20), ("9.9.9.9", 30))}
            assert seen == {"203.0.113.9"}, seen
            assert serve.visitor({"headers": [(b"cf-connecting-ip", b"2a00:1450:4001:81a::5")]}) == "2a00:1450:4001:81a::/64"
            assert serve.visitor({"headers": [(b"x-forwarded-for", b"5.6.7.8")]}) == "5.6.7.8"  # no header: the chain
        finally:
            serve.CLIENT_IP_HEADER = saved

    @check
    def sign_ups_have_their_own_ten_minute_bucket() -> None:
        who = {"X-Forwarded-For": "6.6.1.1"}
        for _ in range(10):
            assert client.post("/auth/register", json={}, headers=who).status_code == 422
        refused = client.post("/api/auth/register", json={}, headers=who)
        assert refused.status_code == 429 and 500 <= int(refused.headers["retry-after"]) <= 600, refused.headers
        assert client.post("/auth/login", json={}, headers=who).status_code != 429  # logins keep their own bucket

    @check
    def rate_buckets_stay_bounded_and_cheap() -> None:
        # Over MAX_TRACKED live buckets (a stream of fresh addresses), each request once scanned the whole table.
        now = time.monotonic()
        serve._recent.update({("writes", f"10.9.{i // 256}.{i % 256}"): deque([now - 1])
                              for i in range(serve.MAX_TRACKED + 1)})
        started = time.perf_counter()
        for i in range(2_000):
            serve.over_limit({"method": "POST", "path": "/feedback",
                              "headers": [(b"x-forwarded-for", f"6.6.{i // 256}.{i % 256}".encode())]}, now)
        elapsed = time.perf_counter() - started
        assert len(serve._recent) <= serve.MAX_TRACKED, len(serve._recent)
        assert ("writes", "10.9.0.0") not in serve._recent and ("writes", "6.6.7.207") in serve._recent  # LRU goes first
        assert elapsed < 0.4, f"{elapsed / 2:.2f} ms per request"
        serve._recent.clear()

    @check
    def live_connections_are_capped_per_visitor() -> None:
        saved, serve.STREAMS_PER_VISITOR = getattr(serve, "STREAMS_PER_VISITOR", None), 1
        try:
            who = {"X-Forwarded-For": "6.6.3.3"}
            with client.websocket_connect("/ws/agent-trace", headers=who) as ws:
                assert ws.receive_json()["type"] == "hello"
                assert refused_socket_code("/ws/agent-trace", who) == 1013  # try again later
                with client.stream("GET", "/market/stream", headers=who) as sse:
                    assert sse.status_code == 503 and sse.headers["retry-after"] == "30", sse.status_code
                with client.websocket_connect("/ws/agent-trace", headers={"X-Forwarded-For": "6.6.3.4"}) as other:
                    assert other.receive_json()["type"] == "hello"  # another visitor still gets in
            with client.websocket_connect("/ws/agent-trace", headers=who) as ws:  # a closed socket frees its slot
                assert ws.receive_json()["type"] == "hello"
        finally:
            serve.STREAMS_PER_VISITOR = saved

    @check
    def sockets_from_other_sites_are_refused() -> None:
        assert refused_socket_code("/ws/agent-trace", {"Origin": "https://evil.example"}) == 1008
        assert refused_socket_code("/api/ws/agent-trace", {"Origin": "null"}) == 1008
        with client.websocket_connect("/ws/agent-trace", headers={"Origin": "http://testserver"}) as ws:
            assert ws.receive_json()["type"] == "hello"  # the site's own pages

    @check
    def an_oversized_socket_message_closes_the_socket() -> None:
        with client.websocket_connect("/ws/agent-trace") as ws:
            assert ws.receive_json()["type"] == "hello"
            ws.send_text("x" * 100_000)
            ws.send_text("ping")  # answered with a pong by a server that let the big message through
            message = ws.receive()
            assert message["type"] == "websocket.close" and message.get("code") == 1009, message

    def stalled_socket(address: str, frames: list[dict], stall: Callable[[dict], bool]) -> asyncio.Future:
        """A trace socket opened through serve.app whose client stops reading at the first frame `stall` picks."""
        connected: list[bool] = []

        async def receive() -> dict:
            if not connected:
                connected.append(True)
                return {"type": "websocket.connect"}
            await asyncio.Event().wait()
            return {}

        async def send(message: dict) -> None:
            frames.append(message)
            if message["type"] == "websocket.send" and stall(message):
                await asyncio.Event().wait()  # the client stopped reading and its buffers are full

        scope = {"type": "websocket", "path": "/ws/agent-trace", "raw_path": b"/ws/agent-trace", "query_string": b"",
                 "headers": [(b"host", b"testserver"), (b"x-forwarded-for", address.encode())],
                 "client": ("127.0.0.1", 1), "server": ("testserver", 80), "scheme": "ws", "root_path": "",
                 "subprotocols": [], "asgi": {"version": "3.0"}}
        return asyncio.ensure_future(serve.app(scope, receive, send))

    @check
    def a_socket_that_stops_reading_cannot_stall_the_server() -> None:
        async def run() -> None:
            frames: list[dict] = []
            task = stalled_socket("6.6.4.1", frames, lambda message: True)  # not even the hello is read
            done, _ = await asyncio.wait({task}, timeout=3)
            task.cancel()
            assert done, "the send was never given up"
            assert frames[-1] == {"type": "websocket.close", "code": 1008}, frames[-1]

        saved, serve.WS_SEND_TIMEOUT_S = getattr(serve, "WS_SEND_TIMEOUT_S", None), 0.2
        try:
            asyncio.run(run())
        finally:
            serve.WS_SEND_TIMEOUT_S = saved

    @check
    def trace_events_never_wait_on_sockets_that_stop_reading() -> None:
        # The broadcaster sends to every socket in turn and every agent run awaits it: with a 10 s send timeout, 50
        # sockets that stop reading once held each trace event (and so each farmer's answer) for about 8 minutes.
        from agents.state import AgentTraceEvent, StepType
        from agents.tracing import BROADCASTER

        def trace_frame(message: dict) -> bool:
            return message.get("text", "").startswith('{"type":"trace"')

        async def run() -> None:
            before = BROADCASTER.client_count
            frames: list[list[dict]] = [[] for _ in range(50)]
            sockets = [stalled_socket(f"198.51.100.{n}", frames[n], trace_frame) for n in range(50)]
            await asyncio.sleep(0.3)  # accepted, hello read, subscribed
            assert BROADCASTER.client_count == before + 50, BROADCASTER.client_count
            event = AgentTraceEvent(session_id="stall-probe", seq=0, agent_name="probe", step_type=StepType.THOUGHT,
                                    payload_summary="a trace event nobody reads")
            started = time.perf_counter()
            await asyncio.wait_for(BROADCASTER.publish(event), 5)
            assert time.perf_counter() - started < 0.5, time.perf_counter() - started
            for _ in range(serve.WS_OUTBOX + 1):  # they keep not reading: each falls behind and is closed
                await asyncio.wait_for(BROADCASTER.publish(event), 5)
            done, _ = await asyncio.wait(sockets, timeout=3)
            assert len(done) == 50 and BROADCASTER.client_count == before, (len(done), BROADCASTER.client_count)
            assert all(f[-1] == {"type": "websocket.close", "code": 1008} for f in frames), frames[0][-1]

        asyncio.run(run())

    @check
    def sockets_take_few_small_messages() -> None:
        with client.websocket_connect("/ws/agent-trace", headers={"X-Forwarded-For": "6.6.6.1"}) as ws:
            assert ws.receive_json()["type"] == "hello"
            for _ in range(serve.WS_MESSAGES_PER_10S):
                ws.send_text("ping")
                assert ws.receive_json()["type"] == "pong"
            ws.send_text("ping")  # one more within 10 s
            message = ws.receive()
            assert message["type"] == "websocket.close" and message.get("code") == 1008, message
        with client.websocket_connect("/ws/agent-trace", headers={"X-Forwarded-For": "6.6.6.2"}) as ws:
            assert ws.receive_json()["type"] == "hello"
            ws.send_text("আ" * 2_000)  # 2,000 Bangla letters are 6,000 bytes: the limit counts bytes
            ws.send_text("ping")
            message = ws.receive()
            assert message["type"] == "websocket.close" and message.get("code") == 1009, message

    @check
    def socket_opens_are_rate_limited_per_visitor() -> None:
        who = {"X-Forwarded-For": "6.6.7.7"}
        for _ in range(30):
            with client.websocket_connect("/ws/agent-trace", headers=who) as ws:
                assert ws.receive_json()["type"] == "hello"
        assert refused_socket_code("/ws/agent-trace", who) == 1013
        with client.websocket_connect("/ws/agent-trace", headers={"X-Forwarded-For": "6.6.7.8"}) as ws:
            assert ws.receive_json()["type"] == "hello"  # another visitor still gets in

    @check
    def a_strangers_wrong_passwords_never_lock_the_owner_out() -> None:
        stranger, owner = {"X-Forwarded-For": "6.6.8.1"}, {"X-Forwarded-For": "6.6.8.2"}
        admin_password = os.environ["KNX_ADMIN_PASSWORD"]  # serve.py set a per-boot one
        for _ in range(5):
            wrong = client.post("/auth/login", json={"user_id": "ADMIN-01", "password": "guess"}, headers=stranger)
            assert wrong.status_code == 401, wrong.status_code
        locked = client.post("/auth/login", json={"user_id": "ADMIN-01", "password": admin_password}, headers=stranger)
        assert locked.status_code == 429, locked.status_code  # the stranger's address is paused, even for the right one
        mine = client.post("/auth/login", json={"user_id": "ADMIN-01", "password": admin_password}, headers=owner)
        assert mine.status_code == 200, mine.status_code

    @check
    def site_pages_carry_a_content_security_policy() -> None:
        policy = client.get("/").headers["content-security-policy"]
        assert "script-src 'self';" in policy and "object-src 'none'" in policy and "base-uri 'self'" in policy, policy
        assert "frame-ancestors 'none'" in policy and "unsafe-eval" not in policy, policy
        assert client.get("/os/field").headers["content-security-policy"] == policy
        assert client.get("/api/docs").headers["content-security-policy"] == "frame-ancestors 'none'"  # Swagger UI's CDN

    @check
    def a_missing_download_is_a_404_not_the_app_shell() -> None:
        missing = client.get("/download/KrishiNexus-setup.exe")
        assert missing.status_code == 404 and "content-disposition" not in missing.headers, missing.status_code
        assert client.get("/download/KrishiNexus.apk").headers["cache-control"] == "no-cache"  # a new build is fetched

    @check
    def static_paths_never_leave_the_site_folder() -> None:
        for path in ("/%2e%2e/secret.txt", "/assets/..%2f..%2fsecret.txt", "/download/..%2f..%2fsecret.txt",
                     "/..%5csecret.txt"):
            assert "top secret" not in client.get(path).text, path

if failures:
    print(f"{len(failures)} serve.py check(s) failed: {', '.join(failures)}")
    sys.exit(1)
print("serve.py: all checks passed")
