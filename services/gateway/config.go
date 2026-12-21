package main

import (
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds every knob the gateway reads from the environment.
// No secrets live in code: SESSION_SECRET and friends come from env only.
type Config struct {
	Port            string
	BrainURL        string // Python brain service (FastAPI), e.g. http://localhost:8000
	CORSOrigins     []string
	RateLimitPerMin int
	SessionSecret   string // optional; when set, session cookies are HMAC-signed
	CookieSecure    bool
	TrustProxy      bool // honour X-Forwarded-For for the client IP (only behind a real proxy)
	BrainTimeout    time.Duration
	MaxBodyBytes    int64
}

func configFromEnv() Config {
	cfg := Config{
		Port:            envOr("PORT", "8080"),
		BrainURL:        brainURL(),
		CORSOrigins:     splitCSV(envOr("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173,http://localhost:8124,http://127.0.0.1:8124")),
		RateLimitPerMin: envInt("RATE_LIMIT_PER_MINUTE", 60),
		SessionSecret:   os.Getenv("SESSION_SECRET"),
		CookieSecure:    envBool("COOKIE_SECURE", false),
		TrustProxy:      envBool("TRUST_PROXY", false),
		BrainTimeout:    time.Duration(envInt("BRAIN_TIMEOUT_SECONDS", 60)) * time.Second,
		MaxBodyBytes:    int64(envInt("MAX_BODY_BYTES", 1<<20)), // 1 MiB
	}
	if cfg.RateLimitPerMin < 1 {
		cfg.RateLimitPerMin = 60
	}
	if cfg.BrainTimeout <= 0 {
		cfg.BrainTimeout = 60 * time.Second
	}
	if cfg.MaxBodyBytes <= 0 {
		cfg.MaxBodyBytes = 1 << 20
	}
	return cfg
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int) int {
	if v, err := strconv.Atoi(strings.TrimSpace(os.Getenv(key))); err == nil {
		return v
	}
	return fallback
}

func envBool(key string, fallback bool) bool {
	switch strings.ToLower(strings.TrimSpace(os.Getenv(key))) {
	case "1", "true", "yes":
		return true
	case "0", "false", "no":
		return false
	}
	return fallback
}

func splitCSV(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// brainURL normalises BRAIN_URL: hosting platforms (Render) hand over a
// bare host:port with no scheme, which http.NewRequest would reject.
func brainURL() string {
	u := strings.TrimRight(envOr("BRAIN_URL", "http://localhost:8000"), "/")
	if !strings.Contains(u, "://") {
		u = "http://" + u
	}
	return u
}
