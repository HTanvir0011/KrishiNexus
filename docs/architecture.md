# KrishiNexus OS: architecture contract

> Read this file before touching code. It is the stable contract for everyone working on the repository: architecture,
> directory tree, API contracts, formulas and dataset constants. Dated changes go in `CHANGELOG.md`.

International AI Builders Congress 2026 · Track: **AgriSphere AI → FarmMarket** · Showcase: 26 December 2026, Daffodil International University.

---

## 1. Mission

KrishiNexus OS is an edge-to-cloud multi-agent agricultural operating system for Bangladeshi smallholders. A farmer
speaks in their own dialect (or scans a crop); four agents grade the lot, expose the middleman markup, price cold
storage against a pooled truck sale with the ΔΠ equation, clear 72-hour flood risk and underwrite credit, then
answer in spoken Bangla, online or offline at a union kiosk. It targets three failures:

1. **5-tier syndicate** (Faria → Bepari → Aratdar → Paiker → Retailer) inflating retail prices up to 116%.
2. **Cold-storage quota capture** (77.32% held by traders and plant owners) forcing below-cost distress sales.
3. **Cloud-blinded haor flash floods** destroying Boro rice before harvest.

---

## 2. Non-negotiable engineering rules

- **Zero placeholders.** No `TODO`, `pass`, `// implement later` or empty stubs. Every function has complete
  deterministic logic, real calculations and Bangladeshi fallback data, so the system runs without paid API keys,
  internet or a GPU. (`except ...: pass` is also banned — log or handle instead.)
- **Strict typing.** Backend: Python 3.12+ (venv runs 3.14), FastAPI, Pydantic v2 `BaseModel` / `Field` for every
  schema, tool contract and agent state. Frontend: TypeScript `strict: true`, React, Tailwind, lucide-react, pure Three.js.
- **Authentic Bangladesh seed data.** Real districts, upazilas, crops and BDT (Tk) prices modelled on DAM
  (`market.dam.gov.bd`), BCSA, BARI, BAU, BRRI, DAE, CPD, FFWC and WFP benchmarks (section 7).
- **Integrity rules (established Steps 4–6, do not regress):**
  - Never hard-code evaluation results. Metrics are computed from labelled data; brief targets are shown *beside*
    measured values (`evals/regression_suite.py: TARGETS`).
  - Label simulated or modelled output as such: `inference_backend` (`simulated-video-sweep` / `classical-cv` /
    `ultralytics-yolo`), `telemetry_source` (`measured` / `modelled`), `data_source` (`OPEN_METEO_LIVE` /
    `CLIMATOLOGY_FALLBACK`), offline certificates prefixed `OFFLINE-PREVIEW`.
  - Brief figures with no primary source in the repo are shown as "cited in brief", never as computed results.
  - Untrained artefacts stay labelled untrained: the LoRA adapter's `status` (`lora_adapter_spec`) is
    `dataset_ready_not_trained` until real weights sit in `backend/models/lora/<adapter>/`, and its scores appear only
    from the installed `eval_report.json` and `gguf_eval_report.json`.
- **Verify before advancing.** Each phase ends with live endpoint and browser checks, recorded in `CHANGELOG.md`.

---

## 3. Runtime and ports

| Component | Command (from repo root) | Port / route |
|---|---|---|
| Backend (FastAPI) | `cd backend && .venv/Scripts/python -m uvicorn main:app --port 8000` | `http://localhost:8000`, OpenAPI at `/docs` |
| Mobile app (Flutter, Android/iOS) | `cd mobile && flutter run` · `flutter build apk --release` | talks to `https://tanvir.health` unless `--dart-define=API_BASE=...` or Me → Server says otherwise; see `mobile/README.md` |
| Frontend (Vite) | `npm --prefix frontend run dev` | `http://localhost:5173`: overview `/`, live OS `/os` (`/os/farmer`, `/os/buyer`, `/os/driver`, `/os/coop`, `/os/store`, `/os/bank`), whitepaper `/docs` |
| Live agent trace | WebSocket | `ws://localhost:8000/ws/agent-trace?session_id=...` (proxied as `/ws`) |
| MCP stdio servers | `cd backend && python -m mcp_servers.<server_module>` | newline-delimited JSON-RPC on stdin/stdout |
| Local LLM runtimes (optional) | Ollama / llama.cpp / vLLM | `11434` / `8080` / `8001` |
| Full stack in Docker (verified on GitHub Actions) | `docker compose up --build` | same host ports: backend `8000`, frontend (nginx) `5173` |
| + local Ollama | `docker compose --profile local-llm up --build` | `11434`; `ollama-pull` fetches `qwen2.5:7b-instruct-q4_K_M` + `llama3.2:3b-instruct-q4_K_M` (≈6.7 GB) |
| + data services (verified on GitHub Actions) | `docker compose --profile data up --build` | on `127.0.0.1` only: Postgres + pgvector `5432`, Neo4j `7474` / `7687`, n8n `5678`; Redis internal |

Docker layout:
- `backend/Dockerfile`: `python:3.14-slim`, installs the pinned `backend/requirements.lock`, runs as uid 10001, HEALTHCHECK on `GET /health`, named volume `backend-state` at `/app/.state`.
- `frontend/Dockerfile`: `node:24-bookworm-slim` build stage, then `nginx:1.28-alpine`.
- `frontend/nginx.conf` mirrors the Vite proxy (same prefix list plus `openapi.json`, the `/api/` rewrite and the `/ws/` upgrade) with an SPA fallback (`location /` → `index.html`) that serves `/`, `/os/*` and `/docs`.
- Compose host ports, the Ollama and n8n tags and the data-profile passwords can be overridden in a root `.env` (see `.env.example`); application settings come from `backend/.env` (optional `env_file`).
- `KNX_OLLAMA_HOST` defaults to `http://ollama:11434` in compose; when the profile is off the edge node reports the runtime unreachable and falls back.
- Profile `data` puts the node's own data into real servers. The node keeps its in-process stores and does not read these servers back.
  - `data-seed` (backend image) runs `python -m data_seed /app/.seed` into volume `data-seed`. `backend/Dockerfile` creates `/app/.seed` owned by uid 10001, so the volume is writable.
  - `postgres` (`pgvector/pgvector:pg17`) runs `00-n8n-database.sql` and `10-rag-chunks.sql` (`PGVECTOR_SCHEMA` plus the 19 chunks with the hashing-384 vectors the node indexes) on its first start only; delete volume `pg-data` to re-seed. Its healthcheck uses TCP, so it stays unhealthy while the init scripts run. It mounts the seed volume with `nocopy`: otherwise creating the container copies its image's root-owned `initdb.d` ownership onto the still-empty volume, and `data-seed` cannot write (seen on CI).
  - `neo4j-seed` MERGEs `SupplyChainGraph` (`graph.cypher`: one `KnxNode` uniqueness constraint, nodes and relationships by type) into `neo4j:5-community`. It is idempotent and runs on every start.
  - `n8n-import` imports the two cron workflows of `GET /automation/n8n/workflows` (stable ids, calling `http://backend:8000`) on the first start only. It then switches them on: first `n8n publish:workflow --id=…` for each (n8n 2.x), then `update:workflow --all --active=true` (1.x, which on 2.x exits 0 and does nothing), then a message to switch them on in the editor.
  - `n8n` (main: fires the cron triggers) and `n8n-worker` run in queue mode on `redis:7-alpine` and keep workflows and executions in the Postgres database `n8n`.
  - The DAM sync the cron calls uses DAM-modelled prices, not a live scrape.
  - Verified here: the seed files generate (`python -m data_seed <dir>`); the compose file validates against the official compose-spec schema (draft 2020-12, 0 errors, and a deliberately broken copy fails), with every reference resolved.
