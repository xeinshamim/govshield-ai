package main

import (
	"context"
	"crypto/subtle"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/govshield-ai/govshield/services/ingest/internal/schema"
	"github.com/govshield-ai/govshield/services/ingest/internal/stream"
)

const maxIngestBytes = 256 * 1024 // 256 KB per ADR-002 & STRIDE DoS control

func main() {
	listenAddr := os.Getenv("GOVSHIELD_LISTEN_ADDR")
	if listenAddr == "" {
		listenAddr = ":8081"
	}
	profile := os.Getenv("GOVSHIELD_DEPLOYMENT_PROFILE")
	if profile == "" {
		profile = "connected"
	}
	tlsCertFile := os.Getenv("GOVSHIELD_TLS_CERT_FILE")
	tlsKeyFile := os.Getenv("GOVSHIELD_TLS_KEY_FILE")
	tlsCAFile := os.Getenv("GOVSHIELD_TLS_CA_FILE")
	ingestBearerSecret := os.Getenv("GOVSHIELD_INGEST_SHARED_TOKEN")

	deduper := stream.NewEventDeduplicator(10*time.Minute, 100000)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"status":             "ok",
			"service":            "govshield-ingest",
			"version":            "0.2.0",
			"deployment_profile": profile,
			"mtls_enabled":       tlsCertFile != "" && tlsKeyFile != "" && tlsCAFile != "",
			"timestamp":          time.Now().UTC().Format(time.RFC3339),
		})
	})

	mux.HandleFunc("POST /v0/ingest", func(w http.ResponseWriter, r *http.Request) {
		hasVerifiedMTLS := r.TLS != nil && len(r.TLS.VerifiedChains) > 0
		if !hasVerifiedMTLS && ingestBearerSecret != "" {
			auth := r.Header.Get("Authorization")
			token := strings.TrimPrefix(auth, "Bearer ")
			if !strings.HasPrefix(auth, "Bearer ") ||
				subtle.ConstantTimeCompare([]byte(token), []byte(ingestBearerSecret)) != 1 {
				writeJSON(w, http.StatusUnauthorized, map[string]any{
					"accepted": false,
					"error":    "unauthorized ingest client",
				})
				return
			}
		} else if !hasVerifiedMTLS && ingestBearerSecret == "" && os.Getenv("GOVSHIELD_ALLOW_INSECURE_LOCAL_INGEST") != "true" {
			writeJSON(w, http.StatusUnauthorized, map[string]any{
				"accepted": false,
				"error":    "client authentication required (mTLS or configured ingest token)",
			})
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxIngestBytes)
		defer r.Body.Close()

		var ev schema.EventV0
		dec := json.NewDecoder(r.Body)
		dec.DisallowUnknownFields()
		if err := dec.Decode(&ev); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"accepted": false,
				"error":    "invalid JSON telemetry payload",
			})
			return
		}

		if err := ev.Validate(); err != nil {
			writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
				"accepted": false,
				"error":    err.Error(),
			})
			return
		}

		now := time.Now().UTC()
		isNew := deduper.MarkIfNew(ev.TenantID, ev.EventID, now)
		ev.ReceivedAt = now.Format(time.RFC3339)

		writeJSON(w, http.StatusAccepted, map[string]any{
			"accepted":    true,
			"duplicate":   !isNew,
			"event_id":    ev.EventID,
			"subject":     ev.NATSSubject(),
			"received_at": ev.ReceivedAt,
		})
	})

	srv := &http.Server{
		Addr:              listenAddr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	if tlsCertFile != "" && tlsKeyFile != "" && tlsCAFile != "" {
		caPEM, err := os.ReadFile(tlsCAFile)
		if err != nil {
			log.Fatalf("read ingest mTLS CA file: %v", err)
		}
		caPool := x509.NewCertPool()
		if !caPool.AppendCertsFromPEM(caPEM) {
			log.Fatalf("parse ingest mTLS CA PEM failed")
		}
		srv.TLSConfig = &tls.Config{
			MinVersion: tls.VersionTLS13,
			ClientAuth: tls.RequireAndVerifyClientCert,
			ClientCAs:  caPool,
		}
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		if srv.TLSConfig != nil {
			log.Printf("govshield-ingest listening with strict TLS 1.3 mTLS on %s (profile=%s)", listenAddr, profile)
			if err := srv.ListenAndServeTLS(tlsCertFile, tlsKeyFile); err != nil && !errors.Is(err, http.ErrServerClosed) {
				log.Fatalf("ingest mTLS server failed: %v", err)
			}
		} else {
			log.Printf("govshield-ingest listening on %s (profile=%s)", listenAddr, profile)
			if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
				log.Fatalf("ingest server failed: %v", err)
			}
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
