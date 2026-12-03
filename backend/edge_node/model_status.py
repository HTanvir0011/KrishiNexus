"""Which trained models can answer right now (GET /edge/model-status), and a wake-up call for the ones that sleep
(POST /edge/warm): the model servers scale to zero, so a page a person opens asks them to start before the first question.
"""

from __future__ import annotations

import asyncio
import importlib.util
import logging
import time
from typing import Any

import httpx

import price_monitor
from agents.answer_engine import WAKING, advisor_models, listed
from config import now_bdt, settings
from edge_node import model_server
from edge_node.bangla_voice import local_speech_to_text
from edge_node.ollama_local import ollama_headers, ollama_is_remote
from edge_node.optical_grader import YOLO_DIR
from rag.dialect_encoder import MODEL_DIR as DIALECT_DIR
from schemas.answer_models import ModelReadiness, ModelStatusReport

logger = logging.getLogger("krishinexus.model_status")
CACHE_S, BUDGET_S = 20.0, 4.0
WARM_EVERY_S, WARM_TIMEOUT_S = 300.0, 120.0   # a ping held open this long lets a cold container finish starting
_cache: tuple[float, ModelStatusReport] | None = None
_last_warm = float("-inf")
_warming: set[asyncio.Task[None]] = set()


async def _server_health() -> dict[str, Any] | None:
    """The model server's GET /health (no token needed), or None when it is not configured or does not answer in time."""
    if not model_server.URL:
        return None
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{model_server.URL}/health", timeout=BUDGET_S - 0.5)
            response.raise_for_status()
            return response.json()
    except (httpx.HTTPError, ValueError):
        return None


def _found(*modules: str) -> bool:
    return all(importlib.util.find_spec(m) is not None for m in modules)


def _pick(name: str, here: bool, here_detail: str, served: bool, missing: str) -> ModelReadiness:
    if here:
        return ModelReadiness(name=name, where="this node", ready=True, detail=here_detail)
    if served:
        return ModelReadiness(name=name, where="model server", ready=True, detail="loaded on the model server")
    return ModelReadiness(name=name, where="not installed", ready=False, detail=missing)


async def _report() -> ModelStatusReport:
    async def capped(job: Any) -> Any:
        try:
            return await asyncio.wait_for(job, BUDGET_S)
        except asyncio.TimeoutError:
            return None

    health, found = await asyncio.gather(capped(_server_health()), capped(advisor_models(BUDGET_S - 0.5)))
    health = health or {}
    names = found.names if found else None
    problem = found.problem if found else "the advisor server did not answer within 4 s"
    asleep = (" (the model server did not answer; it may be asleep)" if model_server.URL and not health
              else "" if model_server.URL else " (no model server configured)")

    detector = _pick("krishi potato detector (YOLO, two-stage)",
                     (YOLO_DIR / "roi_best.pt").exists() and (YOLO_DIR / "defect_best.pt").exists() and _found("ultralytics"),
                     f"weights in {YOLO_DIR.name}", health.get("detector") is True, "weights not on this node" + asleep)
    speech = _pick("krishi-whisper-bn-v1", local_speech_to_text(), "faster-whisper, int8", health.get("speech_to_text") is True,
                   "model not on this node" + asleep)
    dialect = _pick("krishi-dialect-e5-small-v1",
                    (DIALECT_DIR / "model_int8.onnx").exists() and _found("onnxruntime", "tokenizers"), "ONNX int8",
                    bool(health.get("dialect_retriever")), "model not on this node" + asleep)

    model, host = settings.advisor_model, settings.ollama_host.rstrip("/")
    ready = names is not None and listed(model, names)
    waking = "waking up: the advisor server lists it only while running (about 1-3 minutes from asleep)"
    if ollama_is_remote(host):
        advisor = ModelReadiness(
            name=model, where="model server", ready=ready,
            detail="listed by the advisor model server" if ready else waking if names is not None or problem == WAKING
            else f"{problem}; replies use the rules meanwhile")
    elif ready:
        advisor = ModelReadiness(name=model, where="this node", ready=True, detail="listed by Ollama on this node")
    else:
        advisor = ModelReadiness(name=model, where="not installed", ready=False,
                                 detail=f"Ollama on this node does not list {model}" if names is not None
                                 else f"{problem}; replies use the rules")

    forecasts = price_monitor._load()
    price = (ModelReadiness(name="krishi-price-v1", where="this node", ready=True, detail="monthly forecasts from WFP prices")
             if forecasts else ModelReadiness(name="krishi-price-v1", where="not installed", ready=False,
                                              detail="forecast files not in backend/models/price"))
    return ModelStatusReport(detector=detector, speech_to_text=speech, dialect_retriever=dialect, advisor=advisor,
                             price_forecast=price, checked_at=now_bdt().isoformat())


async def model_status() -> ModelStatusReport:
    """Cached for 20 s; the network checks run together and give up after 4 s, so the page never waits longer."""
    global _cache
    if _cache is not None and time.monotonic() - _cache[0] < CACHE_S:
        return _cache[1]
    report = await _report()
    _cache = (time.monotonic(), report)
    return report


async def _ping(url: str, headers: dict[str, str]) -> None:
    try:
        async with httpx.AsyncClient() as client:
            await client.get(url, headers=headers, timeout=WARM_TIMEOUT_S)
    except Exception as exc:   # a wake-up call nobody waits for, so even a malformed URL must not escape the task
        logger.debug("warm-up ping to %s failed: %r", url, exc)


async def warm() -> dict[str, str]:
    """Ask sleeping model servers to start; returns at once, and pings at most once every 5 minutes."""
    global _last_warm
    if time.monotonic() - _last_warm < WARM_EVERY_S:
        return {"status": "already warming", "detail": "the model servers were asked to start less than 5 minutes ago"}
    _last_warm = time.monotonic()
    host = settings.ollama_host.rstrip("/")
    targets = [(f"{host}/api/tags", ollama_headers(host))]
    if model_server.URL:
        targets.append((f"{model_server.URL}/health", {}))
    for url, headers in targets:
        task = asyncio.create_task(_ping(url, headers))
        _warming.add(task)   # keep a reference so the task is not collected before it finishes
        task.add_done_callback(_warming.discard)
    return {"status": "warming", "detail": f"asked {len(targets)} model server(s) to start"}
