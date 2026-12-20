package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	cfg := configFromEnv()

	srv := &http.Server{
		Addr:    ":" + cfg.Port,
		Handler: newGateway(cfg, log).routes(),
		// No WriteTimeout: /v1/chat/stream responses are long-lived.
		// Header/idle timeouts still bound slow-loris style abuse.
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	go func() {
		log.Info("jiko gateway listening",
			"port", cfg.Port, "brain_url", cfg.BrainURL,
			"rate_limit_per_minute", cfg.RateLimitPerMin)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("server failed", "error", err.Error())
			os.Exit(1)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Error("graceful shutdown failed", "error", err.Error())
		os.Exit(1)
	}
	log.Info("jiko gateway stopped")
}
