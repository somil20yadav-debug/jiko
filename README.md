# JIKO 自己 — Meet yourself

> When you are young, you have yourself — not yet a partner.
> When you are grown, you have yourself — not yet a child.
> When you are old, you have yourself — no longer your parents.
> At every point of your life, at the end of every day, you have yourself.
> So why not meet yourself?

**JIKO** (自己, Japanese for "self, oneself") is your second self: a
reflection companion built from your own writing and your own values, that
talks back to you **in your own voice** — not in a company's voice.

Everyone will have their own AI. Most will speak in a company's voice.
Yours will speak in yours.

**Live:** https://jiko-taupe.vercel.app — scroll the story, then Try Demo
at the end. (The demo's brain runs on a free tier that sleeps; the first
reply can take 30–50 seconds while it wakes, and the demo says so and
answers locally meanwhile.)

![JIKO scroll journey — the tree and the four-ages quote](docs/journey.gif)

| The four ages | Talk to yourself (demo) |
|---|---|
| ![Quote scene: when you are young, you have yourself](docs/quote.jpg) | ![Demo home: a conversation in your own voice under the tree](docs/demo.jpg) |

## Why this exists

Technology connected everyone. And left everyone alone.

- **1 in 6** people worldwide are affected by loneliness, and an estimated
  **871,000 deaths a year** are linked to it — about one every 36 seconds
  (WHO Commission on Social Connection, 2025).
- **17–21%** of people aged 13–29 feel lonely (WHO, 2025).
- **35–43%** of urban youth and singles in India report feeling lonely
  (India surveys, 2024–25).

Today's assistants are generic: the same voice for everyone, and your own
thoughts stay scattered across chats and notes. JIKO is the opposite bet —
when nobody is around, your other self is: to talk, to think clearly, and
to take advice from your own values on hard decisions.

