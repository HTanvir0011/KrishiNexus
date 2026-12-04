# Hosted demo: Render (free) or Google Cloud Run

One container serves the built frontend and the API on one origin, on the host's `$PORT`. `serve.py` does in one
process what `frontend/nginx.conf` and the two compose containers do locally. The host builds the `Dockerfile` itself,
so no local Docker is needed. The Dockerfile downloads this repository's `main` branch from GitHub. The trained models
are git-ignored, so the demo runs the labelled fallbacks.

Hardening for a public URL, all in `serve.py`:
- These writes are limited to 30 a minute per visitor, then answer 429:
  - `POST /market/bids/lock`;
  - `POST /automation/*` (truck-pool joins, resets and transit checks, and the n8n jobs);
  - `POST /mcp/simulate-anomaly` and `DELETE /mcp/anomalies`;
  - `POST /feedback`.
- Two more per-visitor buckets: `POST /mcp`, `/mcp/call` and `/mcp/servers/*` at 400 a minute (the pages poll telemetry
  through them: 10 a minute per workspace, up to 52 with the Himagar console open), and `POST /edge/tts` (the online
  Bangla voice, which relays text to a third-party service) at 10 a minute.
- The container starts uvicorn with `--ws-max-size 8192`, so an oversized WebSocket frame is refused before it is buffered.
- The visitor is the rightmost public address in `X-Forwarded-For`, which the host's proxy saw; addresses the client
  writes before it are ignored.
- CORS admits no other origin (`KNX_CORS_ORIGINS` is empty), because the page and the API share the service's origin.
- Receipts, certificates and login sessions are signed with `KNX_RECEIPT_SIGNING_KEY`. Render generates a stable one
  (`render.yaml`); elsewhere `serve.py` makes a random key per start, because the default key is public on GitHub.
- Responses are gzipped: an open `/os` tab polls the API every few seconds, about 5.8 MB an hour raw and 1.1 MB
  gzipped.

Check `serve.py` without Docker: `backend/.venv/Scripts/python deploy/cloudrun/tests/check_serve.py`.

## Render (free, recommended)

`render.yaml` at the repository root describes one free web service, `krishinexus-os`, in Singapore (the nearest
Render region to Dhaka).

What the free plan gives, from Render's docs (November 2026):
- 0.1 CPU and 512 MB of memory. The app uses about 130 MB, but the slow CPU makes the first answer after a wake-up
  take several seconds.
- It sleeps after 15 minutes without traffic (an open page's WebSocket pings count as traffic), and the next visitor
  waits about a minute while it wakes.
- 750 free instance hours a month per workspace, and 5 GB of outbound bandwidth on the free Hobby workspace.
- The docs ask for no card to deploy a free service. Without a payment method, going over a limit suspends the service
  for the rest of the month instead of charging.
- The disk is wiped whenever the service restarts or sleeps, so accounts, truck pools, escrows and feedback start
  fresh. Render may restart a free service at any time.

### Deploy

1. In GitHub Desktop, commit and push the repository, including `render.yaml` and `deploy/`. The build downloads
   `main`.
2. At render.com, sign up with your GitHub account.
3. In the Render dashboard, choose **New → Blueprint**, connect the `HTanvir0011/KrishiNexus` repository, review the
   one free web service it lists, and choose **Deploy Blueprint**. If the dashboard says the free plan isn't offered in
   Singapore, change `region: singapore` to `frankfurt` in `render.yaml`, push, and try again (the region can't be
   changed after the service exists).
4. Watch the build in the service's **Logs**; it takes several minutes (it builds the frontend and installs the
   backend). The service's page then shows its URL, `https://krishinexus-os.onrender.com` or the same name with a
   suffix if that one is taken. Give the judges that URL.

### Keep it awake during judging (optional)

The workflow `.github/workflows/keep-demo-awake.yml` calls `/health` every 10 minutes, so a judge never meets the
one-minute wake-up. It does nothing until you turn it on:

1. On GitHub, open the repository's **Settings → Secrets and variables → Actions → Variables** and add a repository
   variable `DEMO_URL` with the Render URL.
2. To stop it after judging, delete the variable.

