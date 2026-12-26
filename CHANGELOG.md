# Changelog

Newest first. Trained-model results are in [`README.md`](README.md#trained-models) and [`docs/training-plan.md`](docs/training-plan.md).

- **Team page rebuilt** (`frontend/scripts/prerender.mjs`, `frontend/src/data/team-page.json`, `frontend/public/theme.js`, `frontend/src/components/Prefs.tsx`). `/team/` follows the approved Figma design in English and Bangla, light and dark: the team's name over the village drawing, a portrait, plain role and a sentence or two for each person with a drawing of their part of the work, and a last panel that leads to the farmer's payouts and the whitepaper. The page's words have their own file, so the mobile app's team screen keeps its wording. The static team and guide pages now have the same header as the rest of the site: both languages side by side, Light, Dark or Same as device, and a menu on phones that opens without JavaScript. The language chosen there is kept when the visitor goes on to the site, and someone who arrives on a Bangla page gets the site in Bangla. The browser's Back button keeps the theme just chosen, and a keyboard user's place is never hidden under the header.
- **Workspace and admin console rebuilt** (`frontend/src/os`, `frontend/src/admin/AdminPage.tsx`, `frontend/src/data/guide.json`). Every role now has simple pages of its own from the approved Figma design, in English and Bangla, light and dark: one main action a page, a check page before anything that moves money or cannot be undone, and an address for every step. The pages are `/os/farmer`, `/os/buyer`, `/os/driver`, `/os/coop`, `/os/store` and `/os/bank`; the old addresses redirect. Judges look at every role's pages without acting for them, and keep the technical log. The one-tap bid lock is no longer on the website (the API still has it). The user guide uses the new button names.
- **Guide, whitepaper and team pages in the new design** (`frontend/src/index.css`, `frontend/src/components/AccountControls.tsx`, `frontend/src/components/Prefs.tsx`, `frontend/src/pages`, `frontend/public/theme.js`, `frontend/scripts/prerender.mjs`). These pages now share the overview's look, in light and dark, and the theme choice carries over to the static team and guide pages.
- **Login and sign-up redesign** (`frontend/src/pages/LoginPage.tsx`, `SignupPage.tsx`, `account.tsx`). Both pages follow the approved Figma design, in light and dark. Login puts the form beside the field photo, with the demo accounts below it. Sign-up is four short steps with a check of every answer before the account is made, and it ends on the account ID to write down. Each refusal from the server has its own message in both languages.
- **Overview on wide screens** (`frontend/src/story/HeroSection.tsx`, `parts.tsx`, `frontend/src/index.css`). On 16:9 screens the photo is one broad frame that fills the first screen, with the headline on one line, and the sections use 84% of the width.
- **Registered wallet on the one-tap sale** (`SECURITY.md` #35; `backend/auth.py`, `backend/main.py`, `frontend/src/components/BuyerBidsPanel.tsx`). Locking a buyer's bid now pays a farmer who signed up only into the wallet they registered, as accepting a bid already did. The buyer bids panel also offers Rocket and Upay.
- **Overview redesign** (`frontend/src/story`, `frontend/src/components/Navbar.tsx`, `frontend/src/index.css`, `frontend/scripts/prerender.mjs`). The overview follows the approved Figma page: a new logo, a hero that opens on Rahim's question and what each choice pays, one bar for where the money goes by crop and district, a farmer run beside its three payouts, simpler cold-store, flood and question sections, a demo with chapters, and pen drawings of the field. It has a dark theme (light, dark or same as the device), on the overview. The header holds the pages, the language and the account in one row, with a menu on phones, and the strip with the showcase date is gone. The explanation of the four agents moved to the whitepaper (`/docs#agents`).
- **Site follow-ups** (`frontend/src/data/footer.json`, `frontend/scripts/prerender.mjs`, `frontend/src/story`). The footer words live in one file that both the app footer and the static team and guide pages read, the Bangla price labels say "মাঠ" (field) instead of "খামার", and the dev server can show /team/ and /guide/ before the first build.
- **Public site in the bau.edu.bd layout** (`frontend/src/story`, `frontend/src/components/Navbar.tsx`, `frontend/src/pages`, `frontend/scripts/prerender.mjs`). The overview, user guide, whitepaper and team pages share a photo hero with a curved title panel, a deep-teal footer with link columns, and a deep-teal strip with the showcase date. User guide, Whitepaper and Team sit in an Explore menu at the right of a 20% shorter bar, and "Who uses KrishiNexus" is a band of photo and pattern tiles. Copy and motion were cleaned up: no looping ticker, no rainbow payout bars, bold rather than extra-bold headings, and the English fragments left in Bangla mode are translated. Gemini-generated photos and drawings are credited in `frontend/public/photos/CREDITS.txt`.
- **Mobile app brand colours** (`mobile/android/app/src/main/res/values/colors.xml`, `mobile/web/manifest.json`). The Android splash screen and launcher icon background and the web build's manifest use the same canvas `#F7F5EE` and brand green `#006A4E` as the app's own theme and the website.
- **New look, step eight** (`frontend/index.html`, `frontend/public/manifest.webmanifest`, `frontend/scripts/prerender.mjs`). The browser bar and the installed app use the brand green `#006A4E`, and the app's splash background matches the page canvas `#F7F5EE`. The app icons already match the favicon, so they are unchanged.
- **New look, step seven** (`frontend/src/admin`, `frontend/src/pages`, `frontend/src/components`, `frontend/scripts/prerender.mjs`). The whitepaper and the user guide read at 18 px with lines of about 66 characters and a contents rail, and the prebuilt guide and team pages follow the same layout and header height. The admin tables and the add-account form use the shared styles, the coloured squares behind section icons are gone, every inset ring is a plain border, and all canvas and drawing colours come from tokens or one colour file.
- **New look, step six** (`frontend/src/pages`, `frontend/src/components`). The workspace seats put their money figures first as one sheet, statuses read as icon and word, every form uses the shared fields, the cold-store 3D view takes its colours from one file and stops turning when the device asks for reduced motion, and the old amber button style is gone.
- **New look, step five** (`frontend/src/pages`). Log in and sign-up use the shared form fields with labels above, the decorative background lines are gone, quick login is a list grouped by role with one "Log in" button per account, and sign-up shows each message next to its field.
- **New look, step four** (`frontend/src/story`). The landing page is shorter and opens on a green band with the headline, the question box and the live farmer decision; the money gap, cold stores and floods, a new "who uses KrishiNexus" section, the demo, the app, the technical detail and the team follow, and the metric pills are replaced by one measured line under "Under the hood".
- **New look, step three** (`frontend/src`). The public pages have a plain white bar (User guide, Whitepaper, Team, language, network, connection and account), and the workspace and admin panel have a green side rail on desktop and a green top bar with a bottom bar on phones, so the page header no longer fills the phone screen.
- **New look, step two** (`frontend/src`). All text uses one type scale instead of hand-set sizes, statuses read as icon and word instead of coloured pills, the purple colour and pulsing dots are gone, and faint grey text is darker so it stays readable.
- **New look, step one** (`frontend/src`). The web app has the Krishi Wallet colour palette, a new type scale (Bangla text slightly larger) and softer borderless cards, the first step of the web overhaul.
- **Cold-start resilience** (`frontend/src`). Login now waits for the server to wake, sessions survive a wake-up, expired sessions return to the login page, and a failed page load shows a reload prompt instead of a blank page.
- **Honest data, phone fixes and a lighter workspace** (`frontend/src`). A banner says when sample data is showing because the server is not answering (admin truck-pool reset is disabled then), log out is reachable at every width, the language choice is remembered (Bangla by default on a Bangla browser), each seat and the 3D twin load only when needed and pause when hidden, hidden tabs stop polling, and screen readers and keyboard users get a skip link, page focus and arrow-key toggles.

## Backend hardening (4 December 2026)

- **Security-audit fixes** (`SECURITY.md` #19, #20, #29 to #34). `POST /market/bids/lock`, the truck-pool join and the
  transit check now need a session, and a farmer's session may name only its own farmer ID (403); other roles keep
  acting for a farmer, as the buyer and bank bid screen and the mobile app do. Password hashing is limited to two at a
  time node-wide (503 with `Retry-After`), and sign-up checks duplicates before it hashes. A sign-up may hold 3 open
  lots, the node 20 overflow truck pools, 50 injected anomalies; a JSON-RPC batch has at most 10 requests. `serve.py`
  gains an `mcp` bucket (400 a minute) and a stricter `tts` one (10 a minute); uvicorn takes WebSocket frames of 8 KB at
  most; the compose stack's ports bind to `127.0.0.1`. Checks: `check_security.py`, `check_auth.py`,
  `check_marketplace.py`, `check_serve.py`.

## Answer engine, advisor language model, wider knowledge library and hardening (3 December 2026)

- **Answer engine** (`backend/agents/answer_engine.py`). The agents still decide; a language model now words the
  farmer's Bangla reply, behind a guard. Its text is shown only when every number in it is one of the tools' facts, its
  decision is the agents', it is plain Bangla and it was not cut off. Farming questions are answered from the knowledge
  library and cite the documents used (`[DOC-ID]`); when the library has nothing, the reply is general guidance that
  gives no doses, prices or other numbers, followed by the Krishi Call Centre helpline. When the model is asleep, slow
  or fails the guard, the farmer gets the rules reply (fixed Bangla sentences) and the response says so
  (`answer.engine`, `answer.guard`, `answer.reason`). No third-party LLM API is called. `GET /edge/model-status`
  reports which of the five trained models can answer. Check: `backend/tests/check_answer.py`.
- **Advisor model server** (`deploy/model-server/modal_llm.py`, Modal app `krishinexus-llm`). Ollama 0.40.19 on 16
  reserved CPU cores (32 GiB, no GPU), started on demand and asleep after 10 idle minutes, behind a front
  (`llm_front.py`) that exposes only `/api/tags`, `/api/ps`, `/api/generate` and `/health`. The front rate-limits per
  caller (30 generations and 240 reads a minute), caps a reply at 512 tokens and a prompt at 24,000 characters, and
  stops waking the model past 8 compute hours a day or 16 a month. Check: `deploy/model-server/tests/check_llm_front.py`.
- **The model** is `gemma4:26b-a4b-it-qat` (Gemma 4 26B-A4B, Google's quantization-aware 4-bit build); the fine-tuned
  `krishi-bangla` is served beside it. Measured on the 16 cores with six Bangla cases: it reads a prompt at about 125
  tokens a second and writes at about 18; a decision reply takes 8–11 s, cited advice about 14 s, a cold start about
  90 s; it invented no numbers in those cases (on the live site the guard has since replaced one reply
  that worked out a total the agents had not given). On the same cases `gemma4:e4b` answered decisions in 7 s but softened limits and
  dropped product names, `gemma4:12b` took 15–26 s, the q4_K_M build of the same model wrote at 10 tokens a second,
  and Qwen 3.6 35B-A3B took 18–28 s and drifted from its sources twice. Settings: `KNX_OLLAMA_HOST` (derived from
  `KNX_MODEL_SERVER_URL` when unset), `KNX_ADVISOR_MODEL`, `KNX_ADVISOR_TIMEOUT_S` (45 s). See `docs/deployment.md`.
- **Knowledge library: 18 to 64 documents** (`docs/knowledge-library.md`). 46 field guides were added (rice, potato,
  brinjal, chili, tomato, onion, maize, wheat, mustard, jute, lentil, and safety, weather, market, credit and helpline
  guidance), each naming its source body, and every document now has a Bangla title and summary that the retriever
  indexes. They are project summaries, not checked or endorsed by the named bodies. On 108 library questions recall@3
  is 1.000 and recall@1 is 0.898 with the dialect retriever (0.843 without); 10 of 10 off-topic questions get no
  context. With 46 more documents competing, the frozen 66-question holdout fell from 0.833 / 0.970 to 0.818 / 0.924
  (top-1 / top-3, dialect retriever installed). Check: `backend/tests/check_knowledge.py`.
- **A 14th MCP tool, `get_river_discharge_forecast`.** It reads modelled daily river discharge (GloFAS, through the
  Open-Meteo Flood API): today's value, its 7-day change, its ratio to the 30-day median and the 7-day forecast peak.
  The climate agent attaches it as flood evidence for haor districts; the breach probability, alerts, credit score and
  loan do not use it, and offline it gives no numbers. It is a model reading, not a gauge, and the UI says so.
- **FAO-56 reference evapotranspiration (ET0)** comes with the weather range tool as an irrigation hint, per day and
  as a total. The climatology fallback leaves it empty, and no decision reads it. Boro Rice also gets a price-evidence
  sentence from the `krishi-price-v1` forecast, marked indicative. Check: `backend/tests/check_live_data.py`.
- **Security hardening** (`SECURITY.md` now has a threat model and a review of 28 findings: 18 fixed, 1 answered by a
  new module, 3 mitigated, 3 accepted for the demo, 3 still open). Heavy evaluation and sync jobs run one at a time
  within half the CPU; on Render the visitor is read from `CF-Connecting-IP`; five wrong passwords pause that
  visitor's logins to the account for 15 minutes; sign-ups have their own bucket; open connections are capped per
  visitor and per node; on the hosted server the trace socket checks its origin, message size and rate, and a slow
  client no longer stalls an agent run; photos over 16 MP are refused; escrows are written atomically and capped; the
  truck-pool reset is admin only; the site sends a content security policy. A prompt shield
  (`backend/guardrails/prompt_shield.py`) blanks instructions aimed at the model in the farmer's question and the
  retrieved passages. A weekly dependency audit workflow was added. Checks: `backend/tests/check_security.py`,
  `deploy/cloudrun/tests/check_serve.py`.
- **Web app.** The landing page has an "Ask anything" box and a live strip of the five trained models, and wakes the
  model servers when it opens. The farmer seat answers any farming question and shows who worded the reply, the
  guard's result, the cited documents and a caution on general guidance; a refused question clears the old answer,
  says why in Bangla and English and honours `Retry-After`. The haor card shows the river line, labelled as modelled.
  The whitepaper gains advisor-model rows under data and safety, an answer-writing row and a comparison with
  Farmer.Chat, Plantix, KissanAI and DeHaat, and drops the pilot and physical-network claims. Fields have a single
  focus ring and AA-contrast placeholders, the navbar fits tablets, the data table reads on a phone, and the Ask box
  is in the first screen on a 360 px phone.
- The README no longer says that no cloud LLM is called. It says what is true: no third-party LLM API is called, the
  wording model is open weights on our own server, its replies are checked, and the rules reply is the fallback.

## Trained models on the hosted demo (30 November 2026)

- The hosted demo (512 MB) now calls a model server for the three trained models it cannot hold: the two-stage potato
  detector (`yolov11n-krishi-bd-v2.1`), the Bangla Whisper (`krishi-whisper-bn-v1`) and the dialect retriever
  (`krishi-dialect-e5-small-v1`). The server (`deploy/model-server`) runs on Modal's free plan (2 CPUs, scales to zero;
  a photo takes about 4 s, a recording about 6 s); when it is asleep or slow, each feature falls back to what the demo
  does alone and says so.
- `publish.py` deploys it to Modal, Google Cloud Run or a Hugging Face Docker Space. The server loads its models while it
  starts, before taking requests, instead of in a background thread that a scale-to-zero host would starve of CPU.
- The price monitor shows the trained `krishi-price-v1` forecasts on the hosted demo (they were missing from the image).

## Honest grading results and voice fixes (29 November 2026)

- Photo grading names the engine that graded: the trained detector's version only when it ran, otherwise
  "classical-cv (no trained model)" or "sample sweep (simulated)". New `assumed_metrics` lists what was assumed, not
  measured (moisture always; sizes without a scale), and the web and phone apps mark it.
- The "is this a spread-out lot" check runs on every photo, whichever engine grades; a detector that finds no potato
  hands the photo to the image rules instead of refusing it. The detector's small-potato warning now appears only
  where its size sweep measured that fewer than 80% of grades hold (it fired on every photo).
- Web: a photo that fails to grade clears the previous photo and grade and says why; sample results say "sample".
- Voice: the web keeps listening until the farmer taps stop and shows the words as they come; a reply to a
  follow-up question keeps what was said first (the price was lost); the follow-up can be heard; a place the
  farmer names wins over the screen's default district; the online voice waits up to 75 s.
- Kiosk speech-to-text: Whisper no longer loops (a 9 s test clip's character error fell from 0.547 to 0.167),
  reports a real confidence, and runs in a worker thread so the node keeps answering.
- Kiosk answers: when the local model's store-or-sell verdict or flood alert differs from the tool result in its
  own prompt, the tool's answer is shown (`backend/tests/check_voice.py`).
- Android app 1.2.1: tap-to-stop keeps the last words, a refused microphone says so, and an answer is read with the
  phone's Bangla voice only when the phone really has one (else the online voice).

## Repository structure and security hardening (20 November 2026)

- Layout: documentation in `docs/` (architecture contract, deployment, training plan, field-test kit, mobile design),
  self-checks in `backend/tests/` and `deploy/cloudrun/tests/`; `README.md` describes the layout, setup and checks.
- Added `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, issue and pull-request templates, `CODEOWNERS` and Dependabot.
- Working notes, assistant files and the video-production workspace are no longer tracked (`.gitignore`).
- Production (`KNX_ENV=production`, set by the hosted server) refuses the public development signing key and allows
  no CORS origins unless listed (`backend/tests/check_config.py`); Ollama binds to 127.0.0.1 in Docker Compose;
  `opentelemetry-api` 1.45.2 (CVE-2026-126360). `backend/.env.example` lists every setting.

## Mobile app 1.2.0: Krishi Wallet redesign (20 November 2026)

- The Flutter app is redesigned in a trusted mobile-money style, farmers first and Bangla first (PR #1 by Mohammed Mahmud
  Parvez): green header bands, bigger type and 48 dp targets, a labelled bottom bar, confirm sheets and receipts for
  money steps, status as icon + colour + word. Routes, API calls and texts are unchanged. Direction:
  `docs/design/mobile.md`. The APKs on https://tanvir.health/download/ are rebuilt from it.

## Mobile app in Flutter (19 November 2026)

- `mobile/` is an Android (and iOS-ready) app on the same node and accounts: farmers ask in Bangla by voice and hear the
  answer, photograph the harvest for a signed grade, and sell lots; buyers bid and verify certificates; drivers run
  deliveries with temperature logs; the bank resolves disputes. See `mobile/README.md`.

## Bangla playback in every browser (19 November 2026)

- শুনুন / Listen in Bangla now plays everywhere. The device's own Bangla voice is used where there is one (Microsoft
  Edge, Chrome on Android); elsewhere the node reads the answer through an online voice (`POST /edge/tts`): Google
  Translate's Bangla voice, or Microsoft's bn-BD neural voices if Google fails. Personal details are scrubbed first,
  Offline edge mode never calls it, and `KNX_ONLINE_TTS=off` switches it off. Docs → Data safety lists it.

## Owner review fixes: grading, voice, bids, bank desk, cold-store incidents, co-op desk (19 November 2026)

- Photo grading: without a ruler in the photo, sizes are judged against the lot itself (the default), so an even lot
  grades A instead of always C; slivers and specks are no longer counted as produce.
- Voice: a photo certificate for another crop no longer blocks the question; Bangla playback waits for the browser's
  voices and uses Bangla ones where they exist (Microsoft Edge, Chrome on Android), and says so where none do.
- Direct market: bids ranked with Highest and You marks, earlier bids folded away, lead/outbid status, quick raises.
- Truck driver: summary strip, a route bar with the truck's position, a shelf-life bar; deliveries start from the
  farmer's upazila (a same-district sale was 0 km).
- New bank desk (`/os/bank`): escrow custody, transaction history, and a dispute queue that releases, refunds or holds;
  farmers, buyers and drivers can report a problem on any sale.
- Himagar: incident control with whole-plant or single-chamber drills (grid lost with the generator starting, or a total
  blackout), an alarm, a power board and a self-checking playbook; every chamber now refreshes during an incident.
- Co-op: its own desk (how pooling works, truck pools, members' lots, dispatch), instead of the judge's command centre.

## Motion, graphics and interface polish (19 November 2026)

- Overview: a new "Five hands, or one truck" card under the live decision. It draws the five-tier markup road from the
  live syndicate tool, and when you run the agents a truck drives Rahim's routed lot to the buyer and his real net
  price lands at the end. The run now names the agent at work, and the payout bars grow in.
- Workspace: a sliding pill on the navbar and seat tabs, a crossfade between seats, a route stepper on every lot and
  delivery, a flash for newly arrived bids and a released payment, and themed selection, caret and scrollbars.
- Login: the overview's dotted ground and faint farm-to-buyer routes behind the form; role-coloured icons.
- Fix: judges can open the truck driver seat (it showed a "Request failed" alert every 8 seconds).
- Every animation respects reduced motion; nothing loops.

## Direct marketplace, truck driver seat and a voice fix (17 November 2026)

- `/os/trade`: farmers list a lot and buyers bid in the open; the farmer accepts one bid, the payment is held in a
  (simulated) escrow, and a delivery job opens. A bid under the production cost needs the farmer's confirmation.
- `/os/driver`: a truck driver takes the job, reports the load's temperature on the road (shelf-life check), and
  confirms delivery, which releases the escrow to the farmer.
- Voice: Whisper now skips non-speech (a silent clip took about 2 minutes, now under a second); the farmer app has a
  typed-question box, and falls back to the browser's speech service where the server has no speech model.

## Himagar OS, cold-storage seat (17 November 2026)

- `/os/himagar` gives a cold-storage manager one facility at a time: who holds the space (traders, plant owners,
  farmers), every chamber's temperature, humidity and rot risk beside the 3D twin, a pooled slot booking that returns an
  HMAC-signed warehouse receipt, and a shelf-life check at the chamber's live reading.
- New role `storage` with the demo account `HIMAGAR-BOG-05`; judges and admins see the seat too.

## Consent, data retention, feedback and the pilot plan (17 November 2026)

- The farmer app asks for consent, in Bangla and English, before the farmer's own voice or photo is used.
- Hidden names and phone numbers now leave the PII vault after 24 hours; nothing personal is written to disk.
- Every decision ends with "Was this advice useful?"; comments are PII-scrubbed, and admins read them at `/admin/feedback`.
- The whitepaper adds per-truck unit economics, a district break-even point and a dated pilot plan (`/docs#economics`),
  and a data, consent and safety section (`/docs#data`).
- `docs/field-test-kit.md` is the plan for the first study with farmers. No study has been run yet.
- `render.yaml` deploys the hosted demo on Render's free plan, with gzipped responses and an optional keep-awake
  workflow (`DEMO_URL`). Deploying it is a dashboard step for the repository owner.

## Demo login and admin console (15 November 2026)

- `/login`: a sign-in form (account ID and password) with one-click quick-login cards, grouped by role.
- `/admin`: an admin console with a sidebar for accounts (add, edit, disable, delete, restore the seeds), escrows and
  overview counts. The last active admin can't be removed.
- Passwords are stored as salted PBKDF2 hashes and never returned by the API. Session tokens are HMAC-signed and last
  12 hours. `backend/tests/check_auth.py` checks forged, tampered and expired tokens.
- `deploy/cloudrun/` packages the frontend and API in one container for a hosted demo, with per-visitor limits on
  writes that every visitor would see.

## Buyer bids, 1-tap escrow, truck reroute and data services (Phase 10, 10 November 2026)

- **Buyer bids** (market seat, `/os/market`).
  - Every buyer for the lot is listed, best net payout first: supermarket DCs, wholesale arats, the 66 WFP centres
    and four new agro-processors. The processors (potato flakes and chips, chili paste, a rice mill) buy grades that
    retail refuses.
  - Net payout is after pooled freight, fees and transit loss. Bids under the crop's production cost are flagged.
  - Bids are modelled from DAM hub prices, not live offers from named buyers.
- **1-tap escrow.**
  - One tap locks the best bid. The amount is held for the farmer's bKash or Nagad wallet and released when the
    delivery is weighed at the buyer's door.
  - The node recomputes the bid itself, a second tap returns the same escrow, and the receipt is HMAC-signed with the
    wallet number masked.
  - **The escrow is simulated:** no money moves and no wallet API is called. A live escrow needs a merchant agreement
    and API credentials.
- **Truck reroute on transit heat** (co-op seat, `/os/coop`).
  - The co-op enters the truck's temperature. If the produce would spoil before arrival (ETA over 75% of its
    remaining shelf life), the truck is sent to the best buyer it still reaches in time, and the escrow is locked
    again there.
  - At 38 °C a potato truck keeps its route; a green-chili truck moves from a 7.2 h buyer to a 2.0 h one.
- **Data services in Compose** (`docker compose --profile data up --build`).
  - PostgreSQL + pgvector receives the 19 knowledge chunks with the vectors the app indexes.
  - Neo4j receives the supply-chain graph.
  - n8n runs the two cron jobs in queue mode on Redis.
  - The app itself still answers from its in-process stores. This profile has not yet run on a Docker host.
- **Training update.**
  - Prompts v6 fixed storage citation (0.911 on the exported model) but store-or-sell verdicts fell to 0.895, so that
    model was not shipped.
  - Prompts v7, where the circuit breaker states whether today's price is below the floor, fixed those verdicts
    (1.000 in every check). But storage citation fell to 0.85–0.89 on 14 unseen sentences, so that model was not
    shipped either.
  - The deployed model is unchanged. All results are in `docs/training-plan.md` §6.