JIKO is a reflection tool. It is **not** a therapist, not a replacement for
people or professional care, and it makes no medical claims. See
[Safety](#safety).

## What works today

- **Landing + demo** — a desktop-first scroll landing (the honest
  WHO/India loneliness report included) leading into a live demo.
- **Upload → persona → chat** — drop your own writing (WhatsApp export
  `.txt`/`.zip`, `.eml`/`.mbox`, `.md`, plain text). Other people's lines
  are separated in your browser and never leave the device; only your
  own lines build the persona, and the persona card shows what was read
  and what was excluded before you talk to it.
- **Talk to yourself** — replies mirror your language (English/Hinglish)
  and your measured style. Generation is rule-based by default; a local
  LLM via Ollama is optional (see [Architecture](#architecture)).
- **Crisis safety** — crisis language stops the persona and points to a
  real human: Tele-MANAS **14416** and **112** (see [Safety](#safety)).

## Planned — not built yet

These are direction, not features. Nothing below exists in the code today:

- **Journal and reflect** — thoughts becoming long-term memory.
- **Write in your voice** — drafts that sound like you.
- **Time capsule** — talking to who you were.
- **Accounts and persistence** — real login, personas stored in Postgres
  (the schema in `db/` is ready; no service connects to it yet).

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        W[Website<br/>landing + demo UI]
        R[Rust → WASM stylometry<br/>typed sample analysed on-device;<br/>uploads parsed on-device,<br/>only your own lines sent]
    end
    G[Go gateway<br/>rate limit · sessions · streaming]
    B[Python brain · FastAPI<br/>RAG · embeddings · agent loop<br/>personas in memory, TTL expiry]
    DB[(Postgres + pgvector<br/>schema only — planned,<br/>nothing connects yet)]
    L[Ollama<br/>optional local LLM]

    W -->|chat / API| G
    W --- R
    G --> B
    B -.->|optional; rule-based<br/>replies without it| L
    B -.->|planned persistence| DB
```

| Layer | Language / tech | Real job it does |
|---|---|---|
| Website | TypeScript / HTML / CSS, GSAP + Lenis | Desktop-first scroll landing, live demo (upload → persona → chat; no real account — the demo entry is a labelled guest/fake login, nothing is saved) |
| Brain | Python, FastAPI; optional Sentence Transformers, LangGraph, hnswlib (`requirements-ml.txt`) | The persona's mind: embeddings, RAG over your lines, agent loop (plan → retrieve → style-check → generate → self-critique). Without the ML extras it runs on honest fallbacks — hashing embeddings, brute-force cosine memory, sequential agent nodes, rule-based replies — and `GET /health` reports which mode is active. Personas live **in memory** and expire (default 2 hours) or on delete/restart |
| Gateway | Go (chi) | API front door: rate limiting, sessions, chat streaming, proxy to the brain |
| Stylometry | Rust → WebAssembly (wasm-bindgen) | Analyses a typed writing sample **in the browser** (JS mirror as fallback); other people's lines from an upload are separated on-device and never sent anywhere |
| Data | SQL, Postgres 16 + pgvector, sqlc queries | **Schema only, planned:** migrations + queries exist in `db/`, but no running service connects to Postgres yet |
| Model | Ollama (optional local LLM) | If reachable, generation uses it; otherwise replies are rule-based. Either way `/health` says which |

Each language is here because it has a real job, not for show: Python for
the ML ecosystem, Go for a fast concurrent gateway, Rust/WASM for private
on-device analysis, and SQL ready for when persistence lands.

## Adding an API key (the honest state)

The live demo's replies are **rule-based** today — templates that mirror
your language and quote your own lines back. That is a deliberate choice,
not a missing feature: this is a student prototype, and putting a paid
API key on a public site means anyone can burn through it.

The LLM layer is built and runs **locally via Ollama**. To use it:

```bash
ollama pull llama3.2
OLLAMA_URL=http://localhost:11434 OLLAMA_MODEL=llama3.2 \
  uvicorn app.main:app --port 8000   # from services/brain/
curl http://127.0.0.1:8000/health   # reports which mode is active
```

`OLLAMA_URL` / `OLLAMA_MODEL` / `OLLAMA_TIMEOUT` are the env vars (see
[`.env.example`](.env.example)). If Ollama is unreachable the brain falls
back to rule-based replies and `/health` says `rule-based-fallback` —
it never pretends.

For a **cloud API** (Groq, Gemini, …) there is no key slot yet: it needs
a small adapter in `services/brain/app/llm.py` next to the Ollama path,
after which the key would live only in the host's environment (e.g.
Render env vars) — never in this repo, never in the browser. That
adapter has **not** been written or tested yet; claiming otherwise
would be a lie, so this README doesn't.

## Run it

### Option A — Docker (whole stack)

Requires Docker with Compose v2.

```bash
cp .env.example .env        # fill in real values; .env is git-ignored
docker compose up --build
```

| Service | URL / port | What it is |
|---|---|---|
| website | http://localhost:8124 | Landing + demo (nginx, static) |
| brain | http://localhost:8000 | Python/FastAPI persona service |
| gateway | http://localhost:8080 | Go API gateway |
| postgres | localhost:5432 | Postgres 16 + pgvector — schema only, no service uses it yet |

Database migrations in `db/migrations/` run automatically the first time
the Postgres volume is created, so the planned schema is in place. To
start over from an empty database:
`docker compose down -v && docker compose up --build`.

Ollama is optional. If you run it on the host, the brain reaches it via
`OLLAMA_URL` (default `http://host.docker.internal:11434` inside compose)
and `OLLAMA_MODEL` (default `llama3.2` — pull it first:
`ollama pull llama3.2`). Without Ollama the brain answers rule-based and
`/health` reports `rule-based-fallback`.

### Option B — Local, piece by piece

**Website only** (the demo works standalone, replies are generated locally
in the browser):

```bash
python3 -m http.server 8124 --directory website
# open http://127.0.0.1:8124
```

**Brain** (Python):

```bash
cd services/brain
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt         # core; fallbacks active
# optional real ML paths: pip install -r requirements-ml.txt
uvicorn app.main:app --reload --port 8000
# verify: curl http://127.0.0.1:8000/health
```

**Gateway** (Go):

```bash
cd services/gateway
go run .                                # listens on :8080
```

**Database** (planned persistence — schema only, nothing connects to it
yet; Postgres + pgvector, if you don't run the full compose):

```bash
docker run -d --name jiko-postgres -p 5432:5432 \
  -e POSTGRES_DB=jiko -e POSTGRES_USER=jiko -e POSTGRES_PASSWORD=change-me \
  -v "$PWD/db/migrations:/docker-entrypoint-initdb.d:ro" \
  pgvector/pgvector:pg16
```

**Rust stylometry** (WASM):

```bash
cd crates/stylometry-wasm
cargo test
wasm-pack build --target web            # output pkg/; website ships a prebuilt copy in website/vendor/stylometry/
```

All configuration is via environment variables — see
[`.env.example`](.env.example) for the full list with comments. No real
secret ever belongs in the repo; CI runs gitleaks and Semgrep on every push.

## Tests

Playwright smoke tests cover what a first visitor does: hero visible,
report counter counting, Try Demo opens, a message gets a reply, and the
crisis safety line is present.

```bash
cd tests
npm ci
npx playwright install chromium   # first time only
npm test
```

The tests serve `website/` themselves on port 8124. Set
`JIKO_BASE_URL=https://…` to run them against a deployed site instead.
`tests/qc-upload-pack.mjs` separately uploads 10 fixture formats
(WhatsApp `.txt`/`.zip`, `.eml`, `.mbox`, journal, Devanagari, injection
attempt, too-small) through the real demo against a running brain
(`:8000`) + website (`:8124`) and checks persona facts, replies and that
other people's words never leak.

Verified 2026-12-21: brain pytest **17/17**, Playwright smoke **8/8**.
QC upload pack **10/10** (no other-person leak) from the same day's
forensic pass; Rust stylometry **9/9** in CI (`cargo test`).

GitHub Actions (`.github/workflows/ci.yml`) runs, on every push and PR:
Python tests, `go vet` + `go test`, `cargo test`, the Playwright smoke
suite, a `docker compose config` validation, gitleaks secret scanning and
Semgrep security scanning.

## Safety

JIKO is built for lonely moments, so safety is part of the design, not a
footnote:

- If a conversation turns to crisis, the persona stops, speaks plainly as
  *you* talking to yourself, and pushes towards a real human: call someone
  close, or in India **Tele-MANAS 14416** (free, 24×7, government-run);
  **112** in an emergency.
- The persona never says "I am enough, you don't need people." It does the
  opposite — it nudges you back towards real people. Heavy dependence on a
  companion is a failure mode we design against, not a growth metric.
- JIKO makes no claim to prevent self-harm or save lives. No AI can
  honestly promise that, and pretending otherwise would be dangerous.
- It is not a clone of a real or deceased person, and not a therapy
  replacement.

## Privacy

- **Other people's lines never leave your device.** Uploads are parsed in
  your browser; only your own lines are sent to the brain to build the
  persona, where they live in memory only — deleted on request, expired
  after the TTL (default 2 hours), gone on restart. A typed sample's
  style is measured on-device by Rust/WASM stylometry.
- **The model can be fully local** via Ollama — and without it, replies
  are rule-based. Generation does not have to leave your machine.
- **No third-party analytics.** There is no PostHog (or any tracker) in
  the code. The only counting is three anonymous in-memory funnel numbers
  in the brain (demo opened / started / completed — no user data, no
  public counter), readable only with an internal token.
- Secrets live in `.env` (git-ignored) and in CI secret scanning
  (gitleaks), never in source.

## Status — honest version

This is a working prototype being built in the open, one piece at a time:

- ✅ **Website** — desktop-first landing (hero, story, WHO/India report
  with the honest 36-second counter, answer, Try Demo) is live in
  `website/`.
- ✅ **Demo** — upload your own writing (WhatsApp `.txt`/`.zip`,
  `.eml`/`.mbox`, `.md`, text), see the persona card (your lines read,
  everyone else's excluded on-device), then chat. Wired to the real
  brain through the gateway when they are running; replies mirror your
  language (English/Hinglish), crisis safety response built in, and if
  the brain is unreachable it falls back to local replies and says so.
  Replies are rule-based unless a local Ollama model is reachable.
- 🚫 **No real account, no public visitor counter** — by design. The demo
  entry is a labelled guest/fake login; nothing is saved. This is a
  project: open the demo, give it a few true lines, talk to yourself.
- ✅ **Brain, gateway, Rust WASM** — built and tested locally under
  `services/brain`, `services/gateway` and `crates/`. Personas are
  in-memory in the brain (TTL expiry, delete-my-data built in).
- 🚧 **Postgres persistence** — schema + sqlc queries in `db/` only; no
  service connects to it yet. That is the next step, not a shipped
  feature.
- ✅ **Live + SEO** — deployed at https://jiko-taupe.vercel.app (website
  on Vercel; Go gateway + Python brain on Render free tier, which sleeps —
  first reply can take 30–50s). Canonical/OG tags, `robots.txt` and
  `sitemap.xml` point at the real domain.

No fake numbers anywhere: the only statistics on the site are the cited
WHO/survey figures above, and the counter is honest maths from them
(871,000 ÷ 365 ÷ 24 ÷ 60 ÷ 60 ≈ 1 per 36 seconds).

## Repository layout

```
website/            Landing + demo (static; robots.txt, sitemap.xml)
services/brain/     Python/FastAPI persona service (RAG, agent loop)
services/gateway/   Go API gateway (rate limit, sessions, streaming)
crates/             Rust → WASM on-device stylometry
db/                 Postgres/pgvector schema + queries (planned, not wired)
tests/              Playwright smoke tests
docs/               README screenshots + journey GIF
scripts/            Build helpers (single-file preview, WASM, tree portrait)
docker-compose.yml  Full local stack (website, brain, gateway, postgres)
DEPLOY.md           Where it runs live (Vercel + Render) and redeploy steps
.github/workflows/  CI: python, go, cargo, playwright, gitleaks, semgrep
```

## Security

Found a vulnerability? See [SECURITY.md](SECURITY.md) — please report it
privately instead of opening a public issue.

---

*JIKO 自己 — Meet yourself.*
