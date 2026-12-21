package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func testGateway(t *testing.T, brainURL string, tweak func(*Config)) http.Handler {
	t.Helper()
	cfg := Config{
		Port:            "0",
		BrainURL:        brainURL,
		CORSOrigins:     []string{"http://localhost:3000"},
		RateLimitPerMin: 60,
		BrainTimeout:    5 * time.Second,
		MaxBodyBytes:    1 << 20,
	}
	if tweak != nil {
		tweak(&cfg)
	}
	return newGateway(cfg, slog.New(slog.NewTextHandler(io.Discard, nil))).routes()
}

func TestHealth(t *testing.T) {
	srv := httptest.NewServer(testGateway(t, "http://127.0.0.1:1", nil))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/health")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("health status = %d, want 200", resp.StatusCode)
	}
	var body map[string]string
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if body["status"] != "ok" || body["service"] != "jiko-gateway" {
		t.Fatalf("unexpected health body: %v", body)
	}
}

func TestProxyChatForwardsBodyAndSession(t *testing.T) {
	var gotPath, gotSession, gotRequestID, gotBody, gotOwnerToken string
	brain := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotPath = r.URL.Path
		gotSession = r.Header.Get("X-Session-Id")
		gotOwnerToken = r.Header.Get("X-Owner-Token")
		gotRequestID = r.Header.Get("X-Request-Id")
		b, _ := io.ReadAll(r.Body)
		gotBody = string(b)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"reply":"main tum hi hoon"}`))
	}))
	defer brain.Close()

	srv := httptest.NewServer(testGateway(t, brain.URL, nil))
	defer srv.Close()

	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/v1/chat",
		strings.NewReader(`{"message":"kaun ho tum?"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Owner-Token", "owner-token-test")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	out, _ := io.ReadAll(resp.Body)

	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("status = %d, want brain's 201", resp.StatusCode)
	}
	if string(out) != `{"reply":"main tum hi hoon"}` {
		t.Fatalf("body not passed through: %s", out)
	}
	if gotPath != "/v1/chat" || gotBody != `{"message":"kaun ho tum?"}` {
		t.Fatalf("brain saw path=%q body=%q", gotPath, gotBody)
	}
	if len(gotSession) != 32 {
		t.Fatalf("X-Session-Id = %q, want 32-char hex id", gotSession)
	}
	if gotRequestID == "" {
		t.Fatal("X-Request-Id not forwarded to brain")
	}
	if gotOwnerToken != "owner-token-test" {
		t.Fatalf("X-Owner-Token = %q, want forwarded owner token", gotOwnerToken)
	}
}

func TestProxyStreamFlushesChunks(t *testing.T) {
	brain := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		flusher := w.(http.Flusher)
		for _, chunk := range []string{"data: main\n\n", "data: tum\n\n", "data: [DONE]\n\n"} {
			_, _ = w.Write([]byte(chunk))
			flusher.Flush()
		}
	}))
	defer brain.Close()

	srv := httptest.NewServer(testGateway(t, brain.URL, nil))
	defer srv.Close()

	resp, err := http.Post(srv.URL+"/v1/chat/stream", "application/json",
		strings.NewReader(`{"message":"hi"}`))
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	out, _ := io.ReadAll(resp.Body)
	want := "data: main\n\ndata: tum\n\ndata: [DONE]\n\n"
	if string(out) != want {
		t.Fatalf("stream body = %q, want %q", out, want)
	}
	if ct := resp.Header.Get("Content-Type"); ct != "text/event-stream" {
		t.Fatalf("stream content-type = %q", ct)
	}
}

func TestBrainDownReturns502(t *testing.T) {
	srv := httptest.NewServer(testGateway(t, "http://127.0.0.1:1", nil))
	defer srv.Close()

	resp, err := http.Post(srv.URL+"/v1/persona", "application/json", strings.NewReader(`{}`))
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusBadGateway {
		t.Fatalf("status = %d, want 502 when brain is down", resp.StatusCode)
	}
}

