# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

- GitHub: **Security → Report a vulnerability** on this repository (private advisory), or
- contact the team lead, Tanvir Hossin ([@HTanvir0011](https://github.com/HTanvir0011)).

Include the affected route, page or file, steps to reproduce, and the impact you expect. We aim to reply within
3 working days and to fix confirmed issues before disclosing them.

## Supported versions

| Component | Supported |
|---|---|
| `main` branch and https://tanvir.health | yes |
| Android app, latest build from https://tanvir.health/download/ | yes |
| Older builds and forks | no |

## Threat model

**What is protected.**

- The admin account and admin actions (approving accounts, managing users, re-seeding truck pools): on a public host
  only `KNX_ADMIN_PASSWORD` opens them.
- Passwords (PBKDF2, 200,000 rounds; five wrong ones from one visitor pause that visitor's logins to the account for
  15 minutes, so a stranger can't lock the owner out) and KYC numbers (stored as keyed digests, shown only as the last
  four digits or masked).
- Sessions: HMAC-signed tokens that expire after 12 hours; disabling an account ends its sessions.
- Signed receipts and certificates: a per-boot key on the hosted server unless the host sets `KNX_RECEIPT_SIGNING_KEY`.
- The node itself, a free instance with a fraction of a CPU and 512 MB: per-visitor rate limits, request-body caps,
  caps on open WebSockets and market streams, sockets that never make the server wait, one heavy evaluation run at a
  time within half the CPU, a pixel cap on photos, bounded stores.
- Shared demo state (lots, bids, escrows, truck pools) against corruption: every store is written atomically.
- The answer engine against prompt injection in a farmer's question or a retrieved passage: it passes both through
  `backend/guardrails/prompt_shield.py` (#11), and the guard still checks every number and decision against the tools.
- Visitors' browsers: a content security policy that allows only this origin, no framing, no MIME sniffing.

**Who we defend against.** An anonymous visitor or script with no account; a signed-up farmer, buyer or driver
reaching past their role; a web page a visitor opens that tries to use their session or the live socket; text in a
question or a library passage that tries to give the model orders.

**Out of scope.** A compromised host or hosting account, the separate model server's own defences, a stolen phone,
and real money (there is none).

## What the demo deliberately leaves open

KrishiNexus OS is a competition demo. These are design choices, not vulnerabilities:

- **Demo login.** Seeded accounts share a published password and quick login needs none. On a public host
  `KNX_ADMIN_PASSWORD` protects the admin account; quick login and the demo password never open it. Quick login
  therefore also tells anyone whether an account ID exists.
- **Open read routes.** Most read endpoints, the live agent trace and the evaluation runs need no login so judges can
  explore. Writes, sign-ups, logins and heavy AI calls are rate-limited per visitor on the hosted server
  (`deploy/cloudrun/serve.py`).
- **Open demo controls.** Anyone can inject or clear a simulated anomaly (`POST /mcp/simulate-anomaly`,
  `DELETE /mcp/anomalies`) to see the agents react; both are in the per-visitor write bucket.
- **Simulated money.** Escrow and bKash, Nagad, Rocket or Upay payouts are simulated; no payment API is called.
- **Debug-signed Android APK.** It installs by sideloading; a store release needs a real signing key.

## Hosted server notes

- **Who a visitor is.** Rate limits and connection caps count per visitor address (IPv6 per /64). On Render, where
  `RENDER` is set, that is `CF-Connecting-IP`, which Render's Cloudflare edge overwrites; `X-Forwarded-For` there ends
  with the Cloudflare server that relayed the request, not the visitor. Elsewhere it is the rightmost public address in
  `X-Forwarded-For`. A host whose edge sets another trusted header names it in `KNX_CLIENT_IP_HEADER`. `serve.py`
  hands the same visitor to the API (the request scope's `knx.visitor`), where the login pause and the escrow book
  use it; without `serve.py` (a local run, the compose stack) they fall back to the connection's address.
- **Content security policy.** The site's pages allow scripts, styles, fonts, images, media and connections from their
  own origin only (`SITE_CSP` in `serve.py`). A new outside origin (a CDN, map tiles, analytics) must be added there.
  API responses keep `frame-ancestors 'none'` only, because `/api/docs` loads Swagger UI from a CDN.
- **No cookies.** The web app keeps its session token in `localStorage` and sends it as a bearer header, so there is
  no cookie to steal or to ride cross-site; the CSP limits what injected script could reach.

## Hardening review

Review of `b1687ae` (security and robustness workstream). Lines refer to that commit. Severity: high, medium, low.

| # | Where | Finding | Severity | Status |
|---|---|---|---|---|
| 1 | `backend/main.py:696`, `:702`, `:708`, `:538` | `/evals/run-regression`, `/evals/metrics?refresh`, `/evals/holdout?refresh` and `/automation/n8n/daily-dam-sync` ran the whole job for every request; a few concurrent calls kept the CPU busy for everyone. | high | fixed (`_single_flight`): one heavy run at a time on the node, and after a run of T s the next waits another T s (at most half the CPU); callers of one job share its run; a result is reused for 5 min (regression) or 30 min (refresh, DAM sync) after the run finished; at most 3 different runs in flight, past that the job's last result or a 503; category lists normalised (at most 640 regression keys); failed and hour-old results dropped |
| 2 | `deploy/cloudrun/serve.py:100` | On Render the rightmost public `X-Forwarded-For` address is a Cloudflare server: visitors shared rate buckets with strangers, and one client's requests spread over many buckets. | medium | fixed: `CF-Connecting-IP` on Render (`trusted_ip_header`) |
| 3 | `backend/main.py:533` | `POST /automation/truck-pools/reset` was open: anyone could wipe every visitor's pool joins. | medium | fixed: admin only |
| 4 | `backend/main.py:383`, `backend/optimization/token_compressor.py:356` | `/optimization/compress` deduplicates in quadratic time over an unbounded chunk list, on the event loop. | medium | fixed: 1,000-chunk cap (422), runs in the thread pool |
| 5 | `backend/auth.py:228` | No limit on password guesses per account beyond the per-address bucket. | medium | fixed: 5 failures in 15 min from one visitor pause that visitor's password logins to the account (429, `Retry-After`), counted before the hash runs so parallel guesses get no extra tries; a stranger can't lock the owner out. A guesser with many addresses gets 5 tries per address per 15 min, within the accounts bucket |
| 6 | `backend/auth.py:388` | `login` was `async` and ran PBKDF2 on the event loop: every login stalled all requests. | medium | fixed: runs in the thread pool |
| 7 | `backend/market_bids.py:148` | `escrows.json` was rewritten in place (a crash leaves it truncated) and receipts grew without bound. | medium | fixed: temp file + `os.replace`; bounded without letting one visitor erase others' receipts: a visitor keeps its newest 50, and past 1,000 the book drops earlier days' receipts (expired bids) before today's, oldest first. Many addresses together can still push out today's oldest |
| 8 | `deploy/cloudrun/serve.py:59` | Sign-ups shared the 20-a-minute account bucket: one address could use up the node's 500 sign-ups in 25 minutes. | medium | fixed: own bucket, 10 per 10 minutes |
| 9 | `deploy/cloudrun/serve.py:182`, `backend/marketplace.py:59` | No per-visitor cap on open connections: one address could hold all 200 market streams and any number of trace sockets. | medium | fixed: 50 per visitor, 400 per node (503 / close 1013) |
| 10 | `backend/agents/tracing.py:54` | The trace broadcaster awaits each socket in turn: a client that stops reading stalls every agent run. | medium | fixed on the hosted server: `serve.py` queues each socket's frames (32 at most) for a writer task, so a publish never waits on a client, and closes a socket that falls behind or stops reading (1008). Open in the compose stack, which runs `main:app` without `serve.py`: concurrent sends in `tracing.py` would close it there |
| 11 | none (no module) | Nothing filtered prompt injection (chat-template tokens, forged tool blocks, "ignore previous instructions", Bangla and Banglish forms) from text that reaches a model. | medium | added `guardrails/prompt_shield.py` (only imperatives aimed at the model's instructions are blanked; farmer questions about rules pass unchanged); the answer engine passes farmer text and passages through it |
| 12 | `backend/auth.py:344` | `hmac.compare_digest` on `str` raises `TypeError` for a forged token with non-ASCII characters: a 500 instead of a 401. | low | fixed: compares bytes |
| 13 | `backend/auth.py:123`, `:132`, `:118`-`:135` | Admin-set passwords could be 6 characters; the published demo password and common ones were accepted at sign-up; auth bodies took unknown fields. | low | fixed: 8 characters, common and identity-number passwords refused (the 422 names the password field), `extra="forbid"` |
| 14 | `backend/marketplace.py:796` | `Last-Event-ID` passed `str.isdigit()` for digits like "²" or 5,000-digit strings, and `int()` then raised: a 500. | low | fixed: `[0-9]{1,19}` |
| 15 | `deploy/cloudrun/serve.py:75` | Rate buckets were never dropped: memory grew with every new address. | low | fixed: at most 10,000, least recently used dropped first, constant work per request |
| 16 | `deploy/cloudrun/serve.py:182` | The trace WebSocket accepted any `Origin`, any number of messages up to the server's limit, and any number of opens (each replays up to 200 events). | low | fixed: same origin or a listed CORS origin (else 1008); over 4 KB (bytes) closes it (1009), more than 5 messages in 10 s too (1008); 30 opens a minute per visitor (1013) |
| 17 | `deploy/cloudrun/serve.py:69` | The site had no content security policy beyond `frame-ancestors`. | low | fixed: `SITE_CSP` |
| 18 | `deploy/cloudrun/serve.py:86` | A missing `/download/` file returned the app shell as an attachment named after the URL (`/download/setup.exe`). | low | fixed: 404 |
| 19 | `deploy/cloudrun/Dockerfile:26`, `:38` | `--proxy-headers` with `FORWARDED_ALLOW_IPS="*"` lets a client set the address uvicorn logs; uvicorn buffers WebSocket messages up to 16 MB before `serve.py` sees them. | low | partly fixed: `--ws-max-size 8192` in `deploy/cloudrun/Dockerfile` and `backend/Dockerfile` refuses a larger frame before it is buffered; `serve.py` no longer relies on the logged address, and the `--proxy-headers` trust stays |
| 20 | `backend/automation/workflows.py:375` | A join that overflows a full truck pool opens a new pool, with no cap on their number. | low | fixed: `MAX_OVERFLOW_POOLS` (20) in `workflows.py`; a join that would open one more is refused whole with a 409 before anything changes |
| 21 | `backend/schemas/api_models.py:38` | `CompressRequest.chunks` has no length limit in the schema. | low | mitigated by #4 and the 512 KB body cap |
| 22 | `backend/auth.py:261`, `:263` | Sign-up answers 409 for a registered national ID or phone, which tells whether it is registered. | low | accepted: sign-up bucket limits it; the error helps a real farmer |
| 23 | `backend/auth.py:38`, `:340` | A password change does not end sessions already issued; they expire within 12 hours. | low | accepted for the demo (disabling an account does end them) |
| 24 | `backend/evals/regression_suite.py:557`, `:601` | A regression run injects anomalies into the live store for a moment, visible to other visitors. | low | mitigated by #1: a regression run is one of the heavy runs, so at most one at a time and at most one every 5 minutes for the landing page's request; a run still shows its test anomalies for a moment |
| 25 | `backend/main.py:579`, `backend/edge_node/optical_grader.py:387` | `/edge/grade-crop` decoded any photo whole: a 157 KB PNG declaring 12,000 x 12,000 pixels took 3.7 GB and 12.7 s. | high | fixed: the size is read from the header first and over 16 MP is a 422 (a 12 MP phone photo adds about 110 MB), and at most two photos are graded at a time |
| 26 | `backend/main.py:652` | `/edge/local-inference` spends the model server's budget; it is only in the per-visitor AI bucket. | low | accepted: the model server has its own limits |
| 27 | `backend/edge_node/bangla_voice.py:254` | Recorded audio has no duration limit before decoding. | low | open (not this workstream's file): on the hosted demo the audio is decoded on the model server; a limit belongs in `bangla_voice.py` |
| 28 | `deploy/cloudrun/serve.py:75` | `GET /evals/metrics?refresh` and `GET /evals/holdout?refresh` are not rate-limited. | low | mitigated by #1: a refresh reuses the result for 30 min after its run finished, so extra calls are cache hits; a bucket would only turn those into 429s for a room of judges behind one address |
| 29 | `backend/main.py:567`, `:578`, `:716` | `POST /market/bids/lock`, `/automation/truck-pools/join` and `/{pool_id}/transit-check` needed no session and took `farmer_id` from the body: any visitor could lock a bid, join a pool or reroute a truck as any farmer. | medium | fixed: a session is required; a farmer's session may name only its own ID (403). Other roles may name another farmer, because the buyer and bank bid screen and the app's non-farmer seats do |
| 30 | `backend/auth.py` | PBKDF2 on login and sign-up had no node-wide limit, and sign-up hashed before its duplicate checks. | medium | fixed: two hashing slots (`HASH_SLOTS`), 503 with `Retry-After` when none frees within 2 s; the cap and duplicate checks run before the hash and again, atomically, at the insert |
| 31 | `backend/marketplace.py` | 30 sign-ups with 10 open lots each filled `MAX_LOTS` and locked every farmer out. | medium | fixed: 3 open lots per self-registered account (409); seeded and admin-made accounts keep 10 |
| 32 | `backend/mcp_servers/anomaly_state.py`, `base.py`, `deploy/cloudrun/serve.py` | Unlimited injected anomalies (72 h each, read by `/health`), unlimited JSON-RPC batch length, and no rate bucket for `/mcp` calls. | low | fixed: 50 anomalies (oldest evicted), 10 requests a batch, an `mcp` bucket of 400 a minute per visitor |
| 33 | `backend/main.py:694`, `deploy/cloudrun/serve.py` | `POST /edge/tts` relays text to a third-party voice service at the generic 20 a minute. | low | fixed: own `tts` bucket, 10 a minute |
| 34 | `docker-compose.yml:38`, `:51` | The compose stack published ports 8000 and 5173 on every interface while signing with the public development key and no admin password. | medium | fixed: both bind to `127.0.0.1`. The key stays a constant, because `check_config.py` expects it and the stack's saved accounts, escrows and certificates must verify after a restart |
| 35 | `backend/main.py` (`market_bids_lock`), `backend/auth.py` | `POST /market/bids/lock` took any wallet number, so a sale for a farmer who signed up could name someone else's wallet, against the promise in the sign-up consent. | medium | fixed: the wallet must be the one that farmer registered (409), whoever asks; only the farmer's own session is told which one (masked). Demo farmers and IDs with no account have none to match. Check: `check_marketplace.py` |

Checked and found sound: static files stay inside the site folder (`check_serve.py` tries encoded `..` paths); every
outbound URL is fixed in code or set by the host, so no request goes where a visitor points it; logs carry scrubbed
text only; CORS lists no origin on the hosted server.

Checks: `backend/tests/check_security.py` and `deploy/cloudrun/tests/check_serve.py` cover every fixed item up to #34, and each
fails on `b1687ae`; `backend/tests/check_marketplace.py` covers #35.

## Dependency audit

`.github/workflows/security-audit.yml` runs weekly and when a lockfile changes. Last run by hand (3 Dec 2026):
`pip-audit -r backend/requirements.lock --no-deps --disable-pip` found no known vulnerabilities, and
`npm audit --omit=dev` in `frontend/` found 0.

## Secrets and configuration

- Never commit `.env` files, keys or tokens. Only `.env.example` files are tracked, with empty or local-demo values.
- Production (`KNX_ENV=production`, set by the hosted server) refuses to start without its own
  `KNX_RECEIPT_SIGNING_KEY`, and allows no cross-origin browser calls unless `KNX_CORS_ORIGINS` lists them.
- The Docker Compose backend, frontend, data services and Ollama all bind to `127.0.0.1`; their default passwords are for local use only.
- Dependabot opens weekly update pull requests for npm, pip, pub, Docker and GitHub Actions. Check dependencies by
  hand with `npm audit` (in `frontend/`) and `pip-audit -r backend/requirements.lock`.
