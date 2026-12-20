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

## What it does

- **Talk to yourself** — a persona shaped by your writing style, memories
  and values, answering the way you would on a good day.
- **Journal and reflect** — your thoughts stop getting lost in scattered
  chats; they become the memory your second self speaks from.
- **Decide with your own values** — hard calls, answered from what *you*
  believe, not from a generic template.
- **Write in your voice** — drafts that sound like you, because the style
  model is yours.
- **Time capsule** — talk to who you were, in the words you left behind.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        W[Website<br/>landing + demo UI]
        R[Rust → WASM stylometry<br/>writing sample analysed<br/>on-device, never uploaded raw]
    end
    G[Go gateway<br/>auth · rate limit · sessions · streaming]
    B[Python brain · FastAPI<br/>RAG · embeddings · agent loop]
    DB[(Postgres + pgvector<br/>users · personas · chats · HNSW vectors)]
    L[Ollama<br/>local LLM]
    S[Supabase<br/>Google login]

    W -->|chat / API| G
    W --- R
    G --> B
    G --> DB
    G -. login .-> S
    B --> DB
    B --> L
```

| Layer | Language / tech | Real job it does |
|---|---|---|
| Website | TypeScript / HTML / CSS, GSAP + Lenis | Desktop-first scroll landing, live demo chat, login UI |
| Brain | Python, FastAPI, Sentence Transformers, LangGraph, hnswlib | The persona's mind: embeddings, RAG over your memories, agent loop (plan → retrieve → style-check → generate → self-critique) |
| Gateway | Go (chi), sqlc | API front door: auth, rate limiting, sessions, chat streaming |
| Stylometry | Rust → WebAssembly (wasm-bindgen) | Analyses your writing sample **in the browser**; the raw sample never leaves your device |
| Data | SQL, Postgres 16 + pgvector | Users, personas, chats, feedback, usage — and HNSW vector search inside Postgres |
| Model | Ollama (local LLM) | Generation that can stay fully on your machine |

Each language is here because it has a real job, not for show: Python for
the ML ecosystem, Go for a fast concurrent gateway, Rust/WASM for private
on-device analysis, SQL where the data actually lives.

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
| postgres | localhost:5432 | Postgres 16 + pgvector |

Database migrations in `db/migrations/` run automatically the first time
the Postgres volume is created. To start over from an empty database:
`docker compose down -v && docker compose up --build`.

Ollama is expected on the host (`OLLAMA_HOST`, default
`http://host.docker.internal:11434` inside compose) so the model and your
words stay on your machine. Pull a model first, e.g. `ollama pull llama3.1:8b`.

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
pip install -r requirements.txt
uvicorn main:app --reload --port 8000   # entrypoint per services/brain
```

**Gateway** (Go):

```bash
cd services/gateway
go run .                                # listens on :8080
```

**Database** (Postgres + pgvector, if you don't run the full compose):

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
wasm-pack build --target web            # output pkg/, loaded by the website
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

- **Your writing sample is analysed on your device.** Rust compiled to
  WebAssembly runs the stylometry in your browser; the raw sample is not
  uploaded for analysis.
- **The model can be fully local** via Ollama — generation does not have to
  leave your machine.
- **Analytics are off by default.** The site is PostHog-ready, but PostHog
  only loads if a `POSTHOG_KEY` is provided in the environment; with no
  key, nothing is tracked.
- Secrets live in `.env` (git-ignored) and in CI secret scanning
  (gitleaks), never in source.

## Status — honest version

This is a working prototype being built in the open, one piece at a time:

- ✅ **Website** — desktop-first landing (hero, story, WHO/India report
  with the honest 36-second counter, answer, Try Demo) is live in
  `website/`.
- ✅ **Demo chat** — works today with a **local fallback**: replies are
  generated in your browser, rule-based, mirroring your language
  (English/Hinglish), with the crisis safety response built in. It is
  clearly labelled as a demo in the UI.
- 🔌 **Login** — Google sign-in UI is in place and **Supabase-ready**:
  provide `SUPABASE_URL` / `SUPABASE_ANON_KEY` to wire it up. The demo
  build creates no account.
- ✅ **Brain, gateway, database, Rust WASM** — built and tested locally
  under `services/brain`, `services/gateway`, `db/` and `crates/`; the
  website demo uses them when they are running and falls back to local
  replies when they are not. Personas are still in-memory in the brain;
  Postgres persistence is the next step.
- 🚧 **SEO** — meta/OG/Twitter tags, `robots.txt` and `sitemap.xml` are in
  place with a placeholder domain (`jiko.example.com`) to swap at deploy.

No fake numbers anywhere: the only statistics on the site are the cited
WHO/survey figures above, and the counter is honest maths from them
(871,000 ÷ 365 ÷ 24 ÷ 60 ÷ 60 ≈ 1 per 36 seconds).

## Repository layout

```
website/            Landing + demo (static; robots.txt, sitemap.xml)
services/brain/     Python/FastAPI persona service (RAG, agent loop)
services/gateway/   Go API gateway (auth, rate limit, streaming)
crates/             Rust → WASM on-device stylometry
db/                 Postgres/pgvector migrations + queries
tests/              Playwright smoke tests
scripts/            Build helpers (single-file preview, WASM, tree portrait)
docker-compose.yml  Full local stack (website, brain, gateway, postgres)
.github/workflows/  CI: python, go, cargo, playwright, gitleaks, semgrep
```

## Security

Found a vulnerability? See [SECURITY.md](SECURITY.md) — please report it
privately instead of opening a public issue.

---

*JIKO 自己 — Meet yourself.*