- CI: `.github/workflows/docker-smoke.yml` builds and starts the stack on a GitHub-hosted Linux Docker host on pushes that touch `docker-compose.yml`, `backend/`, `frontend/` or the workflow, or by hand.
  - It checks health, the 14 MCP tools, the 100-case regression suite, the nginx proxy and SPA fallback, and that an escrow lock survives `docker compose restart backend`.
  - Then it starts profile `data` and checks that pgvector and Neo4j hold exactly the backend's chunks and graph (`/rag/stats`), that a chunk's nearest neighbour is itself, and that n8n has both workflows switched on. It also reports, without requiring, n8n's import and startup log lines and whether the n8n container reaches the DAM-sync endpoint its workflow calls.
  - Run 43188379771 (2026-11-12): the default stack passed every check. Profile `data` failed: `data-seed` got `PermissionError` writing its volume, fixed by the `nocopy` mount above. Run 43190290880 stopped earlier: regression case COLD-005 (a 122-min outage) stayed in band at that hour, so the suite read 99/100; fixed by the power-cut outage range in §7.2.
  - Run 43192104384 (2026-11-12, commit `af327a3`, Docker 28.0.4, Compose 2.38.2) passed every required check: the default stack, the escrow across a restart, all three seeders exiting 0, pgvector and Neo4j matching the backend's 19 chunks, 194 nodes and 776 edges, and n8n 2.47.5 holding both workflows.
  - Its reported `n8n execute` failed because it ran inside the main n8n container, whose task broker already holds port 5679. The step now runs it in its own container (`docker compose run`).
  - Run 43193046477 (commit `0dba2c9`) passed every required check, but its n8n log showed two things.
    - Both workflows were imported but never switched on: n8n 2.x replaced `update:workflow --all` with `publish:workflow --id`. The import now publishes, and CI requires 2 of 2 switched on.
    - n8n 2.x's CLI cannot execute a workflow that starts on a schedule, so the `n8n execute` check was replaced by a request from the n8n container to the workflow's URL.
  - Run 43202024656 (commit `5bbf0f7`) passed everything. Both workflows were published ("2 published workflows" in n8n's startup log; 2 of 2 active), and the n8n container's POST to the DAM-sync URL returned HTTP 200. Nothing yet shows a workflow firing on its schedule; that needs waiting for the hour.
  - Later runs are in the repository's Actions tab.

Environment (`backend/.env.example`): `KNX_OPEN_METEO_URL`, `KNX_HTTP_TIMEOUT_SECONDS`, `KNX_FORCE_OFFLINE_WEATHER`,
`KNX_RECEIPT_SIGNING_KEY` (HMAC for receipts, certificates, sessions and the KYC digests of self-registered accounts),
`KNX_STATE_DIR` (where `.state` files live; a second local node can use its own, e.g. `backend/.state/node-8030`),
`KNX_CORS_ORIGINS`, `KNX_OLLAMA_HOST`,
`KNX_LLAMACPP_URL`, `KNX_VLLM_URL`; optional model upgrades `KNX_EMBEDDING_MODEL`, `KNX_RERANKER_MODEL`,
`KNX_WHISPER_MODEL` (default `backend/models/whisper/krishi-whisper-bn-v1-ct2-int8`, used when `faster-whisper` is
installed), `KNX_YOLO_WEIGHTS` (a folder holding `roi_best.pt` + `defect_best.pt`; default
`backend/models/yolo/run2`, used when `ultralytics` is installed), `KNX_DIALECT_RETRIEVER` (the dialect retriever's
folder; default `backend/models/retrieval/krishi-dialect-e5-small-v1`, loaded only while `DIALECT_WEIGHT` > 0); LLM keys `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`,
`GEMINI_API_KEY`.
All times are BDT (UTC+06:00, `config.BDT`, `now_bdt()`); no `zoneinfo`/`tzdata` dependency.

Vite proxies `/mcp /rag /edge /agents /automation /guardrails /optimization /prompts /evals /market /health /auth /feedback` and `/ws`
(ws: true) to `KNX_BACKEND_URL` (default `http://localhost:8000`; set it when the backend runs on another port). A new
backend prefix **must** be added to `BACKEND_PREFIXES` in `frontend/vite.config.ts` **and** to the API `location` regex
in `frontend/nginx.conf` **and** to `API_PATH` in `deploy/cloudrun/serve.py`. A new frontend route needs no nginx change. Regenerate `backend/requirements.lock`
(`pip freeze`) after any dependency change.

---

## 4. Directory tree (as built)

```text
KrishiNexus/
├── CHANGELOG.md                        # dated change history
├── README.md · CONTRIBUTING.md · SECURITY.md · LICENSE
├── .github/                            # workflows, ISSUE_TEMPLATE/, PULL_REQUEST_TEMPLATE.md, CODEOWNERS, dependabot.yml
├── docs/architecture.md                # this contract
├── docs/deployment.md                  # hosting on Render or Cloud Run: steps, limits, checks
├── docs/design/mobile.md               # design direction of the Flutter app (Krishi Wallet)
├── docs/field-test-kit.md              # plan for the first study with farmers: consent script, tasks, score sheet, success bar set in advance
├── docs/training-plan.md                # Phase 9: SFT data (prompts v4, v5), training recipe, honest eval design + measured runs (§6)
├── render.yaml                         # Render Blueprint: one free Docker web service (Singapore) from deploy/cloudrun/Dockerfile, stable generated signing key, custom domain tanvir.health
├── .github/workflows/deploy-render.yml    # redeploys the Render service after every push to main via its deploy hook, once the repo secret RENDER_DEPLOY_HOOK is set
├── .github/workflows/keep-demo-awake.yml  # optional: calls the hosted demo's /health every 10 min once the repo variable DEMO_URL is set
├── deploy/cloudrun/                    # hosted demo for Render or Cloud Run: Dockerfile (builds from the repository checkout, listens on $PORT), serve.py (SPA + API on one origin; per-visitor limits for writes, /auth, heavy AI and driver location, IPv6 per /64; 413 above 8 MB for photos and 512 KB otherwise; gzip except the SSE feed; security headers with camera, microphone and geolocation for the site itself), tests/check_serve.py
├── docker-compose.yml                  # backend + frontend; ollama + ollama-pull under profile local-llm; profile data: pgvector, Neo4j, Redis, n8n
├── .env.example                        # compose host ports, KNX_OLLAMA_HOST, OLLAMA_IMAGE_TAG, data-profile ports and passwords
├── .github/workflows/docker-smoke.yml  # CI: builds the images and smoke-tests the default stack and profile data on Linux
├── training/
│   ├── prepare_data.py                 # backend venv, --version 4-7 (default 7): exports train/val/test JSONL, re-asserts no leakage
│   ├── prepare_retrieval_data.py       # merges writer-agent question files into data/retrieval_v1 (train/dev/passages), drops near-copies of the frozen probe
│   ├── score_retrieval_test.py         # scores the fresh blind batch once, without and with the dialect retriever, plus the frozen probe
│   ├── HOW_TO_TRAIN.md                 # per-model runbook (LoRA + YOLO): data, commands, eval targets
│   ├── train_qlora.ipynb               # minimal QLoRA notebook (Colab / local GPU): train + merge
│   ├── kaggle/krishinexus_lora_kaggle.ipynb  # full Kaggle run: train, frozen-test eval vs base + prompt-blind baseline, Q8_0 GGUF scored through Ollama
│   ├── kaggle/KAGGLE_DATASET.md        # Kaggle run guide + paste-ready dataset card with measured limitations
│   ├── runs/kaggle-t4-<date>/          # measured run outputs: eval_report.json, run_manifest.json, training_log.json
│   ├── .venv/                          # Python 3.12 venv reserved for GPU training (empty until the run)
│   └── data/                           # generated JSONL + split_report.json (derived; regenerate any time)
├── backend/
│   ├── requirements.txt                # fastapi uvicorn pydantic httpx numpy python-dotenv websockets networkx langgraph pillow
│   ├── requirements.lock               # exact verified versions (pip freeze) installed by the Docker image
│   ├── Dockerfile · .dockerignore      # python:3.14-slim, non-root, HEALTHCHECK /health
│   ├── .env.example
│   ├── main.py                         # FastAPI app: /mcp /rag /optimization /guardrails /agents /prompts /automation /edge /evals /ws
│   ├── config.py                       # Settings, BDT clock, MODEL_CATALOG, ModelRouter (route_query)
│   ├── schemas/
│   │   ├── mcp_models.py               # 14 tool Input/Output models, JSON-RPC envelopes, anomaly requests
│   │   └── api_models.py               # Step 2 REST request/response models
│   ├── mcp_servers/
│   │   ├── base.py                     # McpServer, ToolSpec, JsonRpcDispatcher, run_stdio, stable_unit, ToolExecutionError
│   │   ├── bd_geo.py                   # districts/upazilas, name resolution, road distance x1.32, bridge tolls
│   │   ├── anomaly_state.py            # ANOMALIES store for judge-injected power cuts / flash floods
│   │   ├── registry.py                 # GATEWAY (14 tools), SERVER_DISPATCHERS, simulate_anomaly
│   │   ├── dam_market_mcp.py           # Server 1 dam-market-mcp (4 tools)
│   │   ├── agri_weather_sar_mcp.py     # Server 2 agri-weather-sar-mcp (6 tools), NETWORK_BLACKOUT ContextVar
│   │   └── coldchain_iot_mcp.py        # Server 3 coldchain-iot-mcp (4 tools), 18 BCSA facilities
│   ├── guardrails/
│   │   ├── pii_scrubber.py             # BanglaPIIScrubber + PIIVault (PII_SCRUBBER); vault entries expire after 24 h (VAULT_TTL_SECONDS)
│   │   └── financial_circuit.py        # FinancialCircuitBreaker: dPi + DAE dosage (CIRCUIT_BREAKER)
│   ├── optimization/token_compressor.py# TokenOptimizer, RollingSummaryMemory, estimate_tokens (TOKEN_OPTIMIZER)
│   ├── rag/
│   │   ├── lexicon.py                  # Bangla/dialect/Banglish concept lexicon, crop & district detection
│   │   ├── knowledge_seed.py           # 18 KnowledgeDoc with contextual headers + 8 GraphRule
│   │   ├── hybrid_retriever.py         # HashingEmbedder(384), SemanticChunker, BM25, RRF, BGEReranker, PGVECTOR_SCHEMA, DIALECT_WEIGHT
│   │   ├── dialect_encoder.py          # krishi-dialect-e5-small-v1: int8 ONNX e5-small via onnxruntime + tokenizers (on: DIALECT_WEIGHT 0.5)
│   │   ├── graph_rag.py                # SupplyChainGraph (NetworkX, Neo4j-compatible Cypher)
│   │   └── crag_pipeline.py            # HyDEDialectRewriter, CorrectiveRAGEvaluator, CragPipeline (CRAG_PIPELINE)
│   ├── prompts/prompt_registry.py      # versioned XML prompts, DSPyPromptOptimizer, decision rules (PROMPT_REGISTRY)
│   ├── agents/
│   │   ├── state.py                    # KrishiAgentState, AgentTraceEvent and agent output models
│   │   ├── tracing.py                  # TraceBroadcaster (BROADCASTER), TraceRecorder
│   │   ├── vision_grading_agent.py     # Agent 1
│   │   ├── syndicate_bypass_agent.py   # Agent 2
│   │   ├── coldchain_arbitrage_agent.py# Agent 3
│   │   ├── climate_credit_agent.py     # Agent 4
│   │   └── supervisor.py               # LangGraph GRAPH, orchestrate(), voice_interact()
│   ├── automation/workflows.py         # TemporalTruckPoolManager (TRUCK_POOLS), N8nWebhookHandlers (N8N_HANDLERS)
│   ├── edge_node/
│   │   ├── bangla_voice.py             # BanglaVoicePipeline (VOICE_PIPELINE), 5 VOICE_PRESETS, SSML
│   │   ├── online_tts.py               # bangla_speech: online Bangla voice (Google Translate TTS, edge-tts fallback), PII-scrubbed, cached
│   │   ├── optical_grader.py           # OpticalCropGrader (OPTICAL_GRADER): YOLO potato cascade, classical CV, sweep; certificates
│   │   ├── ollama_local.py             # LocalEdgeInferenceEngine (EDGE_ENGINE), LoRA spec, SFT dataset (v4, v5), ground_prompt
│   │   ├── sft_wordings.py             # prompts v5: freely worded question banks per task (Bangla, dialects, Banglish, English)
│   │   └── sft_heldout_wordings.json   # 32 test-only wordings written separately (subset ood_wording); never tune against them
│   ├── models/                         # git-ignored Kaggle run outputs: lora/ (adapter, GGUF, Modelfile), yolo/, price/, retrieval/
│   ├── price_monitor.py                # staple price monitor over models/price (krishi-price-v1, docs/training-plan.md §8b)
│   ├── tests/                          # self-checks, run from backend/ as `python -m tests.<name>`: check_auth, check_marketplace, check_privacy, check_grader, check_config, check_voice, check_model_server
│   │                                   #   check_grader: photo grading: produce lots graded, a cluttered scene refused (classical-CV path)
│   ├── marketplace.py                  # direct marketplace: lots, open buyer bids, accept -> signed escrow + delivery job, driver claim/pickup/temperature/deliver -> escrow released (.state/marketplace.json, 7 seeded lots: 4 open with bids, one only below the cost floor; 1 sold awaiting a driver; 1 on the road with DRIVER-BOG-01; 1 delivered and paid)
│   ├── feedback.py                     # 'Was this advice useful?' (comments PII-scrubbed, .state/feedback.json, latest 5,000); privacy self-check in tests/
│   ├── auth.py                         # demo accounts: password login (PBKDF2 hashes) + quick login, HMAC session tokens, admin API (/auth, .state/users.json); self-check
│   ├── market_bids.py                  # modelled buyer bids (bid_board) and the simulated 1-tap escrow (ESCROWS, .state/escrows.json)
│   ├── data_seed.py                    # seed files for the compose data profile: pgvector SQL, Neo4j Cypher, n8n workflows
│   ├── evals/regression_suite.py       # EvaluationEngine (EVALUATION_ENGINE): metrics + 100-case suite
│   ├── evals/holdout_probe.py          # 66 blind retrieval probes + runner (also scores any probe set); a FROZEN test set
│   └── .state/truck_pools.json         # runtime only: durable pool state (delete to re-seed); escrows.json beside it
├── mobile/                             # Flutter app for farmers, buyers, drivers (+ bank; desk roles get voice, camera, a web link)
│   ├── lib/core/                       # api.dart (HTTP, UTF-8 JSON, 401 sign-out) · models.dart (typed views) · state.dart (account, lang, offline, consent, grades) · voice.dart (speech_to_text bn-BD, flutter_tts, online voice) · theme.dart · format.dart
│   ├── lib/screens/                    # login · shell (role tabs) · ask (voice + decision cards) · scan (camera, grading, result) · market (lots, bids, accept, escrow, delivery, disputes, purchases, verify) · driver · bank · me (+ desk)
│   ├── lib/widgets/                    # common (cards, pills, RouteSteps, polling) · mic_orb · grade_view (boxes, tray, sweep, stamp, certificate) · consent
│   └── test/core_test.dart             # number formats, lot bid ranking, voice-answer unpacking
└── frontend/
    ├── package.json · vite.config.ts · tsconfig.json · index.html
    ├── Dockerfile · .dockerignore · nginx.conf   # node build stage -> nginx serving dist + API/ws proxy
    └── src/
        ├── main.tsx                            # self-hosted fonts (Anek Bangla Variable wdth, Tiro Bangla 400 + italic)
        ├── index.css                           # Design System v2 tokens (canvas, obsidian, shadows) + .surface .well .num .voice
        ├── App.tsx                             # Navbar + history router: lazy StoryPage / OsPage / DocsShell, backend bootstrap
        ├── api/client.ts · api/fallback.ts     # typed REST + WebSocket client, OFFLINE-PREVIEW fallbacks
        ├── state/store.ts                      # useSyncExternalStore global store + actions (lang, health, offlineMode, ...)
        ├── lib/format.ts · speech.ts · mcpExamples.ts · router.tsx (Route, navigate, Link) · summary.ts · i18n.ts (useCopy)
        ├── lib/motion.ts                       # useBecame (acknowledge a milestone once) · useFreshIds (mark rows new since the last poll)
        ├── story/                              # the product overview at /
        │   ├── StoryPage.tsx                   # the overview's order of sections, back to top
        │   ├── HeroSection.tsx · MoneySection.tsx  # Rahim's question and payouts over the field photo; the price ladder by crop and district
        │   ├── RunSection.tsx                  # Rahim / Abdul: runs the real orchestration on click and compares the choices
        │   ├── QuotaCard.tsx · HaorCard.tsx · AskBox.tsx   # cold-store quota and flood watch wired to live tools; the question box
        │   ├── RolesSection.tsx · DemoSection.tsx · AppPanel.tsx · TeamSection.tsx · SiteFooter.tsx   # who it is for, demo chapters, Android app, team, footer
        │   ├── parts.tsx · words.ts · Doodles.tsx · Hero.tsx   # shared pieces; crop and place names; pen drawings; photo hero of the guide and whitepaper
        │   ├── PipelineSection.tsx · pipeline.ts   # the 9 LangGraph nodes, their state contracts and per-node timing (shown at /docs#agents)
        │   ├── useLive.ts                      # live call with status, round trip and dated-snapshot fallback
        │   └── data.ts · presets.ts            # adapters + SNAPSHOT_DATE snapshots; 5 dialect presets, team
        ├── os/OsPage.tsx · Shell.tsx · kit.tsx # /os workspace: picks the role's pages; header, account menu and page frame; shared cards, rows, buttons and notes
        │   ├── farmer.tsx · farmerSales.tsx · buyer.tsx · driver.tsx · coop.tsx · store.tsx · bank.tsx · judge.tsx   # one file per role (the farmer has two)
        │   ├── sale.tsx · practice.tsx · log.tsx   # a sale's steps, reports and notes; practice incidents; the judge's technical log
        │   ├── desk.ts · ask.ts · advice.ts · say.ts   # lists and actions that follow the market; asking; reading the answer; names, units and money in words
        │   └── DocsShell.tsx                   # /docs container
        ├── components/
        │   ├── Navbar.tsx · shell/Alerts.tsx   # sticky glass navbar (status, routes, বাং/EN, offline edge, CTA); toasts
        │   ├── ui.tsx                         # Badge Panel Button Stat ProgressBar Spinner SourceChip Segmented LiveDot
        │   ├── AgentTraceVisualizer.tsx · TruckPoolMap.tsx · PriceMonitorPanel.tsx (technical log) · ColdStorage3DTwin.tsx (cold store)
        │   └── docs/ProvenanceSection.tsx · McpInspectorSection.tsx · DepthMatrixSection.tsx · EvalsSection.tsx · EconomicsSection.tsx (+ per-truck unit economics, break-even, pilot plan) · DataSafetySection.tsx
        ├── lib/roles.ts                        # which seats each role opens (ROLE_VIEWS) and where it lands (homeOf)
        ├── admin/AdminPage.tsx                 # /admin console: a list of seven pages beside the open one
        └── pages/DocsPage.tsx · GuidePage.tsx · LoginPage.tsx · SignupPage.tsx · account.tsx (their shared fields and notices)
```

---

## 5. MCP servers (JSON-RPC 2.0, protocol `2025-06-18`)

Methods: `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`. Unknown tool / invalid
arguments → JSON-RPC error `-32602`; domain failures (`ToolExecutionError`) → result with `isError: true`.
Successful calls return `content[0].text` (JSON) **and** `structuredContent` validated against the tool's output model.

| # | Server (transports) | Tool | Input → Output model |
|---|---|---|---|
| 1 | `dam-market-mcp` (streamable-http, stdio) | `get_daily_commodity_spread(crop, district)` | `GetDailyCommoditySpreadInput` → `...Output` |
| 2 | | `detect_syndicate_markup_anomaly(crop, upazila, retail_hub)` | `DetectSyndicateMarkupAnomalyInput` → `...Output` |
| 3 | | `find_optimal_selling_hub(crop, weight_kg, origin_district, grade)` | `FindOptimalSellingHubInput` → `...Output` |
| 4 | | `get_historical_seasonal_curve(crop, month_range)` | `GetHistoricalSeasonalCurveInput` → `...Output` |
| 5 | `agri-weather-sar-mcp` (streamable-http, sse, stdio) | `get_current_weather(latitude, longitude)` | `GetCurrentWeatherInput` → `...Output` |
| 6 | | `get_weather_by_datetime_range(latitude, longitude, start_date, end_date)` (≤7 days) | `GetWeatherByDatetimeRangeInput` → `...Output` |
| 7 | | `calculate_haor_flash_flood_risk(upazila, sar_water_backscatter_db)` | `CalculateHaorFlashFloodRiskInput` → `...Output` |
| 8 | | `compute_crop_vpd_stress(crop, crop_stage, temp_c, rh_pct)` | `ComputeCropVpdStressInput` → `...Output` |
| 9 | | `trigger_early_harvest_window(cluster_id, upazila, urgency_level)` | `TriggerEarlyHarvestWindowInput` → `...Output` |
| 10 | `coldchain-iot-mcp` (streamable-http, stdio) | `query_cold_storage_quota(district, radius_km, tons_needed)` | `QueryColdStorageQuotaInput` → `...Output` |
| 11 | | `get_chamber_telemetry(facility_id, chamber_id)` | `GetChamberTelemetryInput` → `...Output` |
| 12 | | `calculate_dynamic_shelf_life(crop, grade, transit_temp_c, rh_pct)` | `CalculateDynamicShelfLifeInput` → `...Output` |
| 13 | | `reserve_collective_storage_slot(cluster_id, facility_id, tons, farmer_count)` | `ReserveCollectiveStorageSlotInput` → `...Output` |
| 14 | `agri-weather-sar-mcp` | `get_river_discharge_forecast(latitude, longitude)` (GloFAS via the Open-Meteo Flood API; evidence only) | `GetRiverDischargeForecastInput` → `...Output` |

Tool 14 reports modelled daily river discharge for the GloFAS cell (about 5 km) at a point: today's value, its 7-day
change, its ratio to the last 30 days' median and the 7-day forecast peak (the trend or ratio is empty when its base is
0, as for a stream rising from a dry bed). It is a hydrological model's estimate, not a gauge reading, and it is
compared only with its own recent past, never with a danger level. It waits at most 4 s, keeps an answer for an hour,
and offline, or on an answer it cannot read, it reports no numbers (`data_source: UNAVAILABLE`). `KNX_OPEN_METEO_FLOOD_URL`
redirects it, as `KNX_OPEN_METEO_URL` does the forecast API. The climate agent reads it for the three haor districts at
one reference cell each, surveyed on 3 Dec 2026 by the cell's 30-day median discharge: for Sunamganj and Kishoreganj the
upazila point whose cell carried the most water (Jamalganj, Austagram); for Netrokona, where no upazila point sits on the
haor's main channel, the main-channel cell nearest Khaliajuri (24.675N 91.075E, about 5 km away), from a survey of
the 8 x 8 cell centres at 0.05 degrees around the Netrokona haor. The call starts with the flood tools so it overlaps them, and a failed call leaves only a trace line. The
breach probability, alert, score and loan do not use it. The agent keeps the reading on its report as `river`, but the
API's JSON leaves it out until `ClimateCreditReport` in `agents/state.py` declares that field; until then it shows only
as the trace line.