Awake all month, the service uses about 720 of the 750 free hours, so don't run another free service in the same
Render workspace while it is on. GitHub sometimes starts scheduled runs late, so an occasional wake-up can still happen.

### Run it

- Update: push to `main` (GitHub Desktop: **Commit to main**, then **Push origin**). Render's GitHub App is installed
  on this repository only (GitHub: **Settings → Applications → Render → Configure**), so with Auto-Deploy **On Commit**
  every push redeploys `tanvir.health` in 5–10 minutes; the service's **Events** tab shows each deploy. Fallback if a
  push doesn't deploy: the service's **Manual Deploy → Deploy latest commit**, or set the repository secret
  `RENDER_DEPLOY_HOOK` to the service's **Settings → Deploy Hook** URL and `.github/workflows/deploy-render.yml` calls it.
- Reset the demo state: restart the service from its page in the dashboard, or let it sleep.

### Trained models: the model server

The free service has 512 MB; the potato detector, the Bangla speech model and the dialect retriever need about 2 GB
together (1.4 GB measured with all three loaded). They run instead on [Modal](https://modal.com) (2 CPUs, 2 GiB),
which `tanvir.health` calls only for the model step (`backend/edge_node/model_server.py`). Grading rules,
certificates and decisions stay on Render, and when the model server is asleep or slow each feature falls back to what
Render does alone and says so.

Modal's free Starter plan includes $30 of compute a month and needs no card; without one it stops at the limit instead
of charging. The endpoint scales to zero, and a warm container costs about $0.11 an hour, so demo traffic stays well
inside the credit (`deploy/model-server/modal_app.py` sets the size, the idle time and a cap of two containers). A
potato photo takes about 4 s there, a 15 s recording about 6 s, and a cold start adds about 20 s.

1. On the computer that has the weights in `backend/models/`: `pip install modal` (any Python 3.10+, a separate venv is
   fine), sign up at modal.com with GitHub or Google, and run `modal token new` once.
2. From the repository root: `<that python> deploy/model-server/publish.py modal`. It assembles `deploy/model-server/`
   with the backend code and the weights (about 380 MB), builds the image on Modal (about 10 minutes the first time) and
   deploys the public endpoint `https://<workspace>--krishinexus-models.us-east.modal.run`; `/health` there lists the
   installed models.
3. On Render, set `KNX_MODEL_SERVER_URL` to that address in the service's **Environment** tab (it names your Modal
   workspace, so it stays out of the public `render.yaml`); saving it redeploys. Optional: a Modal secret holding a
   random `KNX_MODEL_SERVER_TOKEN`, attached to the function, plus the same value on Render, so only the demo can call it.
4. An idle container shuts down after an hour and the next call waits about 30 seconds for it to start (a first photo
   took 50 s on the demo, against 7.5 s warm). To keep it
   warm during judging only, add a repository variable `MODEL_SERVER_URL` with the address; the keep-awake workflow then
   pings it too. Warm around the clock it would use up the monthly credit in under two weeks (Modal then
   stops it and the demo falls back), so delete the variable afterwards.

`publish.py cloud-run` deploys the same folder to Google Cloud Run (the project needs billing), and
`publish.py hf <user>/krishinexus-models` to a Hugging Face Docker Space (needs a PRO account).

Check it with `backend/.venv/Scripts/python -m tests.check_model_server` (from `backend/`), which runs the server
in-process against a node without weights, and the fallbacks when it stops answering.

### The advisor language model

A language model words the farmer's Bangla reply (`backend/agents/answer_engine.py`). The agents and tools still
decide. The model only writes the sentences, and a guard shows its text only when every number in it is one of the
facts, its decision is the agents' and it is plain Bangla. No third-party LLM API is called: the model is open weights
on our own server, the Modal app `krishinexus-llm` (`deploy/model-server/modal_llm.py`).

The server has two parts, so that junk traffic can never keep the model container alive:
- The front (`deploy/model-server/llm_front.py`, a quarter of a CPU) is the only part the internet reaches. It serves
  `GET /api/tags`, `GET /api/ps`, `POST /api/generate` and `GET /health`, and nothing else of Ollama's API (no pull,
  delete, create, chat or embeddings).
