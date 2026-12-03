"""The front of the advisor language-model server: the only part the internet reaches. It speaks the three Ollama
routes the node uses (GET /api/tags, GET /api/ps, POST /api/generate) and nothing else of Ollama's API: no pull,
delete, create, chat or embeddings. Pure FastAPI, so tests/check_llm_front.py runs it without Modal.

It lists a model only while the model container is up with it, so a node never waits on a cold start: it uses its rules
reply meanwhile, and this front asks the container to start for the next question.
"""

from __future__ import annotations

import asyncio
import time
from collections import defaultdict, deque
from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import FastAPI, HTTPException, Request

MAX_PREDICT = 512          # tokens one reply may hold
MAX_CHARS = 24_000         # prompt + system; a farmer's question with five passages is about 6,000
GENERATE_PER_MIN = 30      # per caller address (the node is one address for all its visitors)
READ_PER_MIN = 240
GENERATE_WAIT_S = 60       # a warm model answers in well under this; longer means the container was replaced
WAKE_EVERY_S = 45
OPTIONS = {"temperature", "top_p", "top_k", "num_predict", "seed", "stop", "repeat_penalty"}


def clean(body: Any, models: list[str]) -> dict[str, Any]:
    """The only fields of an Ollama generate request this server passes on."""
    if not isinstance(body, dict):
        raise HTTPException(422, "send a JSON object")
    model, prompt, system = body.get("model"), body.get("prompt"), body.get("system", "")
    if model not in models:
        raise HTTPException(404, f"model {model!r} is not served here")
    if not isinstance(prompt, str) or not prompt.strip() or not isinstance(system, str):
        raise HTTPException(422, "prompt must be a non-empty string")
    if len(prompt) + len(system) > MAX_CHARS:
        raise HTTPException(413, f"prompt and system together may hold {MAX_CHARS} characters")
    given = body.get("options") if isinstance(body.get("options"), dict) else {}
    options = {k: v for k, v in given.items() if k in OPTIONS}
    try:
        options["num_predict"] = max(1, min(int(options.get("num_predict", 256)), MAX_PREDICT))
    except (TypeError, ValueError):
        raise HTTPException(422, "options.num_predict must be a number") from None
    out: dict[str, Any] = {"model": model, "prompt": prompt, "stream": False, "options": options, "keep_alive": -1}
    if system:
        out["system"] = system
    return out


def build(status: Callable[[], Awaitable[dict[str, Any]]], generate: Callable[[dict[str, Any]], Awaitable[dict[str, Any]]],
          wake: Callable[[], Awaitable[None]], *, models: list[str], budget_s: float, month_budget_s: float,
          now: Callable[[], float] = time.time) -> FastAPI:
    """status(): the model container's last record {ready_until, models: [{name, size_vram}], day, used_s, month,
    used_month_s};
    generate(payload): {status, body} from Ollama; wake(): ask the model container to start, without waiting."""
    api = FastAPI(title="KrishiNexus advisor model", docs_url=None, redoc_url=None, openapi_url=None)
    hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)
    woken = {"at": 0.0}

    def limit(request: Request, kind: str, per_min: int) -> None:
        if len(hits) > 5000:   # a flood of addresses must not grow this without bound
            hits.clear()
        queue, t = hits[(request.client.host if request.client else "?", kind)], now()
        while queue and queue[0] < t - 60:
            queue.popleft()
        if len(queue) >= per_min:
            raise HTTPException(429, "too many requests; try again in a minute", headers={"Retry-After": "60"})
        queue.append(t)

    async def look() -> tuple[list[dict[str, Any]], float, float, bool]:
        """(models that can answer now, container seconds used today and this month, whether a budget is spent); wakes a
        sleeping container. The month cap keeps this model from using the credit the other model server needs."""
        record, t = await status(), now()
        used = float(record.get("used_s", 0.0)) if record.get("day") == time.strftime("%Y-%m-%d", time.gmtime(t)) else 0.0
        used_month = float(record.get("used_month_s", 0.0)) if record.get("month") == time.strftime("%Y-%m", time.gmtime(t)) else 0.0
        spent = used >= budget_s or used_month >= month_budget_s
        up = [m for m in record.get("models", []) if m.get("name") in models] if record.get("ready_until", 0) > t else []
        if not up and not spent and t - woken["at"] > WAKE_EVERY_S:
            woken["at"] = t
            await wake()
        return up, used, used_month, spent

    @api.get("/api/tags")
    async def tags(request: Request) -> dict[str, Any]:
        limit(request, "read", READ_PER_MIN)
        up, *_ = await look()
        return {"models": [{"name": m["name"], "model": m["name"]} for m in up]}

    @api.get("/api/ps")
    async def ps(request: Request) -> dict[str, Any]:
        limit(request, "read", READ_PER_MIN)
        up, *_ = await look()
        return {"models": [{"name": m["name"], "model": m["name"], "size_vram": m.get("size_vram", 0)} for m in up]}

    @api.post("/api/generate")
    async def api_generate(request: Request) -> dict[str, Any]:
        limit(request, "generate", GENERATE_PER_MIN)
        try:
            body = await request.json()
        except ValueError:
            raise HTTPException(422, "send a JSON object") from None
        payload = clean(body, models)
        up, _, _, spent = await look()
        if payload["model"] not in [m["name"] for m in up]:
            raise HTTPException(503, "today's compute budget is spent" if spent else
                                "the model is asleep and has been asked to start; ask again in about a minute",
                                headers={"Retry-After": "60"})
        try:
            result = await asyncio.wait_for(generate(payload), GENERATE_WAIT_S)
        except TimeoutError:
            raise HTTPException(504, "the model did not answer in time") from None
        if result.get("status") != 200:
            raise HTTPException(502, str(result.get("body", {}).get("error", "the model runtime refused the request"))[:300])
        return result["body"]

    @api.get("/health")
    async def health(request: Request) -> dict[str, Any]:
        limit(request, "read", READ_PER_MIN)
        up, used, used_month, spent = await look()
        return {"status": "ok", "serves": models, "ready": [m["name"] for m in up], "compute_seconds_today": round(used),
                "compute_budget_seconds": budget_s, "compute_seconds_this_month": round(used_month),
                "compute_budget_seconds_month": month_budget_s, "budget_spent": spent}

    return api
