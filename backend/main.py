"""KrishiNexus OS backend — FastAPI entrypoint (Step 1: MCP foundation).

Endpoints
---------
GET    /mcp/servers                  The 3 MCP servers, transports and endpoints
GET    /mcp/tools                    All 14 tools with JSON Schema input/output contracts
POST   /mcp/call                     JSON-RPC 2.0 gateway (tools/call, tools/list, initialize, ping)
POST   /mcp                          Same gateway at the conventional Streamable HTTP path
POST   /mcp/servers/{server_name}    Per-server JSON-RPC 2.0 endpoint (JSON or SSE response)
POST   /mcp/simulate-anomaly         Inject a cold-chamber power cut or haor flash flood (live demo)
GET    /mcp/anomalies                Active injected anomalies
DELETE /mcp/anomalies[/{id}]         Clear injected anomalies
POST   /rag/query                    HyDE dialect rewrite + hybrid retrieval + GraphRAG + CRAG
POST   /rag/graph-traverse           Multi-hop Upazila -> Crop -> ColdStorage -> Corridor -> Market paths
GET    /rag/stats                    Index, graph and pgvector schema
POST   /optimization/compress        LLMLingua-2-style compression, dedup and provider cache payloads
GET    /optimization/route           Cheap-to-reasoning model routing decision
POST   /guardrails/verify            PII scrub + dPi financial and agronomic circuit-breakers
POST   /agents/orchestrate           LangGraph supervisor over the 4 specialist agents
WS     /ws/agent-trace               Live agent trace stream (optional ?session_id=...)
GET    /agents/trace-history         Recent trace events (optional ?session_id=...)
GET    /prompts/registry             Versioned XML prompts, DSPy-style optimisation scores and diffs
GET    /automation/truck-pools       Durable 5-ton union truck pools
POST   /automation/truck-pools/join  Add a micro-lot to a pool (auto-dispatch + escrow at 5,000 kg)
POST   /automation/truck-pools/reset Re-seed the demo pools (admin)
POST   /automation/truck-pools/{pool_id}/transit-check  A truck's temperature reading; reroutes when shelf life is at risk
POST   /automation/n8n/daily-dam-sync          6:00 AM DAM price sync job
POST   /automation/n8n/hourly-sar-flood-check  Hourly Sentinel-1 haor flood job
GET    /automation/n8n/workflows     Importable n8n workflow JSON
POST   /edge/voice-interact          Bangla dialect voice -> PII scrub -> 4 agents (or offline) -> SSML reply
GET    /edge/voice-presets           Five recorded rural farmer requests
POST   /edge/grade-crop              Optical grading with bounding boxes + signed certificate
POST   /edge/verify-certificate      Re-verify a Digital Quality Certificate
GET    /edge/local-models            Ollama / llama.cpp / vLLM runtimes, Q4_K_M telemetry, LoRA registry
POST   /edge/local-inference         On-device generation (live runtime or offline-blackout fallback)
GET    /edge/lora-dataset            SFT examples of the deployed krishi-bangla model (json or jsonl)
GET    /market/bids                  Buyer bids for a lot, best net payout first (modelled)
POST   /market/bids/lock             Lock a bid in one tap: simulated bKash/Nagad/Rocket/Upay escrow
GET    /evals/metrics                Measured RAGAS-style metrics, MCP schema validity, PII recall
GET    /evals/holdout               Frozen 66-probe blind retrieval test (cached 10 min)
POST   /evals/run-regression         Seeded 5-category regression suite (20 per category = 100 cases)
GET    /auth/demo-users              Demo accounts for the quick-login screen (auth.py)
POST   /auth/register                Sign up with KYC (national ID, phone, wallet kept as HMAC digests + masks)
POST   /auth/login                   Quick login by account id -> signed session token (no password: demo)
GET    /auth/me                      The account behind a Bearer token
*      /auth/admin/...               Admin only: accounts (list, create, update, delete, reset), escrow list, feedback, overview counts
POST   /feedback                     Was this advice useful? (comment PII-scrubbed; feedback.py)
*      /market/lots, /market/deliveries  Direct marketplace: lots, buyer bids, accept -> escrow, driver delivery and truck
                                     location (marketplace.py)
GET    /market/stream, /market/events    Live market events: server-sent events, or a poll for clients that can't stream

Run:  uvicorn main:app --reload --port 8000
"""

from __future__ import annotations

import asyncio
import base64
import binascii
import io
import json
import logging
import re
import threading
import time
import warnings
import weakref
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from typing import Annotated, Any, Literal

from fastapi import Body, Depends, FastAPI, HTTPException, Query, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