- The model container runs Ollama 0.40.19 on 16 reserved CPU cores with 32 GiB. It starts only when the front asks,
  and sleeps after 10 idle minutes.

It serves `gemma4:26b-a4b-it-qat`, which words the replies, and the fine-tuned `krishi-bangla:latest` beside it.
Gemma 4 26B-A4B is a mixture-of-experts model that uses about 4B of its 26B parameters for each token. The tag is
Google's quantization-aware 4-bit build (16 GB), which is what makes it usable on CPUs.

Deploy it from the repository root, with a Python that has `modal` installed and `modal token new` done:

```bash
modal deploy deploy/model-server/modal_llm.py                                     # the endpoint; prints its URL
modal run deploy/model-server/modal_llm.py::pull --models gemma4:26b-a4b-it-qat   # download the model into the volume
modal volume put krishinexus-ollama backend/models/lora/krishi-bangla-q8_0.gguf /import/krishi-bangla-q8_0.gguf
modal volume put krishinexus-ollama backend/models/lora/Modelfile /import/Modelfile
modal run deploy/model-server/modal_llm.py::create                                # register the fine-tuned krishi-bangla
```

How a node finds it (`backend/config.py`):
- `KNX_OLLAMA_HOST` is the server's address. When it is unset and `KNX_MODEL_SERVER_URL` contains
  `--krishinexus-models.`, the node uses that address with `--krishinexus-llm.` in its place, so the Render service
  needs no new variable. Otherwise the host is `http://localhost:11434`. If the URL that `modal deploy` printed is not
  the derived one, set `KNX_OLLAMA_HOST` to it.
- `KNX_ADVISOR_MODEL` is the model that words replies (default `gemma4:26b-a4b-it-qat`).
- `KNX_ADVISOR_TIMEOUT_S` is how long the node waits for a reply (default 45).

The front lists a model only while the container is up with it, so a node never waits on a cold start: the front asks
the container to start for the next question. When the advisor is asleep, slow or over its budget, or its reply fails
the guard, the farmer gets the rules reply (fixed Bangla sentences) and the response says so in `answer.engine`,
`answer.guard` and `answer.reason`.

Measured on the 16 CPU cores with six Bangla test cases:

| | `gemma4:26b-a4b-it-qat` |
|---|---|
| Reads a prompt | about 125 tokens a second |
| Writes | about 18 tokens a second |
| Decision reply | 8–11 s (4–5 s when the prompt prefix is cached) |
| Cited advice | about 14 s |
| Cold start | about 90 s |
| Invented numbers | none in any of the six cases |

| Compared on the same six cases | Result |
|---|---|
| `gemma4:e4b` | decisions in 7 s, but it softened limits and dropped product names |
| `gemma4:12b` | 15–26 s |
| Gemma 4 26B-A4B, q4_K_M build | same quality, wrote at 10 tokens a second |
| Qwen 3.6 35B-A3B | good Bangla, 18–28 s, drifted from its sources twice |

Limits, all enforced by the front:
- Per caller address: 30 generations and 240 reads a minute. The node is one address for all its visitors.
- A reply holds at most 512 tokens (`num_predict`); prompt and system together at most 24,000 characters.
- Compute budget: 8 hours a day and 16 hours a month of model-container time. Past either, the front stops waking the
  model until midnight UTC or the next month. `GET /health` reports the seconds used and whether a budget is spent.
- The front checks no caller token, so keep its URL unpublished (`modal_llm.py` says what to add for a public URL).

| Status | Meaning |
|---|---|
| 503 | the model is asleep and has been asked to start, or a budget is spent |
| 429 | rate limit |
| 504 | no answer within 60 s |
| 404 | a model this server does not serve |
| 413 | prompt and system too long |
| 422 | bad request body |
| 502 | the model runtime returned an error |

Cost: about $1 an hour while the model container is up, so the budgets cap it near $8 a day and $16 a month. Modal's
Starter plan includes $30 of compute a month; the monthly cap leaves the rest of that credit to the other model server.

It runs without a GPU, because Modal gives GPUs only to workspaces with a payment method. With one, set `GPU = "L4"` in
`modal_llm.py` and deploy again.

