"""KrishiNexus model server: the trained models the hosted demo cannot hold (512 MB), served to it over HTTP.

Runs on Modal (or Google Cloud Run, or a Hugging Face Docker Space; publish.py deploys each). It imports the backend's code, so a
photo, a recording or a question gets the result a kiosk with the weights installed would give:

  POST /detect      the two-stage potato cascade (edge_node.optical_grader): boxes, the measured-score reason and any
                    small-potato warning, all from the installed run reports
  POST /transcribe  krishi-whisper-bn-v1 (edge_node.bangla_voice)
  POST /embed       krishi-dialect-e5-small-v1 vectors (rag.dialect_encoder)
  GET  /health      which models are installed

Nothing is stored: photos and recordings are processed in memory and dropped, and request bodies are never logged.
POST calls are rate-limited per visitor; when KNX_MODEL_SERVER_TOKEN is set, they also need it as a bearer token.
Run locally from the repository root:  backend/.venv/Scripts/python -m uvicorn app:app --app-dir deploy/model-server
"""

from __future__ import annotations

import asyncio
import hmac
import os
import sys
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path

HERE = Path(__file__).resolve().parent
for candidate in (HERE / "backend", HERE.parent.parent / "backend"):   # the Space's copy, or the repository's
    if (candidate / "edge_node").is_dir():
        sys.path.insert(0, str(candidate))
        break
os.environ.pop("KNX_MODEL_SERVER_URL", None)   # this is the model server: never forward to another one

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from pydantic import BaseModel, ConfigDict, Field  # noqa: E402

from edge_node import optical_grader  # noqa: E402
from edge_node.bangla_voice import local_speech_to_text, transcribe_local  # noqa: E402
from edge_node.optical_grader import (YOLO_CROPS, GradeableCrop, GradeCropRequest, decode_image, size_warning,  # noqa: E402
                                      yolo_reason)
from mcp_servers.base import ToolExecutionError  # noqa: E402
from rag.dialect_encoder import MODEL_DIR, DialectEncoder  # noqa: E402

# Bound now, so a self-check that stubs the node's detector (tests/check_model_server.py) still runs the real one here.
local_detect = optical_grader.yolo_detect
TOKEN = os.getenv("KNX_MODEL_SERVER_TOKEN")
PER_MINUTE = int(os.getenv("KNX_MODEL_SERVER_PER_MINUTE", "60"))
MAX_BODY = 12 * 1024 * 1024   # an 8 MB photo as base64 is about 11 MB


@asynccontextmanager
async def _lifespan(_: FastAPI):  # type: ignore[no-untyped-def]
    # Before serving, not in a background thread: scale-to-zero hosts throttle CPU outside startup and requests, so a
    # background load would crawl. Whisper stays lazy (the transcribe timeout covers its 3-5 s load).
    await asyncio.to_thread(_warm_up)
    yield


app = FastAPI(title="KrishiNexus model server", version="1.0.0", lifespan=_lifespan,
              description="Trained potato detector, Bangla speech-to-text and dialect retriever for KrishiNexus OS.")
_recent: dict[str, deque[float]] = defaultdict(deque)
_encoder: DialectEncoder | None = None
_encoder_lock = threading.Lock()


def dialect_encoder() -> DialectEncoder | None:
    global _encoder
    with _encoder_lock:
        if _encoder is None and (MODEL_DIR / "model_int8.onnx").exists():
            _encoder = DialectEncoder(MODEL_DIR)
        return _encoder


def detector_installed() -> bool:
    return (optical_grader.YOLO_DIR / "roi_best.pt").exists() and (optical_grader.YOLO_DIR / "defect_best.pt").exists()


@app.middleware("http")
async def guard(request: Request, call_next):  # type: ignore[no-untyped-def]
    if request.method == "POST":
        if TOKEN and not hmac.compare_digest(request.headers.get("authorization", ""), f"Bearer {TOKEN}"):
            return JSONResponse({"detail": "missing or wrong token"}, status_code=401)
        if int(request.headers.get("content-length") or 0) > MAX_BODY:
            return JSONResponse({"detail": "request body too large"}, status_code=413)
        visitor = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "?")).split(",")[0].strip()
        window, now = _recent[visitor], time.monotonic()
        while window and now - window[0] > 60:
            window.popleft()
        if len(window) >= PER_MINUTE:
            return JSONResponse({"detail": f"rate limit: {PER_MINUTE} requests a minute"}, status_code=429)
        window.append(now)
    return await call_next(request)


@app.get("/")
@app.get("/health")
def health() -> dict[str, object]:
    encoder = dialect_encoder()
    return {"status": "ok", "detector": detector_installed(), "speech_to_text": local_speech_to_text(),
            "dialect_retriever": encoder.backend if encoder else None}


class DetectBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    crop: GradeableCrop
    image_base64: str = Field(max_length=MAX_BODY)
    frame_width_mm: float | None = Field(default=None, gt=50, le=3_000)


@app.post("/detect")
def detect(body: DetectBody) -> JSONResponse:   # a plain def: FastAPI runs it in a worker thread
    if body.crop not in YOLO_CROPS or not detector_installed():
        return JSONResponse({"detail": "no trained detector for this crop on this server"}, status_code=404)
    request = GradeCropRequest(crop=body.crop, image_base64=body.image_base64, frame_width_mm=body.frame_width_mm)
    try:
        image = decode_image(body.image_base64)
    except ToolExecutionError as exc:
        return JSONResponse({"detail": str(exc)}, status_code=422)
    boxes = local_detect(request, image) or []
    widths = [b.diameter_mm * image.size[0] / request.frame_mm for b in boxes]
    return JSONResponse({
        "boxes": [b.model_dump() for b in boxes],
        "backend": f"ultralytics-yolo two-stage ({optical_grader.YOLO_DIR.name}: roi_best.pt + defect_best.pt)",
        "reason": yolo_reason(), "warning": size_warning(widths),
    })


class TranscribeBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    audio_base64: str = Field(max_length=MAX_BODY)


@app.post("/transcribe")
def transcribe(body: TranscribeBody) -> JSONResponse:
    if not local_speech_to_text():
        return JSONResponse({"detail": "no speech model on this server"}, status_code=404)
    try:
        text, backend, confidence, duration = transcribe_local(body.audio_base64)
    except ToolExecutionError as exc:
        return JSONResponse({"detail": str(exc)}, status_code=422)
    return JSONResponse({"text": text, "backend": backend, "confidence": confidence, "duration": duration})


class EmbedBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    texts: list[str] = Field(min_length=1, max_length=64)
    query: bool


@app.post("/embed")
def embed(body: EmbedBody) -> JSONResponse:
    encoder = dialect_encoder()
    if encoder is None:
        return JSONResponse({"detail": "no dialect retriever on this server"}, status_code=404)
    vectors = encoder.embed([t[:4_000] for t in body.texts], body.query)
    return JSONResponse({"vectors": [[round(float(v), 6) for v in row] for row in vectors], "backend": encoder.backend})


def _warm_up() -> None:
    """Load the retriever and the detector once, so the first farmer's request doesn't pay for it."""
    dialect_encoder()
    if detector_installed():
        from PIL import Image
        local_detect(GradeCropRequest(crop=GradeableCrop.CARDINAL_POTATO, image_base64="x"), Image.new("RGB", (320, 240)))