func TestRateLimitReturns429(t *testing.T) {
	brain := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{}`))
	}))
	defer brain.Close()

	srv := httptest.NewServer(testGateway(t, brain.URL, func(c *Config) {
		c.RateLimitPerMin = 2
	}))
	defer srv.Close()

	for i := 1; i <= 2; i++ {
		resp, err := http.Post(srv.URL+"/v1/chat", "application/json", strings.NewReader(`{}`))
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("request %d status = %d, want 200", i, resp.StatusCode)
		}
	}
	resp, err := http.Post(srv.URL+"/v1/chat", "application/json", strings.NewReader(`{}`))
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusTooManyRequests {
		t.Fatalf("3rd request status = %d, want 429", resp.StatusCode)
	}
	if resp.Header.Get("Retry-After") == "" {
		t.Fatal("429 response missing Retry-After header")
	}

	// Health is exempt from the limiter.
	hresp, err := http.Get(srv.URL + "/health")
	if err != nil {
		t.Fatal(err)
	}
	hresp.Body.Close()
	if hresp.StatusCode != http.StatusOK {
		t.Fatalf("health while rate-limited = %d, want 200", hresp.StatusCode)
	}
}

func TestSessionCookieSetAndReused(t *testing.T) {
	var sessions []string
	brain := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sessions = append(sessions, r.Header.Get("X-Session-Id"))
		_, _ = w.Write([]byte(`{}`))
	}))
	defer brain.Close()

	srv := httptest.NewServer(testGateway(t, brain.URL, func(c *Config) {
		c.SessionSecret = "test-secret-not-a-real-one"
	}))
	defer srv.Close()

	resp, err := http.Post(srv.URL+"/v1/chat", "application/json", strings.NewReader(`{}`))
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	var cookie *http.Cookie
	for _, c := range resp.Cookies() {
		if c.Name == sessionCookieName {
			cookie = c
		}
	}
	if cookie == nil {
		t.Fatal("no session cookie set on first response")
	}
	if !cookie.HttpOnly {
		t.Fatal("session cookie must be httpOnly")
	}
	if !strings.Contains(cookie.Value, ".") {
		t.Fatalf("signed cookie should be id.signature, got %q", cookie.Value)
	}

	// Second request with the cookie: same session reaches the brain,
	// and no fresh cookie is issued.
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/v1/chat", strings.NewReader(`{}`))
	req.AddCookie(cookie)
	resp2, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp2.Body.Close()
	if len(sessions) != 2 || sessions[0] == "" || sessions[0] != sessions[1] {
		t.Fatalf("session not stable across requests: %v", sessions)
	}
	for _, c := range resp2.Cookies() {
		if c.Name == sessionCookieName {
			t.Fatal("valid cookie should not be re-issued")
		}
	}

	// Tampered cookie: rejected, a new session is issued.
	req3, _ := http.NewRequest(http.MethodPost, srv.URL+"/v1/chat", strings.NewReader(`{}`))
	req3.AddCookie(&http.Cookie{Name: sessionCookieName, Value: cookie.Value + "ff"})
	resp3, err := http.DefaultClient.Do(req3)
	if err != nil {
		t.Fatal(err)
	}
	resp3.Body.Close()
	reissued := false
	for _, c := range resp3.Cookies() {
		if c.Name == sessionCookieName {
			reissued = true
		}
	}
	if !reissued {
		t.Fatal("tampered cookie should trigger a fresh session cookie")
	}
}

func TestCORSPreflightAndOriginEcho(t *testing.T) {
	srv := httptest.NewServer(testGateway(t, "http://127.0.0.1:1", nil))
	defer srv.Close()

	req, _ := http.NewRequest(http.MethodOptions, srv.URL+"/v1/chat", nil)
	req.Header.Set("Origin", "http://localhost:3000")
	req.Header.Set("Access-Control-Request-Method", "POST")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("preflight status = %d, want 204", resp.StatusCode)
	}
	if got := resp.Header.Get("Access-Control-Allow-Origin"); got != "http://localhost:3000" {
		t.Fatalf("allow-origin = %q, want echoed website origin", got)
	}
	if got := resp.Header.Get("Access-Control-Allow-Credentials"); got != "true" {
		t.Fatalf("allow-credentials = %q, want true", got)
	}
	if got := resp.Header.Get("Access-Control-Allow-Headers"); !strings.Contains(got, "X-Owner-Token") {
		t.Fatalf("allow-headers = %q, want X-Owner-Token allowed", got)
	}

	// Unknown origin gets no CORS grant.
	req2, _ := http.NewRequest(http.MethodOptions, srv.URL+"/v1/chat", nil)
	req2.Header.Set("Origin", "https://evil.example")
	resp2, err := http.DefaultClient.Do(req2)
	if err != nil {
		t.Fatal(err)
	}
	resp2.Body.Close()
	if got := resp2.Header.Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("unknown origin got allow-origin %q", got)
	}
}
