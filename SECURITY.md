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
- Passwords (PBKDF2, 200,000 rounds; five wrong ones lock an account for 15 minutes) and KYC numbers (stored as keyed
  digests, shown only as the last four digits or masked).
- Sessions: HMAC-signed tokens that expire after 12 hours; disabling an account ends its sessions.
- Signed receipts and certificates: a per-boot key on the hosted server unless the host sets `KNX_RECEIPT_SIGNING_KEY`.
- The node itself, a free instance with a fraction of a CPU and 512 MB: per-visitor rate limits, request-body caps,
  caps on open WebSockets and market streams, single-flight evaluation runs, bounded stores.
- Shared demo state (lots, bids, escrows, truck pools) against corruption: every store is written atomically.
- The answer engine against prompt injection in a farmer's question or a retrieved passage
  (`backend/guardrails/prompt_shield.py`), behind the guard that checks every number and decision against the tools.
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
  `X-Forwarded-For`. A host whose edge sets another trusted header names it in `KNX_CLIENT_IP_HEADER`.
- **Content security policy.** The site's pages allow scripts, styles, fonts, images, media and connections from their
  own origin only (`SITE_CSP` in `serve.py`). A new outside origin (a CDN, map tiles, analytics) must be added there.
  API responses keep `frame-ancestors 'none'` only, because `/api/docs` loads Swagger UI from a CDN.
- **No cookies.** The web app keeps its session token in `localStorage` and sends it as a bearer header, so there is
  no cookie to steal or to ride cross-site; the CSP limits what injected script could reach.

## Hardening review

Review of `b1687ae` (security and robustness workstream). Lines refer to that commit. Severity: high, medium, low.