import auth
import feedback
import marketplace
from agents.state import AgentTraceEvent
from agents.supervisor import (
    OrchestrateRequest,
    OrchestrateResponse,
    VoiceInteractRequest,
    VoiceInteractResponse,
    orchestrate,
    voice_interact,
)
from agents.tracing import BROADCASTER
from automation.workflows import (
    N8N_HANDLERS,
    TRUCK_POOLS,
    DamSyncReport,
    JoinPoolRequest,
    JoinPoolResult,
    OverflowPoolsFull,
    PoolView,
    SarFloodCheckRequest,
    SarFloodReport,
)
from config import MODEL_ROUTER, RoutingDecision, TaskType, now_bdt, settings
from edge_node.bangla_voice import VOICE_PRESETS, VoicePreset, speech_to_text_available
from edge_node.model_status import model_status, warm
from edge_node.online_tts import SpeechUnavailable, bangla_speech
from evals.holdout_probe import HoldoutReport, get_holdout_report
from evals.regression_suite import CATEGORY_RUNNERS, EVALUATION_ENGINE, RagasReport, RegressionReport, RegressionRequest
from edge_node.ollama_local import (
    EDGE_ENGINE,
    LocalInferenceRequest,
    LocalInferenceResult,
    LocalModelsReport,
    SftExample,
    build_sft_dataset,
    local_models_report,
)
from edge_node.optical_grader import (
    OPTICAL_GRADER,
    CertificateVerification,
    GradeCropRequest,
    GradeCropResult,
    VerifyCertificateRequest,
)
from prompts.prompt_registry import PROMPT_REGISTRY, RegistryListing
from guardrails.financial_circuit import CIRCUIT_BREAKER, ArbitrageCheckInput
from guardrails.pii_scrubber import PII_SCRUBBER
from mcp_servers import registry
from mcp_servers.anomaly_state import ANOMALIES
from mcp_servers.base import JsonRpcDispatcher, ToolExecutionError, parse_error_response
from optimization.token_compressor import TOKEN_OPTIMIZER
from market_bids import ESCROWS, BidBoard, EscrowReceipt, LockBidRequest, bid_board
from price_monitor import PriceMonitorReport, price_monitor
from rag.crag_pipeline import CRAG_PIPELINE, RagQueryResult
from rag.graph_rag import GraphTraversalResult, get_graph
from rag.hybrid_retriever import PGVECTOR_SCHEMA, get_retriever
from schemas.answer_models import ModelStatusReport
from schemas.api_models import (
    CompressRequest,
    CompressResponse,
    GraphTraverseRequest,
    GuardrailVerifyRequest,
    GuardrailVerifyResponse,
    RagQueryRequest,
)
from schemas.mcp_models import (
    ActiveAnomalyView,
    Crop,
    Grade,
    JsonRpcRequest,
    JsonRpcResponse,
    McpServerDescriptor,
    McpToolsListing,
    SimulateAnomalyRequest,
    SimulateAnomalyResponse,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await registry.shutdown()


app = FastAPI(
    title="KrishiNexus OS — MCP Backend",
    version=settings.app_version,
    description=(
        "Edge-to-cloud multi-agent agricultural OS for Bangladesh. Step 1 exposes three custom "
        "Model Context Protocol servers (14 strictly-typed tools) over JSON-RPC 2.0."
    ),
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Mcp-Protocol-Version"],
)
app.include_router(auth.router)
app.include_router(auth.admin)
app.include_router(feedback.router)
app.include_router(feedback.admin)
app.include_router(marketplace.router)

_RPC_EXAMPLES: dict[str, dict[str, Any]] = {
    "syndicate_anomaly": {
        "summary": "Green Chili markup: Bogura grower -> Karwan Bazar retail",
        "value": {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {
                "name": "detect_syndicate_markup_anomaly",
                "arguments": {"crop": "Green Chili", "upazila": "Bogura", "retail_hub": "Dhaka Karwan Bazar"},
            },
        },
    },
    "sunamganj_weather": {
        "summary": "Live weather in Sunamganj",
        "value": {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": "get_current_weather", "arguments": {"latitude": 25.0658, "longitude": 91.3950}},
        },
    },
    "cold_storage_quota": {
        "summary": "Open smallholder cold-storage quota near Munshiganj",
        "value": {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "query_cold_storage_quota",
                "arguments": {"district": "Munshiganj", "radius_km": 60, "tons_needed": 250},
            },
        },
    },
    "tools_list": {
        "summary": "MCP tool discovery",
        "value": {"jsonrpc": "2.0", "id": 4, "method": "tools/list"},
    },
}
_RPC_OPENAPI: dict[str, Any] = {
    "requestBody": {
        "required": True,
        "content": {"application/json": {"schema": JsonRpcRequest.model_json_schema(), "examples": _RPC_EXAMPLES}},
    }
}


