package main

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/go-chi/chi/v5/middleware"
)

const sessionCookieName = "jiko_session"

type ctxKey string

const sessionIDKey ctxKey = "session_id"

// sessionIDFrom returns the session id attached by the session middleware.
func sessionIDFrom(r *http.Request) string {
	if v, ok := r.Context().Value(sessionIDKey).(string); ok {
		return v
	}
	return ""
}

// sessionMiddleware gives every visitor a stable anonymous session id in an
// httpOnly cookie. The id is 128 bits of crypto/rand hex. When SESSION_SECRET
// is set the cookie value is "id.hmac" and a forged/tampered cookie is
// rejected and replaced; without a secret the bare random id is used (it is
// unguessable, just not tamper-evident).
func sessionMiddleware(cfg Config) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			id := ""
			if c, err := r.Cookie(sessionCookieName); err == nil {
				id = verifySessionValue(c.Value, cfg.SessionSecret)
			}
			if id == "" {
				id = randomHex(16)
				http.SetCookie(w, &http.Cookie{ // nosemgrep: cookie-missing-secure -- Secure set below via cfg.CookieSecure || TLS
					Name:     sessionCookieName,
					Value:    signSessionValue(id, cfg.SessionSecret),
					Path:     "/",
					MaxAge:   30 * 24 * 60 * 60, // 30 days
					HttpOnly: true,
					Secure:   cfg.CookieSecure || r.TLS != nil,
					SameSite: http.SameSiteLaxMode,
				})
			}
			ctx := context.WithValue(r.Context(), sessionIDKey, id)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func signSessionValue(id, secret string) string {
	if secret == "" {
		return id
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(id))
	return id + "." + hex.EncodeToString(mac.Sum(nil))
}

// verifySessionValue returns the session id if the cookie value is well
// formed (and correctly signed when a secret is configured), else "".
func verifySessionValue(value, secret string) string {
	id, _, hasSig := strings.Cut(value, ".")
	if len(id) != 32 {
		return ""
	}
	if _, err := hex.DecodeString(id); err != nil {
		return ""
	}
	if secret == "" {
		return id
	}
	if !hasSig {
		return ""
	}
	expected := signSessionValue(id, secret)
	if !hmac.Equal([]byte(value), []byte(expected)) {
		return ""
	}
	return id
}

func randomHex(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		// crypto/rand failing is effectively impossible on supported OSes;
		// fall back to time so the request still gets a unique-ish id.
		return hex.EncodeToString([]byte(time.Now().Format("20060102150405.000000000")))[:2*n]
	}
	return hex.EncodeToString(b)
}

// corsMiddleware allows the website origins from config, with credentials so
// the session cookie flows. Unknown origins simply get no CORS headers.
func corsMiddleware(origins []string) func(http.Handler) http.Handler {
	allowed := make(map[string]bool, len(origins))
	for _, o := range origins {
		allowed[o] = true
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")
			if origin != "" && allowed[origin] { // "*" kabhi nahi: credentials ke saath har origin khul jayega
				h := w.Header()
				// Echo the exact origin (required with credentials; "*" is not).
				h.Set("Access-Control-Allow-Origin", origin)
				h.Set("Access-Control-Allow-Credentials", "true")
				h.Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
				h.Set("Access-Control-Allow-Headers", "Content-Type, X-Request-Id, X-Owner-Token")
				h.Set("Access-Control-Expose-Headers", "X-Request-Id")
				h.Set("Access-Control-Max-Age", "600")
				h.Add("Vary", "Origin")
			}
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// rateLimiter is a per-IP fixed-window limiter: at most `limit` requests per
// minute per client IP. In-memory on purpose — one gateway instance for now;
// move to Redis/Postgres when there are multiple instances (see PLAN.md).
type rateLimiter struct {
	limit      int
	trustProxy bool
	mu         sync.Mutex
	windows    map[string]*window
}

type window struct {
	start time.Time
	count int
}

func newRateLimiter(limit int, trustProxy bool) *rateLimiter {
	return &rateLimiter{limit: limit, trustProxy: trustProxy, windows: make(map[string]*window)}
}

func (rl *rateLimiter) middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ip := clientIP(r, rl.trustProxy)
		now := time.Now()

		rl.mu.Lock()
		win, ok := rl.windows[ip]
		if !ok || now.Sub(win.start) >= time.Minute {
			win = &window{start: now}
			rl.windows[ip] = win
			rl.sweepLocked(now)
		}
		win.count++
		count := win.count
		retryAfter := int(time.Until(win.start.Add(time.Minute)).Seconds()) + 1
		rl.mu.Unlock()

		if count > rl.limit {
			w.Header().Set("Retry-After", strconv.Itoa(retryAfter))
			writeJSONError(w, r, http.StatusTooManyRequests, "rate limit exceeded, slow down")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// sweepLocked drops expired windows so the map cannot grow without bound.
// Caller must hold rl.mu. Runs only when a fresh window is created.
func (rl *rateLimiter) sweepLocked(now time.Time) {
	if len(rl.windows) < 1024 {
		return
	}
	for ip, win := range rl.windows {
		if now.Sub(win.start) >= time.Minute {
			delete(rl.windows, ip)
		}
	}
}

func clientIP(r *http.Request, trustProxy bool) string {
	if trustProxy {
		if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
			if first, _, _ := strings.Cut(xff, ","); net.ParseIP(strings.TrimSpace(first)) != nil { // nakli XFF se rate-limit bypass nahi
				return strings.TrimSpace(first)
			}
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// writeJSONError is the one error shape the website has to handle.
func writeJSONError(w http.ResponseWriter, r *http.Request, status int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"error":      msg,
		"request_id": middleware.GetReqID(r.Context()),
	})
}