Shared enums (`schemas/mcp_models.py`): `Crop` (Cardinal Potato, Diamant Potato, Green Chili, Brinjal, Boro Rice),
`Grade` (A/B/C), `HubType`, `AnomalySeverity`, `FloodAlertLevel`, `CropStage`, `UrgencyLevel`, `PowerSource`,
`ReservationStatus`, `WeatherDataSource`, `RiverDataSource`. Facility ids `BCSA-[A-Z]{3}-\d{2}`, chambers `CH-\d{2}`.

---

## 6. REST API contract (backend `main.py`)

| Method & path | Request → Response | Step |
|---|---|---|
| `GET /`, `GET /health` | → service info / health | 1 |
| `GET /mcp/servers` | → `list[McpServerDescriptor]` | 1 |
| `GET /mcp/tools?server=` | → `McpToolsListing` | 1 |
| `POST /mcp/call`, `POST /mcp`, `POST /mcp/servers/{server_name}` | JSON-RPC 2.0 (`JsonRpcRequest`) → envelope; per-server endpoint streams SSE when `Accept: text/event-stream` only | 1 |
| `POST /mcp/simulate-anomaly` | `PowerCutAnomalyRequest` \| `FlashFloodAnomalyRequest` (discriminator `anomaly_type`) → `SimulateAnomalyResponse` | 1 |
| `GET /mcp/anomalies`, `DELETE /mcp/anomalies[/{id}]` | → `list[ActiveAnomalyView]` / cleared count | 1 |
| `POST /rag/query` | `RagQueryRequest` → `RagQueryResult` | 2 |
| `POST /rag/graph-traverse` | `GraphTraverseRequest` → `GraphTraversalResult` | 2 |
| `GET /rag/stats` | → retriever + graph stats + `PGVECTOR_SCHEMA` | 2 |
| `POST /optimization/compress` | `CompressRequest` → `CompressResponse` | 2 |
| `GET /optimization/route?task_type&complexity&offline` | → `RoutingDecision` | 2 |
| `POST /guardrails/verify` | `GuardrailVerifyRequest` → `GuardrailVerifyResponse` | 2 |
| `POST /agents/orchestrate` | `OrchestrateRequest` → `OrchestrateResponse` (full `KrishiAgentState`) | 3 |
| `WS /ws/agent-trace?session_id=` | server sends `{type:"hello", replay:[...]}` then `{type:"trace", event: AgentTraceEvent}`; client may send `ping` | 3 |
| `GET /agents/trace-history` | → `list[AgentTraceEvent]` | 3 |
| `GET /prompts/registry?agent&include_xml` | → `RegistryListing` | 3 |
| `GET /automation/truck-pools` | → `list[PoolView]` (includes `lots`) | 3 |
| `POST /automation/truck-pools/join` | `JoinPoolRequest` → `JoinPoolResult` | 3 |
| `POST /automation/truck-pools/reset` | → `list[PoolView]` (re-seeds demo pools) | 3 |
| `POST /automation/truck-pools/{pool_id}/transit-check` | `{transit_temp_c (−5–55), rh_pct?}` → `PoolView`; re-plans a dispatched truck whose produce would spoil before arrival (`TransitChecked` / `TruckRerouted` + `EscrowLocked` / `TransitAtRisk`); 422 for a pool with no truck on the road | 10 |
| `POST /automation/n8n/daily-dam-sync` | → `DamSyncReport` | 3 |
| `POST /automation/n8n/hourly-sar-flood-check` | `SarFloodCheckRequest?` → `SarFloodReport` | 3 |
| `GET /automation/n8n/workflows` | → importable n8n workflow JSON | 3 |
| `POST /edge/voice-interact` | `VoiceInteractRequest` (`edge_certificate_id` grades the lot by a photo grade's certificate, using the node's own signed metrics; a certificate the node no longer holds, or one for another crop, is simply not used: the question is still answered) → `VoiceInteractResponse` | 4 |
| `GET /edge/voice-presets` | → `list[VoicePreset]` | 4 |
| `POST /edge/tts` | `{text}` (1–1,500 chars) → `audio/mpeg`: the answer read in Bangla for browsers with no Bangla voice of their own (desktop Chrome, plain Windows); the text is PII-scrubbed, then sent to Google Translate's Bangla voice in pieces of at most 180 characters, or to Microsoft's bn-BD neural voices (`edge-tts`) if Google fails; the last 48 answers are cached in memory; 503 when `KNX_ONLINE_TTS=off`, 502 when both services fail. `lib/speech.ts` `speak()` uses the device voice first and never calls this in Offline edge mode | 13 |
| `POST /edge/grade-crop` | `GradeCropRequest` → `GradeCropResult` | 4 |
| `POST /edge/verify-certificate` | `VerifyCertificateRequest` → `CertificateVerification` | 4 |
| `GET /market/price-monitor?division` | → `PriceMonitorReport` (WFP staple prices, `krishi-price-v1` forecasts beside their measured test score, Dhaka margin flags) | 9 |
| `GET /market/bids?crop&district&weight_kg&grade` | → `BidBoard` (`data_source` `MODELLED_BIDS`): every hub buying this crop and grade today, best net payout first, each with `bid_id` and `below_cost_floor` | 10 |
| `POST /market/bids/lock` | `LockBidRequest` (`hub_id`, `wallet` bKash, Nagad, Rocket or Upay, `wallet_number` `01[3-9]` + 8 digits) → `EscrowReceipt` (`simulated: true`, HMAC-signed, number masked); the node recomputes the bid, a second tap returns the same escrow, 422 if the hub is not bidding, 409 unless the wallet is the one a signed-up farmer registered | 10 |
| `GET /edge/local-models?hardware_profile` | → `LocalModelsReport` | 4 |
| `POST /edge/local-inference` | `LocalInferenceRequest` → `LocalInferenceResult` | 4 |
| `GET /edge/lora-dataset?category&split&limit&format=json\|jsonl` | → `list[SftExample]` or JSONL | 4 |
| `GET /evals/metrics?refresh` | → `RagasReport` (cached 10 min) | 6 |
| `POST /evals/run-regression` | `RegressionRequest` (`sample_size` 1–20 per category) → `RegressionReport` | 6 |
| `GET /evals/holdout?refresh` | → `HoldoutReport` (frozen 66-probe blind retrieval test; cached 10 min) | 9 |
| `POST /market/lots/{id}/disputes`, `GET /market/disputes`, `POST /market/disputes/{id}/resolve`, `GET /market/ledger` | a sale's farmer, accepted buyer or driver reports a problem (`{kind, note}`; kinds PAYMENT_NOT_RECEIVED, WRONG_AMOUNT, DELIVERY_PROBLEM, QUALITY_MISMATCH, OTHER; note PII-scrubbed; 403 for anyone else, 409 without escrow or with 3 open); disputes: bank, judge and admin see all, others their own sales'; the bank (or admin) resolves: RELEASE_TO_FARMER or REFUND_TO_BUYER (only while HELD; a refund cancels an undelivered sale and its driver job answers 409), KEEP_HOLDING or NO_CHANGE; ledger (bank, judge read-only): every direct-sale escrow and 1-tap truckload lock with status HELD / RELEASED / REFUNDED and flags; seeds carry one open and one resolved dispute | 13 |
| `GET/POST /market/lots`, `POST /market/lots/{id}/bids`, `.../accept`, `.../cancel` | logged-in only; farmer lists, accepts (`{bid_id, wallet (bKash\|Nagad\|Rocket\|Upay), wallet_number, accept_below_floor}`; a self-registered farmer is paid only to the wallet registered at sign-up (409 otherwise); below the crop's production-cost floor needs `accept_below_floor`, else 409) and cancels own open lots; buyer bids Tk/kg; bids are public; notes PII-scrubbed; escrow HMAC-signed, wallet masked, simulated | 13 |
| `GET /market/deliveries`, `POST /market/deliveries/{lot_id}/claim`, `/pickup`, `/temperature`, `/deliver`, `POST /market/reset` | driver: open jobs and own; judge (read-only) and admin: every job; status order AWAITING_DRIVER → ASSIGNED → PICKED_UP → DELIVERED (409 out of order, 403 another driver's); temperature runs `calculate_dynamic_shelf_life` and flags `at_risk` by the pools' 25% arrival reserve; deliver releases the escrow; reset (admin) restores the seeded lots | 13 |
| `POST /market/deliveries/{lot_id}/location` | the job's driver, while ASSIGNED or PICKED_UP (409 before 403): `{lat, lng, accuracy_m?, speed_kmh?}`; one accepted per 10 s (faster ones return the lot unchanged), own 60/min bucket in `serve.py`; `delivery.position` = `{lat, lng (rounded to 0.01°), accuracy_m, at, km_to_destination (whole km), eta_hours_left (35 km/h)}`; the precise fix stays in memory and is dropped on delivery | 14 |
| `GET /market/stream` · `GET /market/events?since=` | live feed of every market change (public, no personal data): Server-Sent Events `event: market`, `id` = seq (boot-time ms, rising across restarts), data `{seq, kind, lot_id, crop, status, delivery_status, at}`; kinds lot_listed, bid_placed, lot_sold, lot_cancelled, job_claimed, picked_up, temperature_logged, location, delivered, dispute_opened, dispute_resolved, market_reset (lot fields null); `: ping` every 15 s; replay of the last 200 via Last-Event-ID or `?since`; 503 above 200 open streams (clients poll `/market/events`, `{seq, events}`); not gzipped, not rate-limited | 14 |
| `POST /feedback` | `{useful, comment?, session_id?, lang, context}` → `Feedback` (201); a valid session token attaches the account; the comment is PII-scrubbed before storing; rate-limited on the hosted demo | 12 |
| `GET /auth/demo-users` | → active seeded `User` accounts for the quick-login screen (never self-registered ones) | 11 |
| `POST /auth/register` | public sign-up (the `/auth` 20/min bucket): `{name, role (farmer\|buyer\|driver\|coop\|storage\|bank), district, upazila?, organization? (required for coop/storage/bank), phone, nid (10/13/17 digits), wallet_provider (bKash\|Nagad\|Rocket\|Upay), wallet_number, password (8–128), consent: true}`; Bangla digits accepted → 201 `{status: ACTIVE\|PENDING_REVIEW, user, session\|null}`: farmer, buyer and driver are active with a session; co-op, cold storage and bank wait for an admin (`PATCH /auth/admin/users/{id} {active: true}` approves, DELETE rejects). The national ID, phone and wallet number are stored only as HMAC-SHA256 digests (`KNX_RECEIPT_SIGNING_KEY`, domain-separated) plus masked forms; `user.kyc` = `{nid_last4, phone_masked, wallet_provider, wallet_masked, registered_at, verified}`; upazila and organization go into `title`. 409 reused national ID or phone; 429 after 500 sign-ups; quick login refuses these accounts (401); a pending account's correct password gets 403. Reset accounts removes them | 14 |
| `POST /auth/login` | `{user_id, password?}` → `Session` (`token` = `user_id.expiry.HMAC`, 12 h). The id is matched in any case. With a password it must match the account's PBKDF2 hash (401 otherwise; seeded accounts use `DEMO_PASSWORD` `krishi2026`, shown on the login page); without one it is the demo quick login. Where `KNX_ADMIN_PASSWORD` is set (the hosted demo; `serve.py` defaults it to a per-boot random value), admin accounts need exactly that password: quick login and the demo password answer 401. 403 if unknown or disabled | 11 |
| `GET /auth/me` | `Authorization: Bearer` → `User`; 401 for a forged, expired, disabled or deleted account | 11 |
| `GET/POST /auth/admin/users` (optional `password`), `PATCH/DELETE /auth/admin/users/{id}` (`password` resets it), `POST /auth/admin/users/reset`, `GET /auth/admin/escrows`, `GET /auth/admin/feedback`, `GET /auth/admin/overview` | admin role only (403 otherwise); the last active admin cannot be demoted, disabled or deleted (409); other API routes stay open | 11 |

LangGraph node order (`agents/supervisor.py`): `pii_guardrail → token_compression → crag_retrieval → vision_grading →
syndicate_bypass → coldchain_arbitrage → climate_credit → supervisor_review →(re-plan, max 2)→ coldchain_arbitrage |
voice_synthesizer → END`. `trace_events`, `errors`, `node_path` use `operator.add` reducers.

---

## 7. Dataset constants

### 7.1 From the project brief (cite as "brief"; primary sources not stored in repo)

| Domain | Constant |
|---|---|
| Spoilage | $2.4B annual post-harvest loss; 25–43.5% fruit/vegetable loss: jackfruit 38%, banana 37% (30.8% at trader level), pineapple 27%, mango 24% |
| Syndicate | CPD (July 2026): up to **116%** retail markup across Faria → Bepari → Aratdar → Paiker → Retailer; food = 59% of CPI basket; Aratdars extract **62.35%** of Bepari marketing cost while spending Tk 0 on grading |
| Grading uplift | Sorting, grading and MAP packaging: **+32% (+USD 947)** seasonal smallholder income (BAU) |
| Cold storage | 12–13M MT potato vs 2.7–3.27M MT storage across 300–393 BCSA plants; $430M annual loss; Munshiganj 540,760 MT storage vs 1,000,738 MT harvest |
| Quota capture | Traders **45.0%**, plant owners **32.32%** (= **77.32%** non-farmer), farmers **22.68%** |
| Tariff | BCSA hike 100%: Tk 4–5.50/kg → **Tk 8.00–9.50/kg** (Tk 19–20/kg total in Thakurgaon) |
| Prices | Distress farm-gate **Tk 5–14/kg** vs **Tk 15–20/kg** production cost floor; off-season **Tk 80–90/kg** |
| Chamber | Optimal **48–50°F (9–10°C)**, **92–95% RH**; internal rot 2–9% |
| Flood | 2017 haor Boro loss: Sunamganj **65%**, Kishoreganj **44%**, Netrokona **21%**; Sentinel-1 SAR sees through monsoon cloud (2x more damage detected than manual surveys) |
| Partners | **66 WFP Aggregation Centres** (62 Cox's Bazar, 4 Kurigram), iFarmer, UCB 6% collateral-free agri-credit |

### 7.2 Implemented model constants (source of truth is the code; change both if you change one)

| Constant | Value | Where |
|---|---|---|
| Potato production-cost floor | Tk 15.0/kg (Cardinal and Diamant) | `dam_market_mcp.SEASONAL_CURVES` |
| Syndicate anomaly threshold | markup > 40%; ELEVATED ≥40, SEVERE ≥75, CRITICAL ≥100 | `dam_market_mcp`, prompt param `anomaly_threshold_pct` |
| Tier split | primary margin: Faria 20%, Bepari grosses 80% and spends 70% of it on marketing; Aratdar take = **62.35% of that Bepari marketing cost** (→ Faria 20% · Bepari 45.08% net · Aratdar 34.92%); Aratdar grading spend Tk 0; secondary Paiker 35% · Retailer 65% | `dam_market_mcp.FARIA_SHARE_OF_PRIMARY_MARGIN`, `BEPARI_MARKETING_COST_RATIO`, `ARATDAR_SHARE_OF_BEPARI_MARKETING_COST`, `PRIMARY/SECONDARY_MARGIN_SPLIT` |
| Bepari cost lines | share of Bepari marketing cost: Aratdar commission/khajna 62.35%, freight 18%, labour 6.5%, wastage 5.25%, bags 4.4%, tolls/chanda 3.5% | `dam_market_mcp.BEPARI_OWN_COST_LINES` |
| Pooled truck | 5,000 kg; Tk 68/km + Tk 1,500/trip + tolls (Jamuna Tk 1,800, Padma Tk 2,800, Lalon Shah Tk 480); + Tk 0.10/kg pooling fee; 35 km/h + 1.5 h loading | `dam_market_mcp`, `bd_geo` |
| Road distance | haversine × 1.32 circuity | `bd_geo.ROAD_CIRCUITY_FACTOR` |
| Selling hubs | 7 arats, 3 urban retail DCs, 4 agro-processors, 66 WFP centres (62 Cox's Bazar + 4 Kurigram); processors buy what retail refuses: potato flakes/chips (Munshiganj, Bogura) at wholesale × A 0.95 / B 0.92 / C 0.85, chili paste (Tejgaon) grades B–C at × 0.85, rice mill (Kishoreganj) Boro at × 0.98 × grade; processor fee 2% + Tk 0.30/kg | `dam_market_mcp.SELLING_HUBS`, `WFP_CENTRES_BY_DISTRICT`, `hub_buying_price`, `hub_fees` |
| Buyer bids and escrow | a bid is a hub's modelled price for the lot today, ranked by net payout after pooled freight, fees and transit loss, valid until 23:59 BDT; `below_cost_floor` = net < the crop's production-cost floor; locking holds `net_payout_total_tk` in a **simulated** escrow (no money moves, no wallet API), one per farmer and bid, released when the delivery is weighed at the buyer's door | `market_bids.bid_board`, `EscrowBook.lock` |
| Transit-heat reroute | reroute iff ETA > remaining shelf life × (1 − 0.25) at the reported truck temperature; the new buyer is the best net payout among hubs within that reach (`max_transit_hours` on `find_optimal_selling_hub`), and the escrow is locked again there; distances still run from the pool's district, not the truck's live position | `workflows.ARRIVAL_SHELF_RESERVE`, `TemporalTruckPoolManager.transit_check` |
| Distress price (regression) | non-control circuit-breaker cases sample P_spot uniformly in Tk 5–14/kg | `regression_suite.DISTRESS_SPOT_RANGE_TK` |
| Power-cut outage (regression) | cold-chamber cases sample outages of 300–600 min, the range where a cut leaves the 48–50 °F / 92–95% RH band in every month and at every hour (humidity alone needs 3.9 h at worst); the earlier 60–600 min failed 24–38 of 480 hourly case runs a month from November to February | `regression_suite._case_cold_chamber` |
| Knowledge seed | 18 passages (incl. `AGRI-FIN-01` for UCB/iFarmer); RAG eval set 19 curated questions + 66 frozen blind probes | `rag/knowledge_seed.KNOWLEDGE_DOCS`, `regression_suite.RAG_EVAL_SET`, `evals/holdout_probe.HOLDOUT_PROBES` |
| Blind holdout probe | 66 frozen probes (never tune against them); live at `GET /evals/holdout?refresh`, cached 10 min, with a run-live card in the whitepaper's EvalsSection | `evals/holdout_probe.get_holdout_report`, route in `main.py` |
| Dialect retriever (on, by owner override) | `krishi-dialect-e5-small-v1`: multilingual-e5-small fine-tuned on 840 dialect questions (Kaggle T4), int8 ONNX per channel, in `backend/models/retrieval/` (or `KNX_DIALECT_RETRIEVER`); it reads the farmer's own words, and its softmax over documents (temperature 0.05) is blended into the rerank score with weight `DIALECT_WEIGHT`. Fresh blind batch: top-1 0.591 → 0.955 at weight 0.5 (chosen on dev); the frozen probe rises from 0.500 to 0.833. The curated eval's context precision falls to 0.974, missing a pre-registered target, and the project owner switched it on anyway on 2026-11-13; weight 0 turns it off (docs/training-plan.md §7b) | `rag/dialect_encoder.py`, `hybrid_retriever.DIALECT_WEIGHT`, `HybridRetriever.search(question=)` |
| SFT dataset v4 | seed 20261109, split salt `split-v4`: train 2,434 / val 125 / test 641; OOD holdouts fully in test: Chittagonian dialect, holding_months 7, খালিয়াজুরী haor; families (response groups, negotiation cells) never straddle splits; tool-grounded prompts v4: each user turn carries the agent's `<tool_result>` (prices, ΔΠ, breach %, 3 retrieved passages) and the model decides from it; labels balanced by re-sampling to a drawn target | `ollama_local.SFT_SEED`, `_grounded`, `_draw`, `_family_split`; re-asserted by `training/prepare_data.py` |
| SFT dataset v5 (deployed with `krishi-bangla-lora-v2`) | seed 20261110, salt `split-v5`, 4,800 rows: train 3,638 / val 274 / test 888; each question is drawn from a wording bank per task (colloquial Bangla, Rangpuri, Bogura, Sylheti, Banglish, English; v4's template included); the arbitrage tool result also carries the breaker's seven inputs; negotiation families are (crop, district, quarter) market cells; test subsets `iid`, `ood_wording` (32 wordings written separately, test only), and v4's three OOD families; `build_sft_dataset(4)` still reproduces v4 byte for byte | `ollama_local.SFT_V5_SEED`, `_v5_split`, `_v5_wording`, `subset_of`, `edge_node/sft_wordings.py`, `sft_heldout_wordings.json`; `training/prepare_data.py --version 5` |
| SFT dataset v6 (trained `krishi-bangla-lora-v3`: storage fixed, verdicts 0.895, not shipped) | v5 with each storage question about its own sentence's subject (60 sentences, English and Bangla, unique per language), so exactly one retrieved passage answers it; storage test takes a fifth of the sentences (9 unseen); seed 20261111, salt `split-v6`, 4,800 rows: train 3,598 / val 318 / test 884; same tool-result formats as v5 | `sft_wordings.SENTENCE_TOPICS`, `ollama_local.SFT_V6_SEED`, `V6_TEST_FRACTIONS`, `_salt`; `training/prepare_data.py --version 6` |
| SFT dataset v7 (trained `krishi-bangla-lora-v4`: verdicts 1.000, storage citation 0.85–0.89 on 14 unseen sentences, not shipped) | v6 plus `spot_below_floor` (the breaker's own comparison of today's price with the floor) in the store-or-sell tool result, so the verdict follows from two stated values; one helper builds that result for the data and the router; seed 20261112, salt `split-v7`, 4,800 rows: train 3,454 / val 322 / test 1,024 (14 unseen storage sentences); the router adds the flag only for `PROMPT_VERSION >= 7` | `ollama_local._breaker_payload`, `SFT_V7_SEED`; `training/prepare_data.py --version 7` (the default) |
| Fine-tuned local model | `krishi-bangla-1.5b` = Qwen2.5-1.5B + `krishi-bangla-lora-v2` (prompts v5; v1 is kept as Ollama `krishi-bangla:v4` and `krishi-bangla-v4-q8_0.gguf`) merged into the de-quantised NF4 base, Q8_0 GGUF (the bf16 merge at Q4_K_M failed flood alerts, docs/training-plan.md §5), served as Ollama `krishi-bangla:latest`; storage citation 0.933 on a fresh batch of 600 questions about each sentence's own subject (0.975 on the 12 sentences it never trained on; docs/training-plan.md §6, citation check), against 0.806 on v5's mis-targeted test questions; each prompt is grounded first (a named haor → flood tool, store-or-sell → ΔΠ breaker, crop + offer → DAM spread, else top-3 retrieved passages) in the format of `PROMPT_VERSION` (5 since 2026-11-10; 4 serves v1) and decoded greedily, as it was scored; the router reads free-form phrasings too (store words, spot/expected price, months, rent, handling, rot as a fraction or %, readings in mm/dB, English months; offers in taka/tk); a simulated blackout cuts the internet only, so local runtimes still answer; offline voice requests use this model | `ollama_local.LOCAL_MODELS`, `ground_prompt`, `run_local_inference`; `supervisor.voice_interact` |
| Bangla speech-to-text | `krishi-whisper-bn-v1` = Whisper Small fine-tuned on Common Voice 13 Bengali (Kaggle T4), int8 CTranslate2, run by faster-whisper on the CPU with beam 5, as its parity check was scored; audio is decoded by PyAV to 16 kHz mono in the app (faster-whisper 1.2.1's own decoder breaks on PyAV ≥ 14); the farmer app records with MediaRecorder and sends `audio_base64` when offline or without Web Speech; measured WER 0.435 / CER 0.229 with a 128-token cap that cut long transcripts, and 0.335 / 0.110 on 300 clips in the app's own setup (docs/training-plan.md §8c) | `bangla_voice.WHISPER_DIR`, `_decode_16k_mono`, `_transcribe_audio`; `lib/speech.recordOnce`, `FarmerZeroUIApp.toggleMic` |
| Potato vision cascade | `yolov11n-krishi-bd-v2.1` run 2 (Diamant dataset, CC BY 4.0), potato photos only (other crops use classical CV): `roi_best.pt` (YOLO11n-seg, 640 px) outlines each potato on the whole photo and on a 4 × 4 grid of overlapping tiles (`TILE_GRID`, overlap `TILE_OVERLAP` = 15% of the long side), so the small potatoes of a heap are seen 2.8× larger; a tile detection cut by an inner tile edge is dropped, and detections overlapping by more than half the smaller box keep the surest; the potato is cut out onto black, green-boosted (OpenCV HSV hue 35–85 with S, V ≥ 40: S ×1.5, V ×1.3) and segmented by `defect_best.pt` (YOLO11n-seg, 1024 px, conf 0.25); per potato, bruising % = scab + greening + mechanical-damage area and rot % = rot area; label: undersized (< 35 mm), else rot > the active grade-A rot limit (`a_rot`, 2%) → fungal_blight, else blemish > 0 → minor_bruise, else uniform_A; a box's confidence is that of the detection deciding its label; masks are rasterised from `masks.xy` outlines (bounded memory on 12 MP photos); sizes use `frame_width_mm`, which the farmer app's photo-width picker sends (close-up 150, handful 300, crate 600, heap 1,500 mm); its default "No ruler" sends none, and the classical-CV path then judges sizes against the lot itself (median piece = the crop's `typical_mm`, fragments under a fifth of the median area dropped) and refuses a photo that is not a spread-out lot (`not_a_lot`: median box fill under 0.65 and a size spread of sqrt(area) over 0.45 together, e.g. a room; 422 "No produce detected"; `backend/tests/check_grader.py`), while YOLO and the sample sweep keep 600 mm; the classical lot check runs first on every photo, whichever engine grades, and a YOLO pass that finds no potato falls back to the classical grade; `inspector_model_version` names the trained cascade only when it graded (`classical-cv (no trained model)`, `sample sweep (simulated)` otherwise) and `assumed_metrics` lists the metrics assumed rather than measured (moisture always; `avg_diameter_mm` and `undersized_pct` without `frame_width_mm`); each photo grade's reasons quote the measured scores from the installed `eval_report.json` (defect mask mAP50) and `grade_check.json` (grade accuracy), and the farmer app lists them; a photo whose potatoes are narrower than the narrowest width at which the installed `size_sweep.json` measured at least 80% of grades kept (`GRADE_KEPT_BAR`; the sweep's own `min_potato_px` of 768 px is out of reach for the apps' 1600 px photos) gets a `warnings` entry quoting the sweep's measured share of grades kept at that width, shown as an amber note under the certificate's grade and signed into the certificate payload, so `/edge/verify-certificate` returns them for a certificate that verifies (none if it doesn't), the buyer portal shows them under its verification line, and a certificate stripped of them reads tampered; a photo grade still on the farmer's screen (same crop) is sent as `edge_certificate_id` by the farmer app's voice request and by the portal's underwrite (Cardinal potato), so the loan is graded by that photo and the portal verifies its certificate; `/edge/grade-crop` runs in a worker thread (`asyncio.to_thread`) behind `_YOLO_LOCK` | `optical_grader.yolo_detect`, `find_potatoes`, `tile_starts`, `_cascade`, `fill_outlines`, `green_boost`, `yolo_reason`, `size_warning`, `issue_certificate`, `verify_certificate` |
| BCSA facilities | 18 seeded (Munshiganj 5, Rangpur 4, Bogura 5, Thakurgaon 4); tariff Tk 8.00–9.50; chamber ≈1,800 MT | `coldchain_iot_mcp.FACILITIES` |
| District storage gap | Munshiganj 540,760 / 1,000,738 MT; Rangpur 412,300 / 1,086,500; Bogura 368,900 / 1,245,200; Thakurgaon 214,700 / 612,400 | `coldchain_iot_mcp.DISTRICT_STORAGE_STATS` |
| Chamber setpoint | 9.5°C; outage drift τ = 36 h toward ambient; CO₂ +380 ppm/h | `coldchain_iot_mcp` |
| Haor trigger rainfall (72 h) | Sunamganj 180 mm, Netrokona 200 mm, Kishoreganj 230 mm; catchments Sohra, Garo Hills, Barak | `agri_weather_sar_mcp.HAOR_DISTRICTS` |
| Flood alert bands | RED ≥70%, ORANGE ≥45%, YELLOW ≥20% | tool + prompt `ffwc-trigger` |
| Boro yield | 4.2 t/ha | `agri_weather_sar_mcp` |
| Grade thresholds (`bari-standard`) | A: uniformity ≥90%, bruising ≤3%, rot ≤2%; B: ≥75%, ≤8%, ≤5%; else C | `prompt_registry.VISION_VARIANTS` |
| Warehouse-receipt credit (circuit breaker) | LTV 70%, 9% p.a., storage search radius 80 km | `financial_circuit` |
| Agent 4 credit | 6% p.a., cap Tk 50,000, LTV 60% (≥750) / 50% (≥700) / 40% (≥650) | `climate_credit_agent` |
| Truck pool | capacity 5,000 kg, union radius 5 km, deadline 8 h, auto-dispatch at ≥80% fill | `automation/workflows` |
| Units | 1 mon/maund = 40 kg, bosta = 50 kg, ser = 0.933 kg, palla = 5 kg; acre 0.4047 ha, bigha 0.1338 ha, shotok 0.004047 ha | `edge_node/bangla_voice` |

---

## 8. Formulas

**Net farmer surplus (circuit-breaker, Agent 3):**

    ΔΠ = [Q(1 − λ_rot)·E[P_future] − Q(C_storage + C_handling) − C_transport_storage] − [Q·P_spot − C_transport_market]
    break-even E[P] = (Q·P_spot − C_tm + Q(C_s + C_h) + C_ts) / (Q(1 − λ_rot))

Circuit-breaker: BLOCK spot sale iff `P_spot < floor` **and** open smallholder quota ≥ Q **and** ΔΠ > 0; then enforce
storage + warehouse-receipt credit. Agent 3 also blocks a below-floor Faria offer when the pooled B2B net exceeds the
floor, evaluates releases at +30/+60/+90 days (E[P] = DAM-modelled farm-gate price on the release date) and reserves a
slot only when storing beats the pooled sale **and** the chamber is in band.

**Markup:** `(retail − grower) / grower × 100`; fair markup per crop (potato 35%, chili 45%, brinjal 42%, rice 22%).

**Aratdar take:** `M = wholesale − grower`; `C_bepari = (1 − 0.20) × M × 0.70`; `aratdar_take = 0.6235 × C_bepari`;
Bepari ladder margin = `0.80M − aratdar_take` (own costs = `0.3765 × C_bepari`); bypass uplift =
`Faria + Bepari ladder margins − pooled freight/kg` (the pooled lot still pays the Aratdar at the arat).

**Pooled freight:** `trip = road_km × 68 + 1,500 + tolls`; `freight/kg = trip / 5,000 + 0.10`;
`net/kg = hub_price × (1 − transit_loss%) − hub_fees − freight/kg` (excess over hub intake cap valued at farm-gate).

**Haor breach probability:** `w = 1 / (1 + e^((dB + 16.5)/1.6))`, `r = R72 / trigger`,
`z = −5.0 + 3.2r + 2.6w + 2.0·vulnerability + 1.2·seasonal_exposure`, `p = 1 / (1 + e^−z)`;
expected Boro loss = benchmark × p (`breach_probability()` in `agri_weather_sar_mcp`).

**VPD (Tetens / Magnus):** `SVP = 0.6108·e^(17.27T/(T+237.3))`, `AVP = SVP·RH/100`, `VPD = SVP − AVP`;
fungal risk = `100 · max(humidity_sigmoid, wetness_sigmoid) · e^(−((T−T_opt)/σ)²) · stage_multiplier`.

**Shelf life (Q10):** `remaining = ref_hours · Q10^((T_ref − T)/10) · humidity_factor · grade_factor · chill_factor`;
`λ_rot = 0.012 + 0.078 · stress^0.85`, `stress = clip(1 − remaining/ref_hours, 0, 1)` ∈ [0.012, 0.09].

**Chamber rot risk:** `0.6 + 1.8·max(0, T−10)^1.3 + 2.5·max(0, RH−96) + 0.002·max(0, CO₂−3000) + 0.4·outage_h` (cap 95%).

**Credit score (Agent 4, 300–850):** `300 + grade(≤120) + market_linkage(≤110) + collateral(≤100) + climate(≤120) +
agronomic(≤60) + verified_identity(≤40)`, climate = `(1 − p_flood) × 120`.

**Retrieval:** BM25 (k1 1.5, b 0.75) + 384-dim hashing embeddings, fused with RRF (k = 60) + metadata boost, reranked
by a logistic cross-feature reranker; with the dialect retriever installed, the final score is
`(1 − w)·rerank + w·p(doc | question)`, w = `DIALECT_WEIGHT` = 0.5. CRAG chunk confidence = `0.5·rerank + 0.3·intent_coverage + 0.2·entity_match`;
overall = `0.6·best + 0.4·coverage`; CORRECT ≥ 0.70, AMBIGUOUS ≥ 0.45; below 0.70 → rewrite + re-retrieve + MCP augmentation.

**Query intents (`crag_pipeline.detect_intents`):**
- Signals are the lexicon concepts plus the question's own English words. "pre-harvest", "post-harvest" and "after harvest" are removed before matching, so they don't trigger HARVEST.
- The intents are STORAGE_CONDITIONS, STORAGE_ACCESS, SELLING_CHANNEL, PRICE, DISEASE, PESTICIDE_SAFETY, FLOOD, HARVEST, CREDIT and TRANSPORT, falling back to GENERAL.
- "Cold storage" names a place and never triggers STORAGE_CONDITIONS by itself. That intent needs a condition word: temperature, humidity, store, rot, spoilage, cooling, ventilation, chilling or curing.
- STORAGE_ACCESS (quota, tariff, fee, rent, hike, cost, space, capacity, booking, bcsa) counts only when cold, storage or BCSA is also present (`INTENT_CONTEXT`), so truck rent stays TRANSPORT.
- Each intent drives the formal query, the HyDE passage (the dense query) and the MCP augmentation. Both storage intents call `query_cold_storage_quota`.

**Prompt optimiser score:** `0.5·decision_accuracy + 0.3·json_validity + 0.1·label_coverage + 0.1·token_efficiency`;
versions `v1.0` → `v1.2-dspy-optimized`; agents read decision parameters from the active version.

---

## 9. Conventions

- Tools are `async def name(params: <Input>) -> <Output>` registered with `@server.tool(...)`; the docstring is the
  MCP tool description. Raise `ToolExecutionError` for domain errors.
- Determinism: `stable_unit(*parts)` (SHA-256) or seeded `numpy.random.default_rng`; never unseeded randomness.
- Offline: wrap a request in `NETWORK_BLACKOUT.set(True)` to force climatology weather (per-request ContextVar).
- Agents return `{"<plan field>": ..., "prompt_versions": {...}, "trace_events": trace.drain()}`; MCP calls go through
  `TraceRecorder.mcp(...)` so every call is timed and streamed.
- Frontend reads/writes shared state only through `state/store.ts` (`useAppState(selector)`; selectors return
  existing references). Network calls go through `api/client.ts`; `withFallback` masks only network/5xx failures.
- Crop names in `rag/lexicon.CROP_TERMS` also match English plurals ("potatoes", "chillies"): `detect_crop` calls
  `_contains(..., plural=True)`. Concept and district matching stay exact.
- Held-out test sets are frozen: never tune retrieval rules, prompts or training data against
  `evals/holdout_probe.py` or the SFT test split. Improve on separately written dev paraphrases, then re-measure on a
  freshly generated blind batch (docs/training-plan.md §7).

### 9.1 Frontend design system (Phase 8 Institutional Design System v2; tokens in `frontend/src/index.css`)

- **Routes** (`lib/router.tsx`, History API; use `Link` / `navigate`, not `<a href>` reloads):
  - `/` is the product overview: Rahim's question and payouts, where the money goes, the farmer run, cold stores and floods,
    the question box, roles, demo, app and team. The LangGraph pipeline is in the whitepaper at `/docs#agents`.
  - `/login` is a form (account ID + password) beside the field photo, with the quick demo login below it: one click per account, judge first; the admin row fills in the ID and asks for its password. `/os` and `/admin` show the same page to a visitor who is not logged in.
  - `/signup` has four steps (who, about, numbers, check and password), each a browser history entry, then a page with the account ID. `pages/account.tsx` holds the fields, notices and refusal messages both pages use.
  - `/os` is the workspace (Figma file, page "Workspace"). It needs a login and shows only the role's pages (`lib/roles.ts`):
    `/os/farmer`, `/os/buyer`, `/os/driver`, `/os/coop`, `/os/store`, `/os/bank`. Judges and admins may open all of them, to
    look: `/os` itself is their page, and only the person whose job it is can sell, buy, take jobs or decide. The old addresses
    `/os/field`, `/os/himagar`, `/os/trade` and `/os/market` redirect.
  - Every step has its own address (`/os/farmer/sales/LOT-…`), so the browser's back button works. On a wide screen a list
    sits beside the open item; on a phone the item is a page of its own, with its buttons in a bar at the foot. A step that
    moves money or cannot be undone has a page that says so before it is done.
  - `/os/farmer` asks (voice, text, five recorded examples, photo grade) and shows one piece of advice, what each choice may
    pay, how it was worked out and the shared truck. `/os/farmer/sales` lists a crop, accepts an offer into the farmer's
    wallet and follows the truck and the money.
  - `/os/buyer` offers on open lots; `/purchases` follows each sale; `/trucks` shows the shared trucks and Dhaka shop prices.
    `/os/driver` takes a job, loads, shares the truck's place, sends the load's temperature and confirms delivery, which pays
    the farmer. `/os/coop` adds members' lots to the shared trucks and checks a load's heat.
  - `/os/store` shows one cold store: every chamber (with its 3D view), the space open to farmers, a pooled booking that
    returns the signed receipt (`reserve_collective_storage_slot`, 50 t at most from this form), how long a crop keeps
    (`calculate_dynamic_shelf_life`), other stores with space, and a practice power cut.
  - `/os/bank` decides reported problems; `/payments` lists the money held and paid; `/loans` shows a farmer's score and
    checks a quality certificate.
  - `/os` for a judge asks Rahim's question and shows the steps of the answer, the technical log (agent trace, model status,
    truck pool, staple price forecast), a practice power cut and a practice flood. Practice incidents change everyone's demo
    and end together.
  - `/admin` (admin role) opens on `/admin/approvals` (sign-ups to approve), with `/admin/accounts`, `/admin/pools`, `/admin/escrows`,
    `/admin/anomalies` (practice incidents), `/admin/activity` (what the AI did) and `/admin/feedback`.
  - The farmer app asks for consent (Bangla and English) before the farmer's own voice or photo is used, stored only on
    the device (`knx.consent.v1`); recorded samples need none. Each decision ends with "Was this advice useful?".
  - `/docs#data` ("Data, consent and safety") lists what the node keeps, where and for how long; keep it true to the code.
  - `/docs` (with `#section` anchors) is the whitepaper. Only `/os` loads Three.js: the cold-storage twin is
    `React.lazy` in `os/store.tsx`, so it arrives in its own chunk when a chamber's 3D view is opened.
- **Navbar** (`components/Navbar.tsx`) is rendered once in `App.tsx`. Its toggles write the store:
  - `theme` (`light` | `dark` | `device`; every page has a dark design; the public header, the workspace head and the phone sheet show the choice);
  - `lang` (`en` | `bn`; components read their copy through `useCopy` from `lib/i18n.ts`);
  - `offlineMode` (in the workspace's account menu; sent as `offline_mode` with every voice request).
- **Colour:** the ramps in the `@theme` block of `index.css` are remapped on purpose to the Krishi Wallet palette of `docs/design/mobile.md`.
  - emerald is the brand teal-green #0B4A46 (700), slate a warm neutral, amber the mustard, rose the danger red, sky a blue-grey for info, violet the same as sky until it is removed;
  - new code uses the semantic aliases: `brand`, `accent`, `ink`, `muted`, `line`, `canvas`, `danger`;
  - lime (`accent`) is a fill for the one main action of a screen, never text; mustard (amber-400) marks the farmer's share and warnings, and amber text uses 700;
  - the `/guide` and `/team` prerender (`scripts/prerender.mjs`) copies the `--color-*` tokens, the light and dark `k-*` palettes and the `.t-*` type styles from `index.css`. Its header is the static twin of `Navbar.tsx`.
    The team page takes names, photos and links from `data/team.json` (also served at `/team/team.json` for the mobile app) and its words and drawings from `data/team-page.json`.
  - Surfaces: `--color-canvas` #F0F2DD, `.surface` bordered cards, `.well` obsidian #0A1714. `.well` and `.on-dark` stay dark in both themes, `.on-paper` stays light.
  - The public pages, the login and the workspace frame use the `k-*` tokens (light and dark, from the approved Figma page) and `t-*` type classes, in the same file.
    `public/theme.js` sets `data-theme="dark"` on `<html>` before the first paint (a file, because the page CSP allows no inline script) and `App.tsx` keeps it
    in step. Dark turns the ramps over in the same file, so utilities such as `bg-white` and `text-slate-900` follow the theme. From 1280 px wide the public
    column is 84% of the screen (`WRAP` in `story/parts.tsx`).
  - `.well` is used only for the agent trace, the CAD twin and the SAR map.
  - Quota shares: traders slate, plant owners sky, farmers amber, everywhere.
- **Type:** Anek Bangla Variable, self-hosted, base 16px; sizes come from the `text-xs`..`text-4xl` scale, Bangla scaled 6.25% by `--script-scale`.
  - `tabular-nums` is set on `body`; `.num` adds weight to figures.
  - Tiro Bangla (`.voice`) is only for words a farmer says or hears.
  - The monospace face is for IDs, code and logs.
  - Sentence case everywhere; Bangla headings get more line height.
- **Honest data:**
  - Live cards use `story/useLive.ts`: they time the live call, fall back to a dated snapshot (`SNAPSHOT_DATE`) only on network or 5xx failures, and show the source with `SourceChip`.
  - Metric pills are computed on load; never type a result in.
  - Brief figures stay "cited in brief".
- **Motion (Phase 9):** everything is feedback or continuity (sections settle in once on scroll, seat tab
  pills, seat crossfade, bars that grow, new-bid flash, payment released). Tokens and keyframes live in `index.css`
  (`--ease-out-expo`, `animate-draw/drive/pop/stamp/flash/fade-in`); `flash` and `stamp` have only a start state, so they
  settle into the element's own background and ring. Reduced motion lands every animation on its end state, with no delays.
- **Pipeline:** `story/pipeline.ts` is the single list of LangGraph nodes, with their state reads and writes, MCP tools and files. `nodeOf` maps trace events to nodes, including token compression's DAM lookup, which is recorded under the supervisor's name.

### 9.2 Mobile app (`mobile/`, Flutter 3.44, Material 3)

- Same API, same accounts and data as the website; role tabs follow the backend's `_role` checks, so no button calls an
  endpoint its role cannot use. Desk roles (co-op, cold storage) keep voice and camera and open their web desk.
- Voice: the phone's recogniser in `bn-BD` (partial words shown live); a spoken question is answered aloud with the
  phone's Bangla voice, else `POST /edge/tts`, never in Offline edge mode. NEEDS_CLARIFICATION asks back by voice.
- Camera: framing guide, tap to focus, torch, gallery, sample lots; 1080p JPEG as a data URI to `/edge/grade-crop`
  (`frame_width_mm` only when the farmer picks a scale). Boxes are drawn in the node's `frame_size` coordinates (the node
  applies EXIF orientation, as Flutter does when it shows the photo).
- Design: the website's tokens (§9.1) as a Material colour scheme; dark theme from the night-paddy palette; one authored
  moment (grade reveal); `MediaQuery.disableAnimations` lands every animation at once.
- Android: minSdk 24 (audioplayers plays the online voice from memory), queries for RecognitionService, TTS_SERVICE and
  https VIEW; cleartext allowed so a village kiosk on the LAN can be used over http. Release APK is debug-signed.