# The CPU-heavy open jobs (evaluation runs and the DAM sync: 9 to 28 CPU-seconds each on a laptop core; the hosted demo
# has a tenth of one CPU) stay inside a fixed budget whatever visitors send:
# - callers of one job (one key) share the run in progress, and a successful result is reused for `fresh_s` after the
#   run FINISHED (each report carries its own timestamp);
# - one heavy run at a time on the node, and after a run that took T seconds the next waits another T * HEAVY_REST_RATIO
#   seconds, so together they use at most half the CPU;
# - at most HEAVY_PENDING_MAX different runs running or queued: past that a caller gets its key's last result, however
#   old, or a 503;
# - failed results, and results that finished over _KEEP_S ago, are dropped, so the table stays small.
HEAVY_PENDING_MAX, HEAVY_REST_RATIO, _KEEP_S = 3, 1.0, 3_600.0
_RUNS: dict[str, tuple[asyncio.Future[Any], list[float]]] = {}  # key -> (run, [monotonic time it finished])
_HEAVY_LOCKS: weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Lock] = weakref.WeakKeyDictionary()


async def _heavy(compute: Callable[[], Awaitable[Any]], finished: list[float]) -> Any:
    loop = asyncio.get_running_loop()
    lock = _HEAVY_LOCKS.setdefault(loop, asyncio.Lock())  # one per event loop: each test-client session has its own
    await lock.acquire()
    started = time.monotonic()
    try:
        return await compute()
    finally:
        finished.append(time.monotonic())
        loop.call_later((finished[0] - started) * HEAVY_REST_RATIO, lock.release)


async def _single_flight(key: str, fresh_s: float, compute: Callable[[], Awaitable[Any]]) -> Any:
    loop, now = asyncio.get_running_loop(), time.monotonic()
    for other, (run, finished) in list(_RUNS.items()):
        if run.get_loop() is not loop or (run.done() and (
                run.cancelled() or run.exception() is not None or now - finished[0] > _KEEP_S)):
            del _RUNS[other]
    entry = _RUNS.get(key)  # still here: running, or finished with a result
    if entry is not None and (not entry[0].done() or now - entry[1][0] < fresh_s):
        return await asyncio.shield(entry[0])  # a caller that hangs up doesn't cancel the run the others wait for
    if sum(not run.done() for run, _ in _RUNS.values()) >= HEAVY_PENDING_MAX:
        if entry is not None:
            return entry[0].result()
        raise HTTPException(status_code=503, detail="This node is busy with other evaluation runs; try again in a minute.",
                            headers={"Retry-After": "60"})
    finished: list[float] = []
    run = asyncio.ensure_future(_heavy(compute, finished))
    _RUNS[key] = (run, finished)
    return await asyncio.shield(run)


async def _serve_jsonrpc(request: Request, dispatcher: JsonRpcDispatcher) -> Response:
    """Decode the raw body so malformed JSON yields a JSON-RPC -32700 error rather than HTTP 422."""
    try:
        payload = json.loads(await request.body())
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        return JSONResponse(parse_error_response(str(exc)))
    reply = await dispatcher.dispatch(payload)
    if reply is None:
        return Response(status_code=202)
    headers = {"Mcp-Protocol-Version": settings.mcp_protocol_version}
    accept = request.headers.get("accept", "")
    if "text/event-stream" in accept and "application/json" not in accept:
        event = f"event: message\ndata: {json.dumps(reply, ensure_ascii=False)}\n\n"
        return StreamingResponse(iter([event]), media_type="text/event-stream", headers={**headers, "Cache-Control": "no-cache"})
    return JSONResponse(reply, headers=headers)


@app.get("/", tags=["meta"])
async def root(request: Request) -> dict[str, Any]:
    base = str(request.base_url).rstrip("/")
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "stage": "Step 6 - complete: MCP, GraphRAG/CRAG, agents, edge node, frontend, evaluation suite",
        "docs": f"{base}/docs",
        "mcp_gateway": f"{base}/mcp",
        "servers": [s.name for s in registry.SERVERS],
        "tool_count": registry.GATEWAY.tool_count,
    }


@app.get("/health", tags=["meta"])
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "time": now_bdt().isoformat(),
        "mcp_servers": len(registry.SERVERS),
        "tools": registry.GATEWAY.tool_count,
        "active_anomalies": len(ANOMALIES.active()),
        "speech_to_text": speech_to_text_available(),
    }


@app.get("/mcp/servers", response_model=list[McpServerDescriptor], tags=["mcp"])
async def list_mcp_servers(request: Request) -> list[McpServerDescriptor]:
    return registry.server_descriptors(str(request.base_url).rstrip("/"))


@app.get("/mcp/tools", response_model=McpToolsListing, tags=["mcp"])
async def list_mcp_tools(
    server: Annotated[str | None, Query(description="Filter by server name, e.g. 'dam-market-mcp'.")] = None,
) -> McpToolsListing:
    if server is not None and server not in registry.SERVERS_BY_NAME:
        raise HTTPException(status_code=404, detail=f"Unknown MCP server '{server}'.")
    return registry.tools_listing(server)