Check the front without Modal: `backend/.venv/Scripts/python deploy/model-server/tests/check_llm_front.py`. It puts a
fake model container behind the front and tests the routes, the caps, the rate limit and both budgets.

## Check the hosted demo

```bash
URL=https://krishinexus-os.onrender.com
curl -s $URL/health
curl -s -o /dev/null -w "%{http_code}\n" $URL/os/field
curl -s $URL/api/docs | grep -c swagger-ui
for i in $(seq 31); do curl -s -o /dev/null -w "%{http_code} " -X POST $URL/market/bids/lock -H "Content-Type: application/json" -d "{}"; done; echo
```

Expect `"status":"ok"`, `200`, `1`, then thirty `401` (the lock needs a session; the limiter counts the request first) and one `429`. The last check blocks your own writes for a
minute. If no `429` appears, the limiter is not seeing one address per visitor; report it before judging starts.
While you are blocked, a write from another network (a phone hotspot) should still get `422`; if it gets `429`,
the limit is shared by every visitor, which is safe but stricter. Then open `/os`, run a farmer request, and watch
the agent trace stream in the command centre (a WebSocket).

## Google Cloud Run (alternative)

Cloud Run needs a Google Cloud project with billing turned on (a card), but gives a full CPU.

1. Push the repository, including `deploy/`, to GitHub. The build downloads `main`.
2. At console.cloud.google.com, create a project (for example `krishinexus-demo`) and link a billing account (a
   card; new accounts get trial credit). Under Billing → Budgets & alerts, create a $5 budget with email alerts.
3. Install the Google Cloud CLI (cloud.google.com/sdk/docs/install), run `gcloud init`, sign in and choose the
   project.
4. Let Cloud Build deploy to Cloud Run. Get the project number with
   `gcloud projects describe <project-id> --format="value(projectNumber)"`, then run:

```bash
gcloud projects add-iam-policy-binding <project-id> --member="serviceAccount:<project-number>-compute@developer.gserviceaccount.com" --role="roles/run.builder"
```

5. From the repository root, deploy. Answer `y` when gcloud offers to enable the Cloud Run, Cloud Build and Artifact
   Registry APIs and to create the `cloud-run-source-deploy` repository.

```bash
gcloud run deploy krishinexus-os --source deploy/cloudrun --region asia-south1 --allow-unauthenticated --max-instances 1 --concurrency 250 --timeout 3600
```

> Since 20 November 2026 the Dockerfile builds from the repository root, the host's own checkout of the deployed
> commit, instead of downloading a source archive from GitHub. For Cloud Run, build the image from the root with
> `docker build -f deploy/cloudrun/Dockerfile .` (or a Cloud Build config doing the same) and deploy that image;
> `--source deploy/cloudrun` alone no longer has the source it needs.

6. The command prints the service URL (`https://krishinexus-os-….asia-south1.run.app`). Give the judges that URL, and
   run the checks above against it.

What the flags do:
- `--allow-unauthenticated` makes the URL public.
- `--max-instances 1` keeps every visitor on one instance, since the demo state lives in memory. It also caps the
  bill at one instance.
- `--concurrency 250` lets one instance hold every open tab, because each tab keeps a WebSocket open.
- `--timeout 3600` lets a WebSocket stay open 60 minutes (the maximum) before the page reconnects.
- asia-south1 (Mumbai) is the closest region to Dhaka and is priced as Tier 1.

Cost:
- Each open tab keeps a WebSocket to the trace stream. Cloud Run bills an instance for as long as any WebSocket is
  open, so the service is billed whenever at least one visitor has the page open.
- The monthly free tier covers roughly 50 to 65 such hours at 1 vCPU and 512 MiB. After that it costs about
  $0.07 an hour; these are third-party figures, because Google's pricing page could not be read when this was
  written.
- With one instance at most, a tab left open all month costs about $50. The budget alert warns long before that.
- When no one has had the page open for 15 minutes, the instance stops. The next visitor waits a few seconds for
  it to start, and the demo state (truck pools, escrows, injected anomalies, storage bookings) starts fresh.
- Update by pushing to GitHub and running the deploy command again. After judging, delete the service:

```bash
gcloud run services delete krishinexus-os --region asia-south1
```
