package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

// gateway is the public API edge for JIKO. It owns sessions, rate limiting,
// CORS and request ids, and proxies the actual persona work to the Python
// brain service (BRAIN_URL). The brain is expected to expose the same paths:
//
//	POST /v1/chat         -> BRAIN_URL/v1/chat
//	POST /v1/chat/stream  -> BRAIN_URL/v1/chat/stream  (SSE, flushed chunk by chunk)
//	POST /v1/persona      -> BRAIN_URL/v1/persona
//	GET  /v1/persona/{id} -> BRAIN_URL/v1/persona/{id}
//
// Every proxied request carries X-Session-Id (from the session cookie) and
// X-Request-Id. The brain binds a persona to that session and to the owner
// token it hands out at creation (the website sends it back as
// X-Owner-Token, forwarded below), so knowing a persona UUID alone is not
// enough to read, chat with or delete someone else's persona.
type gateway struct {
	cfg    Config
	client *http.Client // regular proxied calls, whole-request timeout
	stream *http.Client // streaming calls, no total timeout (headers only)
	log    *slog.Logger
}

func newGateway(cfg Config, log *slog.Logger) *gateway {
	transport := &http.Transport{
		MaxIdleConns:          50,
		IdleConnTimeout:       90 * time.Second,
		ResponseHeaderTimeout: 30 * time.Second,
	}
	return &gateway{
		cfg:    cfg,
		client: &http.Client{Timeout: cfg.BrainTimeout, Transport: transport},
		// A streamed reply can legitimately run long; the request context
		// (client disconnect) is what cancels it, not a fixed deadline.
		stream: &http.Client{Transport: transport},
		log:    log,
	}
}

func (g *gateway) routes() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	// No middleware.RealIP: client IP comes from clientIP(), which only
	// trusts X-Forwarded-For when TRUST_PROXY=true.
	r.Use(middleware.Recoverer)
	r.Use(corsMiddleware(g.cfg.CORSOrigins))
	r.Use(sessionMiddleware(g.cfg))

	r.Get("/health", g.health)
	r.Get("/", g.health)

	limiter := newRateLimiter(g.cfg.RateLimitPerMin, g.cfg.TrustProxy)
	r.Group(func(r chi.Router) {
		r.Use(limiter.middleware)
		r.Post("/v1/event", g.proxy(false))
		r.Post("/v1/chat", g.proxy(false))
		r.Post("/v1/chat/stream", g.proxy(true))
		r.Post("/v1/persona", g.proxy(false))
		r.Get("/v1/persona/{personaID}", g.proxy(false))
		r.Delete("/v1/persona/{personaID}", g.proxy(false))
	})

	r.NotFound(func(w http.ResponseWriter, req *http.Request) {
		writeJSONError(w, req, http.StatusNotFound, "not found")
	})
	r.MethodNotAllowed(func(w http.ResponseWriter, req *http.Request) {
		writeJSONError(w, req, http.StatusMethodNotAllowed, "method not allowed")
	})
	return r
}

// health is a liveness probe only — it deliberately does not call the brain,
// so a brain outage does not make orchestrators kill a healthy gateway.
func (g *gateway) health(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{
		"status":  "ok",
		"service": "jiko-gateway",
	})
}

// proxy forwards the request to the brain at the same path. With stream=true
// the response body is flushed to the client chunk by chunk (SSE tokens);
// otherwise it is copied through with the brain's status code.
func (g *gateway) proxy(stream bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, g.cfg.MaxBodyBytes))
		if err != nil {
			writeJSONError(w, r, http.StatusRequestEntityTooLarge, "request body too large")
			return
		}

		target := g.cfg.BrainURL + r.URL.Path
		if r.URL.RawQuery != "" {
			target += "?" + r.URL.RawQuery
		}
		upstream, err := http.NewRequestWithContext(r.Context(), r.Method, target, bytes.NewReader(body))
		if err != nil {
			writeJSONError(w, r, http.StatusInternalServerError, "could not build upstream request")
			return
		}
		if ct := r.Header.Get("Content-Type"); ct != "" {
			upstream.Header.Set("Content-Type", ct)
		}
		if accept := r.Header.Get("Accept"); accept != "" {
			upstream.Header.Set("Accept", accept)
		}
		if token := r.Header.Get("X-Owner-Token"); token != "" {
			upstream.Header.Set("X-Owner-Token", token)
		}
		upstream.Header.Set("X-Session-Id", sessionIDFrom(r))
		upstream.Header.Set("X-Request-Id", middleware.GetReqID(r.Context()))

		client := g.client
		if stream {
			client = g.stream
		}
		resp, err := client.Do(upstream)
		if err != nil {
			g.log.Warn("brain unreachable", "path", r.URL.Path, "error", err.Error(),
				"request_id", middleware.GetReqID(r.Context()))
			writeJSONError(w, r, http.StatusBadGateway, "brain service unavailable")
			return
		}
		defer resp.Body.Close()

		for _, h := range []string{"Content-Type", "Cache-Control"} {
			if v := resp.Header.Get(h); v != "" {
				w.Header().Set(h, v)
			}
		}
		if stream && w.Header().Get("Cache-Control") == "" {
			w.Header().Set("Cache-Control", "no-cache")
		}
		w.Header().Set("X-Request-Id", middleware.GetReqID(r.Context()))
		w.WriteHeader(resp.StatusCode)

		if stream {
			flushCopy(w, resp.Body)
			return
		}
		_, _ = io.Copy(w, resp.Body)
	}
}

// flushCopy copies src to w, flushing after every chunk so streamed tokens
// reach the browser as the brain produces them.
func flushCopy(w http.ResponseWriter, src io.Reader) {
	flusher, canFlush := w.(http.Flusher)
	buf := make([]byte, 4096)
	for {
		n, err := src.Read(buf)
		if n > 0 {
			if _, werr := w.Write(buf[:n]); werr != nil { // nosemgrep: no-direct-write-to-responsewriter -- proxying brain SSE bytes verbatim, content-type set by handler
				return // client went away
			}
			if canFlush {
				flusher.Flush()
			}
		}
		if err != nil {
			return
		}
	}
}