@app.post("/mcp/call", response_model=JsonRpcResponse, tags=["mcp"], openapi_extra=_RPC_OPENAPI)
async def mcp_call(request: Request) -> Response:
    return await _serve_jsonrpc(request, registry.GATEWAY)


@app.post("/mcp", response_model=JsonRpcResponse, tags=["mcp"], openapi_extra=_RPC_OPENAPI)
async def mcp_gateway(request: Request) -> Response:
    return await _serve_jsonrpc(request, registry.GATEWAY)


@app.post("/mcp/servers/{server_name}", response_model=JsonRpcResponse, tags=["mcp"], openapi_extra=_RPC_OPENAPI)
async def mcp_server_endpoint(server_name: str, request: Request) -> Response:
    dispatcher = registry.SERVER_DISPATCHERS.get(server_name)
    if dispatcher is None:
        raise HTTPException(status_code=404, detail=f"Unknown MCP server '{server_name}'.")
    return await _serve_jsonrpc(request, dispatcher)


@app.post("/mcp/simulate-anomaly", response_model=SimulateAnomalyResponse, tags=["demo"])
async def simulate_anomaly(
    body: Annotated[
        SimulateAnomalyRequest,
        Body(
            openapi_examples={
                "power_cut": {
                    "summary": "Cold-chamber power cut, generator failed 2 h ago",
                    "value": {"anomaly_type": "cold_chamber_power_cut", "facility_id": "BCSA-MUN-01", "chamber_id": "CH-03"},
                },
                "flash_flood": {
                    "summary": "Sunamganj flash flood (April Boro scenario)",
                    "value": {"anomaly_type": "haor_flash_flood", "upazila": "Tahirpur", "upstream_rainfall_72h_mm": 320},
                },
            }
        ),
    ],
) -> SimulateAnomalyResponse:
    try:
        return await registry.simulate_anomaly(body)
    except ToolExecutionError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/mcp/anomalies", response_model=list[ActiveAnomalyView], tags=["demo"])
async def list_anomalies() -> list[ActiveAnomalyView]:
    return [registry.anomaly_view(a) for a in ANOMALIES.active()]


@app.delete("/mcp/anomalies/{anomaly_id}", tags=["demo"])
async def clear_anomaly(anomaly_id: str) -> dict[str, Any]:
    if not ANOMALIES.clear(anomaly_id):
        raise HTTPException(status_code=404, detail=f"No active anomaly '{anomaly_id}'.")
    return {"cleared": anomaly_id}


@app.delete("/mcp/anomalies", tags=["demo"])
async def clear_all_anomalies() -> dict[str, Any]:
    return {"cleared": ANOMALIES.clear_all()}


# ---------------------------------------------------------------------------
# Step 2: RAG, optimisation and guardrail endpoints
# ---------------------------------------------------------------------------


@app.post("/rag/query", response_model=RagQueryResult, tags=["rag"])
async def rag_query(
    body: Annotated[
        RagQueryRequest,
        Body(openapi_examples={"munshiganj_potato": {
            "summary": "Bangla: storage temperature + syndicate-free selling (Munshiganj)",
            "value": {"query": "মুন্সিগঞ্জে কার্ডিনাল আলু কোল্ড স্টোরেজে কত তাপমাত্রায় রাখলে পচবে না এবং সিন্ডিকেট ছাড়া কোথায় বেচব?",
                      "district": "Munshiganj", "crop": "Cardinal Potato"},
        }, "rangpuri": {
            "summary": "Rangpuri dialect: where to sell potatoes",
            "value": {"query": "বাহে, মুই কাইল আলু কোনঠে বেচমু? ফড়িয়া দাম কম দেয়"},
        }}),
    ],
) -> RagQueryResult:
    return await CRAG_PIPELINE.run(body.query, body.district, body.crop, body.top_k)


@app.post("/rag/graph-traverse", response_model=GraphTraversalResult, tags=["rag"])
async def rag_graph_traverse(
    body: Annotated[
        GraphTraverseRequest,
        Body(openapi_examples={"tongibari": {"summary": "Tongibari potato supply paths",
                                             "value": {"start": "Tongibari", "crop": "Cardinal Potato", "max_paths": 5}}}),
    ],
) -> GraphTraversalResult:
    try:
        return get_graph().traverse(body.start, body.crop, body.max_paths)
    except ToolExecutionError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/rag/stats", tags=["rag"])
async def rag_stats() -> dict[str, Any]:
    return {"retriever": get_retriever().stats, "graph": get_graph().stats(), "pgvector_schema": PGVECTOR_SCHEMA}


MAX_DEDUP_CHUNKS = 1_000  # deduplication compares each chunk with every kept one: 4,000 took 5 s on a laptop core


