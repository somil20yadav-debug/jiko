# JIKO gateway (Go)

The public API edge. It owns anonymous sessions, per-IP rate limiting, CORS
and request ids, and proxies persona work to the Python brain service
(FastAPI) at `BRAIN_URL`. Router: [chi](https://github.com/go-chi/chi).

## Routes

| Route | What happens |
| --- | --- |
| `GET /health` | Liveness probe: `{"status":"ok","service":"jiko-gateway"}`. Does not call the brain. |
| `POST /v1/chat` | Proxied to `BRAIN_URL/v1/chat`; brain status/body passed through. |
| `POST /v1/chat/stream` | Proxied to `BRAIN_URL/v1/chat/stream`, flushed chunk by chunk (SSE). |
| `POST /v1/persona` | Proxied to `BRAIN_URL/v1/persona`. |
| `GET /v1/persona/{id}` | Proxied to `BRAIN_URL/v1/persona/{id}`. |

Every proxied request carries `X-Session-Id` (from the visitor's cookie) and
`X-Request-Id`, so the brain can tie a conversation to a visitor and one id
follows a request through both services' logs. Brain unreachable → `502`
with `{"error": "...", "request_id": "..."}` — the one error shape the
website has to handle.

## Sessions

First visit sets a `jiko_session` cookie: 128-bit random id, `httpOnly`,
`SameSite=Lax`, 30 days. Set `SESSION_SECRET` and the cookie becomes
`id.hmac-sha256` — tampered cookies are rejected and replaced. `Secure` is
set automatically on TLS requests, or force it with `COOKIE_SECURE=true`.

## Rate limiting

Fixed window, per client IP, `RATE_LIMIT_PER_MINUTE` (default 60) across the
`/v1/*` routes; `/health` is exempt. Over the limit → `429` + `Retry-After`.
In-memory by design for a single instance; move it to Redis/Postgres when
the gateway scales past one box. Behind a reverse proxy set
`TRUST_PROXY=true` so the limiter keys on `X-Forwarded-For`, not the proxy.

## Run

```bash
cp .env.example .env   # adjust BRAIN_URL etc.
go run .               # or: go build -o jiko-gateway . && ./jiko-gateway
go test ./...          # health, proxy, streaming, 429, cookie, CORS
docker build -t jiko-gateway . && docker run -p 8080:8080 --env-file .env jiko-gateway
```

Config is env-only — see `.env.example`. No secrets in code or git.