| # | Where | Finding | Severity | Status |
|---|---|---|---|---|
| 1 | `backend/main.py:696`, `:702`, `:708`, `:538` | `/evals/run-regression`, `/evals/metrics?refresh`, `/evals/holdout?refresh` and `/automation/n8n/daily-dam-sync` ran the whole job for every request; a few concurrent calls kept the CPU busy for everyone. | high | fixed: single-flight with a short reuse window (`_single_flight`) |
| 2 | `deploy/cloudrun/serve.py:100` | On Render the rightmost public `X-Forwarded-For` address is a Cloudflare server: visitors shared rate buckets with strangers, and one client's requests spread over many buckets. | medium | fixed: `CF-Connecting-IP` on Render (`trusted_ip_header`) |
| 3 | `backend/main.py:533` | `POST /automation/truck-pools/reset` was open: anyone could wipe every visitor's pool joins. | medium | fixed: admin only |
| 4 | `backend/main.py:383`, `backend/optimization/token_compressor.py:356` | `/optimization/compress` deduplicates in quadratic time over an unbounded chunk list, on the event loop. | medium | fixed: 1,000-chunk cap (422), runs in the thread pool |
| 5 | `backend/auth.py:228` | No limit on password guesses per account beyond the per-address bucket. | medium | fixed: 5 failures in 15 min lock the account (429, `Retry-After`); not the address |
| 6 | `backend/auth.py:388` | `login` was `async` and ran PBKDF2 on the event loop: every login stalled all requests. | medium | fixed: runs in the thread pool |
| 7 | `backend/market_bids.py:148` | `escrows.json` was rewritten in place (a crash leaves it truncated) and receipts grew without bound. | medium | fixed: temp file + `os.replace`, newest 1,000 kept |
| 8 | `deploy/cloudrun/serve.py:59` | Sign-ups shared the 20-a-minute account bucket: one address could use up the node's 500 sign-ups in 25 minutes. | medium | fixed: own bucket, 10 per 10 minutes |
| 9 | `deploy/cloudrun/serve.py:182`, `backend/marketplace.py:59` | No per-visitor cap on open connections: one address could hold all 200 market streams and any number of trace sockets. | medium | fixed: 50 per visitor, 400 per node (503 / close 1013) |
| 10 | `backend/agents/tracing.py:54` | The trace broadcaster awaits each socket in turn: a client that stops reading stalls every agent run. | medium | mitigated: `serve.py` gives up a socket send after 10 s and the broadcaster drops it; concurrent sends belong in `tracing.py` |
| 11 | none (no module) | Nothing filtered prompt injection (chat-template tokens, forged tool blocks, "ignore previous instructions", Bangla and Banglish forms) from text that reaches a model. | medium | added `guardrails/prompt_shield.py`; the answer engine does not call it yet |
| 12 | `backend/auth.py:344` | `hmac.compare_digest` on `str` raises `TypeError` for a forged token with non-ASCII characters: a 500 instead of a 401. | low | fixed: compares bytes |
| 13 | `backend/auth.py:123`, `:132`, `:118`-`:135` | Admin-set passwords could be 6 characters; the published demo password and common ones were accepted at sign-up; auth bodies took unknown fields. | low | fixed: 8 characters, common and identity-number passwords refused, `extra="forbid"` |
| 14 | `backend/marketplace.py:796` | `Last-Event-ID` passed `str.isdigit()` for digits like "²" or 5,000-digit strings, and `int()` then raised: a 500. | low | fixed: `[0-9]{1,19}` |
| 15 | `deploy/cloudrun/serve.py:75` | Rate buckets were never dropped: memory grew with every new address. | low | fixed: idle buckets dropped past 10,000 |
| 16 | `deploy/cloudrun/serve.py:182` | The trace WebSocket accepted any `Origin` and messages up to the server's limit. | low | fixed: same origin or a listed CORS origin (else 1008); over 4 KB closes it (1009) |
| 17 | `deploy/cloudrun/serve.py:69` | The site had no content security policy beyond `frame-ancestors`. | low | fixed: `SITE_CSP` |
| 18 | `deploy/cloudrun/serve.py:86` | A missing `/download/` file returned the app shell as an attachment named after the URL (`/download/setup.exe`). | low | fixed: 404 |
| 19 | `deploy/cloudrun/Dockerfile:26`, `:38` | `--proxy-headers` with `FORWARDED_ALLOW_IPS="*"` lets a client set the address uvicorn logs; uvicorn buffers WebSocket messages up to 16 MB before `serve.py` sees them. | low | open: `serve.py` no longer relies on that address; `--ws-max-size 65536` would cap the buffer |
| 20 | `backend/automation/workflows.py:375` | A join that overflows a full truck pool opens a new pool, with no cap on their number. | low | open: rate-limited writes bound it; cap belongs in `workflows.py` |
| 21 | `backend/schemas/api_models.py:38` | `CompressRequest.chunks` has no length limit in the schema. | low | mitigated by #4 and the 512 KB body cap |
| 22 | `backend/auth.py:261`, `:263` | Sign-up answers 409 for a registered national ID or phone, which tells whether it is registered. | low | accepted: sign-up bucket limits it; the error helps a real farmer |
| 23 | `backend/auth.py:38`, `:340` | A password change does not end sessions already issued; they expire within 12 hours. | low | accepted for the demo (disabling an account does end them) |
| 24 | `backend/evals/regression_suite.py:557`, `:601` | A regression run injects anomalies into the live store for a moment, visible to other visitors. | low | mitigated by #1 (one run at a time) |
| 25 | `backend/main.py:652`, `:579` | `/edge/local-inference` spends the model server's budget and `/edge/grade-crop` takes 8 MB photos; both are only in the per-visitor AI bucket. | low | accepted: the model server has its own limits; memory under many photos is unmeasured |

Checked and found sound: static files stay inside the site folder (`check_serve.py` tries encoded `..` paths); every
outbound URL is fixed in code or set by the host, so no request goes where a visitor points it; logs carry scrubbed
text only; CORS lists no origin on the hosted server.

Checks: `backend/tests/check_security.py` and `deploy/cloudrun/tests/check_serve.py` cover every fixed item, and each
fails on `b1687ae`.

## Dependency audit

`.github/workflows/security-audit.yml` runs weekly and when a lockfile changes. Last run by hand (3 Dec 2026):
`pip-audit -r backend/requirements.lock --no-deps --disable-pip` found no known vulnerabilities, and
`npm audit --omit=dev` in `frontend/` found 0.

## Secrets and configuration

- Never commit `.env` files, keys or tokens. Only `.env.example` files are tracked, with empty or local-demo values.
- Production (`KNX_ENV=production`, set by the hosted server) refuses to start without its own
  `KNX_RECEIPT_SIGNING_KEY`, and allows no cross-origin browser calls unless `KNX_CORS_ORIGINS` lists them.
- The Docker Compose data services and Ollama bind to `127.0.0.1`; their default passwords are for local use only.
- Dependabot opens weekly update pull requests for npm, pip, pub, Docker and GitHub Actions. Check dependencies by
  hand with `npm audit` (in `frontend/`) and `pip-audit -r backend/requirements.lock`.