@app.post("/optimization/compress", response_model=CompressResponse, tags=["optimization"])
def optimization_compress(body: CompressRequest) -> CompressResponse:  # sync: the CPU work runs in a worker thread
    chunks = body.chunks or [s for s in re.split(r"(?<=[.!?।])\s+", body.raw_context) if s.strip()]
    if len(chunks) > MAX_DEDUP_CHUNKS:
        raise HTTPException(status_code=422, detail=f"{len(chunks):,} chunks or sentences to deduplicate; at most "
                                                    f"{MAX_DEDUP_CHUNKS:,} per request.")
    compression = TOKEN_OPTIMIZER.compress_prompt_llmlingua(body.raw_context, body.target_ratio)
    return CompressResponse(
        compression=compression,
        deduplication=TOKEN_OPTIMIZER.deduplicate_semantic_chunks(chunks, body.similarity_threshold),
        cache=TOKEN_OPTIMIZER.build_cached_messages(body.system_prompt, compression.compressed_text, body.user_query),
        routing=MODEL_ROUTER.route_query(TaskType.RAG_ANSWER, min(1.0, compression.compressed_tokens / 4_000)),
    )


@app.get("/optimization/route", response_model=RoutingDecision, tags=["optimization"])
async def optimization_route(
    task_type: TaskType,
    complexity: Annotated[float, Query(ge=0, le=1)] = 0.5,
    offline: bool = False,
) -> RoutingDecision:
    return MODEL_ROUTER.route_query(task_type, complexity, offline)


_ARBITRAGE_FIELDS = (
    "crop", "quantity_kg", "spot_price_bdt", "expected_future_price_bdt", "storage_tariff_bdt",
    "handling_cost_bdt", "lambda_rot",
)


@app.post("/guardrails/verify", response_model=GuardrailVerifyResponse, tags=["guardrails"])
async def guardrails_verify(body: GuardrailVerifyRequest) -> GuardrailVerifyResponse:
    pii = PII_SCRUBBER.scrub(body.raw_text) if body.raw_text else None
    missing = [name for name in _ARBITRAGE_FIELDS if getattr(body, name) is None]
    arbitrage = None
    if not missing:
        try:
            arbitrage = CIRCUIT_BREAKER.validate_arbitrage_recommendation(
                ArbitrageCheckInput(**body.model_dump(include={*_ARBITRAGE_FIELDS, "transport_to_storage_bdt",
                                                             "transport_to_market_bdt", "district", "holding_months",
                                                             "proposed_action"}))
            )
        except ToolExecutionError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
    agronomic = CIRCUIT_BREAKER.validate_agronomic_dosage(body.pesticide) if body.pesticide else None
    tripped = [
        label for label, hit in (
            ("FINANCIAL_CIRCUIT_BREAKER", arbitrage is not None and arbitrage.circuit_tripped),
            ("AGRONOMIC_CIRCUIT_BREAKER", agronomic is not None and agronomic.circuit_tripped),
        ) if hit
    ]
    return GuardrailVerifyResponse(
        overall_verdict="BLOCKED" if tripped else "PASS",
        tripped=tripped,
        pii=pii,
        arbitrage=arbitrage,
        arbitrage_missing_fields=missing if len(missing) < len(_ARBITRAGE_FIELDS) else [],
        agronomic=agronomic,
    )


# ---------------------------------------------------------------------------
# Step 3: multi-agent orchestration, live trace, prompts and automation
# ---------------------------------------------------------------------------

_ORCHESTRATE_EXAMPLE = {
    "farmer_id": "FARM-BOG-104",
    "raw_query_bangla": "আমার নাম রহিম, ফোন 01711223344। আমার কাছে ৪০০ কেজি কার্ডিনাল আলু আছে। ফড়িয়া ১১ টাকা কেজি দাম বলছে। "
                        "আজ বিক্রি করব নাকি কোল্ড স্টোরেজে রাখব?",
    "district": "Bogura",
    "upazila": "Shibganj",
    "crop": "Cardinal Potato",
    "quantity_kg": 400,
}


@app.post("/agents/orchestrate", response_model=OrchestrateResponse, tags=["agents"])
async def agents_orchestrate(
    body: Annotated[OrchestrateRequest, Body(openapi_examples={"bogura_potato": {
        "summary": "Bogura farmer offered Tk 11/kg by a Faria", "value": _ORCHESTRATE_EXAMPLE}})],
) -> OrchestrateResponse:
    try:
        return await orchestrate(body)
    except ToolExecutionError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.websocket("/ws/agent-trace")
async def ws_agent_trace(websocket: WebSocket, session_id: str | None = None) -> None:
    await websocket.accept()
    await websocket.send_json({"type": "hello", "session_filter": session_id,
                               "replay": [e.model_dump(mode="json") for e in BROADCASTER.history(session_id, 200)]})
    BROADCASTER.subscribe(websocket, session_id)
    try:
        while True:
            message = await websocket.receive_text()
            if message.strip().lower() == "ping":
                await websocket.send_json({"type": "pong", "time": now_bdt().isoformat()})
    except WebSocketDisconnect:
        logging.getLogger("krishinexus.ws").info("Trace subscriber disconnected (session filter: %s)", session_id)
    finally:
        BROADCASTER.unsubscribe(websocket)


