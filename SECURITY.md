# Security Policy — JIKO 自己

JIKO handles some of the most personal data a product can hold: people's
own writing, memories and late-night thoughts. Security and privacy are
core features here, not compliance paperwork.

## Reporting a vulnerability

Please report vulnerabilities **privately** — do not open a public issue
for anything exploitable.

- Use GitHub's private vulnerability reporting on this repository
  ("Security" tab → "Report a vulnerability"), if enabled.
- Include: what you found, where (file/endpoint), steps to reproduce, and
  the impact you believe it has. A proof of concept helps; please do not
  access or exfiltrate anyone else's data while testing.

We will acknowledge reports, investigate, and credit reporters who want
credit once a fix is out. There is no paid bug-bounty programme at this
stage — this is a prototype, and we would rather say that plainly.

## Scope

In scope:

- `website/` — landing and demo chat
- `services/brain/` — Python/FastAPI persona service
- `services/gateway/` — Go API gateway (auth, sessions, rate limiting)
- `crates/` — Rust/WASM on-device stylometry
- `db/` — Postgres/pgvector schema and queries
- Deployment configuration in this repo (`docker-compose.yml`, CI)

Out of scope: third-party services themselves (Supabase, Ollama, PostHog,
hosting providers) — report those to the respective vendor — and
social-engineering or physical attacks.

## How we protect data

- **On-device analysis first.** Writing-sample stylometry runs in the
  browser via Rust/WASM; the raw sample is not uploaded for analysis.
- **Local model option.** Generation can run fully locally through Ollama.
- **Secrets stay out of git.** Real values live in `.env` (git-ignored;
  see `.env.example` for the shape). CI runs **gitleaks** secret scanning
  and **Semgrep** security scanning on every push and pull request. If a
  secret is ever committed, it is rotated, not just deleted.
- **Least privilege keys.** The Supabase service-role key is server-only
  (gateway environment) and must never ship in website code; only the
  public anon key may reach the browser.
- **Analytics off by default.** PostHog only loads when a key is
  explicitly provided; no key means no tracking.

## Safety note

JIKO is a reflection companion, not a medical or crisis service, and it
makes no claim to prevent self-harm. Crisis conversations are redirected
to real humans — in India, Tele-MANAS **14416** (free, 24×7) and **112**
for emergencies. If you find a way to make the persona discourage seeking
real help, or to bypass the crisis response, treat that as a security
issue and report it through the channel above — we take it just as
seriously.

## Supported versions

This project is a pre-release prototype. Only the latest `main` is
supported; fixes land there.