@app.get("/agents/trace-history", response_model=list[AgentTraceEvent], tags=["agents"])
async def agents_trace_history(session_id: str | None = None,
                               limit: Annotated[int, Query(ge=1, le=2_000)] = 200) -> list[AgentTraceEvent]:
    return BROADCASTER.history(session_id, limit)


@app.get("/prompts/registry", response_model=RegistryListing, tags=["prompts"])
async def prompts_registry(agent: str | None = None, include_xml: bool = True) -> RegistryListing:
    listing = PROMPT_REGISTRY.listing()
    if agent is not None:
        listing.agents = [a for a in listing.agents if a.agent == agent]
        if not listing.agents:
            raise HTTPException(status_code=404, detail=f"Unknown agent '{agent}'. Known: {', '.join(PROMPT_REGISTRY.specs)}.")
    if not include_xml:
        for view in listing.agents:
            view.versions = [v.model_copy(update={"xml": ""}) for v in view.versions]
    return listing


@app.get("/automation/truck-pools", response_model=list[PoolView], tags=["automation"])
async def automation_truck_pools() -> list[PoolView]:
    return await TRUCK_POOLS.list_pools()


@app.post("/automation/truck-pools/join", response_model=JoinPoolResult, tags=["automation"])
async def automation_truck_pools_join(
    body: Annotated[JoinPoolRequest, Body(openapi_examples={"bogura": {"summary": "Fill POOL-BOGURA-01 to 5,000 kg", "value": {
        "cluster_id": "POOL-BOGURA-01", "farmer_id": "FARM-BOG-104", "crop": "Cardinal Potato", "weight_kg": 400, "grade": "Grade-A"}}})],
    user: Annotated[auth.User, Depends(auth.current_user)],
) -> JoinPoolResult:
    auth.own_farmer_id(user, body.farmer_id)
    try:
        return await TRUCK_POOLS.join(body)
    except OverflowPoolsFull as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ToolExecutionError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/automation/truck-pools/{pool_id}/transit-check", response_model=PoolView, tags=["automation"],
          dependencies=[Depends(auth.current_user)])
async def automation_truck_pools_transit_check(
    pool_id: str,
    transit_temp_c: Annotated[float, Body(ge=-5, le=55, description="Produce temperature reported from the truck.")],
    rh_pct: Annotated[float, Body(ge=5, le=100)] = 60.0,
) -> PoolView:
    """Check a dispatched truck against its lot's shelf life at this temperature; reroute it if the lot would arrive
    with under a quarter of its shelf life left."""
    try:
        return await TRUCK_POOLS.transit_check(pool_id, transit_temp_c, rh_pct)
    except ToolExecutionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/automation/truck-pools/reset", response_model=list[PoolView], tags=["automation"],
          dependencies=[Depends(auth.admin_user)])
async def automation_truck_pools_reset() -> list[PoolView]:
    """Admin: re-seed the demo pools, removing every farmer's joined lot (like POST /market/reset)."""
    return TRUCK_POOLS.reset()


@app.post("/automation/n8n/daily-dam-sync", response_model=DamSyncReport, tags=["automation"])
async def automation_daily_dam_sync() -> DamSyncReport:
    """The daily job re-indexes every district's bulletin (about 30 CPU-seconds on a laptop): one run at a time, and a
    call within 30 minutes of the last run finishing returns that run's report (same run_id)."""
    return await _single_flight("daily-dam-sync", 1_800.0, N8N_HANDLERS.daily_dam_sync)


@app.post("/automation/n8n/hourly-sar-flood-check", response_model=SarFloodReport, tags=["automation"])
async def automation_hourly_sar_flood_check(body: SarFloodCheckRequest | None = None) -> SarFloodReport:
    return await N8N_HANDLERS.hourly_sar_flood_check(body or SarFloodCheckRequest())


@app.get("/automation/n8n/workflows", tags=["automation"])
async def automation_n8n_workflows(request: Request) -> list[dict[str, Any]]:
    return N8N_HANDLERS.workflow_definitions(str(request.base_url).rstrip("/"))


# ---------------------------------------------------------------------------
# Step 4: rural edge node
# ---------------------------------------------------------------------------


@app.post("/edge/voice-interact", response_model=VoiceInteractResponse, tags=["edge"])
async def edge_voice_interact(
    body: Annotated[VoiceInteractRequest, Body(openapi_examples={
        "rangpur": {"summary": "Rangpuri potato distress sale (online)", "value": {"preset_id": "rangpur_potato_distress", "offline_mode": False}},
        "haor_offline": {"summary": "Sylheti haor flood question during an internet blackout",
                         "value": {"preset_id": "sunamganj_haor_flood", "offline_mode": True}},
        "typed": {"summary": "Typed Banglish request", "value": {"text": "Bogura theke bolchi, 20 mon alu ache, faria 13 taka dicche",
                                                                  "district": "Bogura", "upazila": "Shibganj"}},
    })],
) -> VoiceInteractResponse:
    try:
        return await voice_interact(body)
    except ToolExecutionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/edge/voice-presets", response_model=list[VoicePreset], tags=["edge"])
async def edge_voice_presets() -> list[VoicePreset]:
    return list(VOICE_PRESETS.values())


@app.post("/edge/grade-crop", response_model=GradeCropResult, tags=["edge"])
async def edge_grade_crop(
    body: Annotated[GradeCropRequest, Body(openapi_examples={"bogura": {"summary": "High-grade Cardinal potato sweep", "value": {
        "crop": "Cardinal Potato", "district": "Bogura", "sample_preset": "high_grade_harvest"}}})],
) -> GradeCropResult:
    try:
        return await asyncio.to_thread(_grade, body)   # the YOLO cascade takes seconds on CPU
    except ToolExecutionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


# A decoded photo costs about 9 bytes a pixel while it is graded (a 12 MP phone photo added 108 MB on a laptop, 24 MP
# 217 MB), and a small PNG can declare 144 MP (157 KB on the wire, 3.7 GB decoded). Two at a time stay inside 512 MB.
MAX_PHOTO_PIXELS = 16_000_000
_PHOTO_GRADES = threading.BoundedSemaphore(2)


def _grade(body: GradeCropRequest) -> GradeCropResult:
    from PIL import Image

    if body.image_base64:
        data = body.image_base64.split(",", 1)[1] if body.image_base64.startswith("data:") else body.image_base64
        try:
            with warnings.catch_warnings():  # PIL only warns below 2 x its own limit; the size is checked here instead
                warnings.simplefilter("ignore", Image.DecompressionBombWarning)
                width, height = Image.open(io.BytesIO(base64.b64decode(data, validate=True))).size  # the header only
            pixels = width * height
        except Image.DecompressionBombError:
            pixels = 2 * Image.MAX_IMAGE_PIXELS + 1  # PIL refuses to open it at all
        except (binascii.Error, ValueError, OSError):
            pixels = 0  # not a readable image: the grader says why
        if pixels > MAX_PHOTO_PIXELS:
            raise ToolExecutionError(f"The photo is {pixels / 1e6:.0f} megapixels; this node grades photos up to "
                                     f"{MAX_PHOTO_PIXELS // 1_000_000} MP. Use the camera's standard setting or send a "
                                     "smaller copy.")
    with _PHOTO_GRADES:
        return OPTICAL_GRADER.grade(body)


@app.post("/edge/verify-certificate", response_model=CertificateVerification, tags=["edge"])
async def edge_verify_certificate(body: VerifyCertificateRequest) -> CertificateVerification:
    certificate = body.certificate or OPTICAL_GRADER.lookup(body.cert_id or "")
    if certificate is None:
        raise HTTPException(status_code=404, detail=f"No certificate '{body.cert_id}' was issued by this node.")
    return OPTICAL_GRADER.verify(certificate)


class SpeechRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=1_500, description="Bangla text to read aloud (personal details are scrubbed first).")


@app.post("/edge/tts", tags=["edge"], response_class=Response, responses={200: {"content": {"audio/mpeg": {}}}})
async def edge_tts(body: SpeechRequest) -> Response:
    """Online Bangla voice (MP3) for browsers without one; see edge_node/online_tts.py for what leaves the node."""
    try:
        audio = await bangla_speech(body.text)
    except SpeechUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:  # the online service is down, slow or unreachable (an offline kiosk)
        raise HTTPException(status_code=502, detail=f"The online Bangla voice did not answer ({type(exc).__name__}).") from exc
    return Response(content=audio, media_type="audio/mpeg", headers={"Cache-Control": "private, max-age=3600"})


@app.get("/market/bids", response_model=BidBoard, tags=["market"])
async def market_bids(crop: Crop, district: str, weight_kg: Annotated[float, Query(gt=0, le=100_000)],
                      grade: Grade = Grade.A) -> BidBoard:
    """Buyer bids for a lot (supermarket DCs, arats, agro-processors, WFP centres), best net payout after transport first."""
    try:
        return await bid_board(crop, district, weight_kg, grade)
    except ToolExecutionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/market/bids/lock", response_model=EscrowReceipt, tags=["market"])
async def market_bids_lock(body: LockBidRequest, request: Request, user: Annotated[auth.User, Depends(auth.current_user)]) -> EscrowReceipt:
    """Lock a bid in one tap: the node recomputes it and opens a simulated wallet escrow (bKash, Nagad, Rocket or Upay)
    for its net payout. Needs a session; a farmer's own session can lock only for its own farmer ID, and a farmer who
    signed up is paid only into the wallet they registered (409)."""
    auth.own_farmer_id(user, body.farmer_id)
    auth.own_payout_wallet(user, body.farmer_id, body.wallet, body.wallet_number)
    try:
        return await ESCROWS.lock(body, auth.visitor_address(request))
    except ToolExecutionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/market/price-monitor", response_model=PriceMonitorReport, tags=["market"])
async def market_price_monitor(division: str = "Dhaka") -> PriceMonitorReport:
    """WFP staple prices, krishi-price-v1 forecasts beside their measured test score, and Dhaka margin flags."""
    try:
        return price_monitor(division)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/edge/local-models", response_model=LocalModelsReport, tags=["edge"])
async def edge_local_models(hardware_profile: str = "union-kiosk-cpu") -> LocalModelsReport:
    try:
        return await local_models_report(hardware_profile)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/edge/local-inference", response_model=LocalInferenceResult, tags=["edge"])
async def edge_local_inference(
    body: Annotated[LocalInferenceRequest, Body(openapi_examples={"blackout": {"summary": "Offline blackout, DeepSeek arbitrage", "value": {
        "prompt": "মুন্সিগঞ্জে ৫০ মণ আলু, ফড়িয়া ১০ টাকা কেজি দিচ্ছে, হিমাগারে রাখব?", "model_name": "deepseek-r1-7b",
        "simulate_offline_blackout": True}}})],
) -> LocalInferenceResult:
    try:
        return await EDGE_ENGINE.run_local_inference(body)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/edge/model-status", response_model=ModelStatusReport, tags=["edge"])
async def edge_model_status() -> ModelStatusReport:
    """The trained models behind this node and whether each can answer right now."""
    return await model_status()


@app.post("/edge/warm", status_code=202, tags=["edge"])
async def edge_warm() -> dict[str, str]:
    """Ask sleeping model servers to start (they scale to zero); returns at once. A page a person opens calls this."""
    return await warm()


@app.get("/edge/lora-dataset", tags=["edge"], response_model=None)
async def edge_lora_dataset(
    category: str | None = None,
    split: Literal["train", "val", "test"] | None = None,
    limit: Annotated[int, Query(ge=1, le=3_200)] = 20,
    format: Literal["json", "jsonl"] = "json",
) -> list[SftExample] | PlainTextResponse:
    rows = [e for e in build_sft_dataset() if (category is None or e.category == category) and (split is None or e.split == split)]
    rows = rows[:limit]
    if format == "jsonl":
        return PlainTextResponse("\n".join(json.dumps(e.model_dump(), ensure_ascii=False) for e in rows),
                                 media_type="application/jsonl; charset=utf-8")
    return rows


# ---------------------------------------------------------------------------
# Step 6: evaluation
# ---------------------------------------------------------------------------


@app.get("/evals/metrics", response_model=RagasReport, tags=["evals"])
async def evals_metrics(refresh: bool = False) -> RagasReport:
    """Measured RAGAS-style retrieval metrics, MCP schema validity and PII recall (cached an hour; `refresh` recomputes
    when the last run finished over 30 minutes ago, one heavy run at a time; `generated_at` says when)."""
    return await _single_flight("metrics", 1_800.0 if refresh else 3_600.0,
                                lambda: EVALUATION_ENGINE.get_ragas_metrics(max_age_s=0.0))


@app.get("/evals/holdout", response_model=HoldoutReport, tags=["evals"])
async def evals_holdout(refresh: bool = False) -> HoldoutReport:
    """The frozen 66-probe blind retrieval test, computed live (cached an hour; `refresh` recomputes when the last run
    finished over 30 minutes ago, one heavy run at a time; `generated_at` says when). Never tune rules against it."""
    return await _single_flight("holdout", 1_800.0 if refresh else 3_600.0, lambda: get_holdout_report(max_age_s=0.0))


@app.post("/evals/run-regression", response_model=RegressionReport, tags=["evals"])
async def evals_run_regression(body: RegressionRequest | None = None) -> RegressionReport:
    """Run the seeded regression suite: `sample_size` cases in each of the five categories (20 -> 100 cases). The
    landing page runs it for every visitor and it injects test anomalies into the live store while it runs, so it is
    one of the heavy runs (see _single_flight) and a result is reused for 5 minutes (`started_at` says when it ran)."""
    request = body or RegressionRequest()
    # Normalised, so a padded or reordered list is the same run: at most 20 sizes x 32 subsets of keys.
    categories = None if request.categories is None else sorted(set(request.categories))
    unknown = set(categories or []) - set(CATEGORY_RUNNERS)
    if unknown:
        raise HTTPException(status_code=422, detail=f"Unknown categories {sorted(unknown)}; choose from {list(CATEGORY_RUNNERS)}.")
    key = f"regression|{request.sample_size}|{'*' if categories is None else ','.join(categories)}"
    return await _single_flight(key, 300.0, lambda: EVALUATION_ENGINE.run_regression_suite(request.sample_size, categories))
