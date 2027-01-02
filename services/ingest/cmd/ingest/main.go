package main

import (
	"compress/gzip"
	"context"
	"crypto/rand"
	"crypto/subtle"
	"crypto/tls"
	"crypto/x509"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/govshield-ai/govshield/services/ingest/internal/license"
	"github.com/govshield-ai/govshield/services/ingest/internal/schema"
	"github.com/govshield-ai/govshield/services/ingest/internal/stream"
)

const (
	maxIngestBytes      = 256 * 1024      // 256 KiB single event limit
	maxBatchIngestBytes = 4 * 1024 * 1024 // 4 MiB decompressed batch cap
	maxBatchEvents      = 100             // Maximum events per batch POST
)

type ingestMetrics struct {
	acceptedTotal    atomic.Uint64
	duplicateTotal   atomic.Uint64
	rejectedAuth     atomic.Uint64
	rejectedSchema   atomic.Uint64
	rejectedRate     atomic.Uint64
	brokerErrorTotal atomic.Uint64
}

type clientIdentity struct {
	TenantID string
	AgentID  string
	Verified bool
}

// tokenBucket implements a bounded-memory per-client/per-tenant token-bucket rate limiter (HIGH-05).
type bucketState struct {
	tokens     float64
	lastRefill time.Time
}

type ingestRateLimiter struct {
	mu         sync.Mutex
	rps        float64
	burst      float64
	maxBuckets int
	buckets    map[string]*bucketState
}

func newIngestRateLimiter(rps float64, burst float64, maxBuckets int) *ingestRateLimiter {
	if rps <= 0 {
		rps = 200
	}
	if burst < 1 {
		burst = rps * 2
	}
	if maxBuckets < 100 {
		maxBuckets = 10000
	}
	return &ingestRateLimiter{
		rps:        rps,
		burst:      burst,
		maxBuckets: maxBuckets,
		buckets:    make(map[string]*bucketState, 256),
	}
}

func (l *ingestRateLimiter) Allow(key string, cost float64, now time.Time) bool {
	if l == nil {
		return true
	}
	if cost < 1 {
		cost = 1
	}
	l.mu.Lock()
	defer l.mu.Unlock()

	st, ok := l.buckets[key]
	if !ok {
		// Evict stale buckets if table reaches cap
		if len(l.buckets) >= l.maxBuckets {
			cutoff := now.Add(-5 * time.Minute)
			for k, v := range l.buckets {
				if v.lastRefill.Before(cutoff) {
					delete(l.buckets, k)
				}
				if len(l.buckets) < l.maxBuckets {
					break
				}
			}
			// If still full, clear one arbitrary entry to maintain hard bound
			if len(l.buckets) >= l.maxBuckets {
				for k := range l.buckets {
					delete(l.buckets, k)
					break
				}
			}
		}
		st = &bucketState{tokens: l.burst, lastRefill: now}
		l.buckets[key] = st
	}

	elapsed := now.Sub(st.lastRefill).Seconds()
	if elapsed > 0 {
		st.tokens += elapsed * l.rps
		if st.tokens > l.burst {
			st.tokens = l.burst
		}
		st.lastRefill = now
	}

	if st.tokens < cost {
		return false
	}
	st.tokens -= cost
	return true
}

// extractMTLSIdentity derives tenant & agent identity from a verified X.509 client certificate.
// Supports SPIFFE URI SAN: spiffe://<trust-domain>/tenant/<tenant_id>/agent/<agent_id>
// or Subject OrganizationalUnit (OU[0] = tenant_id) + CommonName (CN = agent_id).
func extractMTLSIdentity(state *tls.ConnectionState) clientIdentity {
	if state == nil || len(state.VerifiedChains) == 0 || len(state.VerifiedChains[0]) == 0 {
		return clientIdentity{}
	}
	leaf := state.VerifiedChains[0][0]

	for _, uri := range leaf.URIs {
		if uri.Scheme == "spiffe" {
			parts := strings.Split(strings.Trim(uri.Path, "/"), "/")
			if len(parts) >= 4 && parts[0] == "tenant" && parts[2] == "agent" {
				return clientIdentity{
					TenantID: parts[1],
					AgentID:  parts[3],
					Verified: true,
				}
			}
			if len(parts) >= 2 && parts[0] == "tenant" {
				return clientIdentity{
					TenantID: parts[1],
					AgentID:  leaf.Subject.CommonName,
					Verified: true,
				}
			}
		}
	}

	tenantID := ""
	if len(leaf.Subject.OrganizationalUnit) > 0 {
		tenantID = strings.TrimSpace(leaf.Subject.OrganizationalUnit[0])
	}
	return clientIdentity{
		TenantID: tenantID,
		AgentID:  strings.TrimSpace(leaf.Subject.CommonName),
		Verified: true,
	}
}

func registerAdminHandlers(
	mux *http.ServeMux,
	profile string,
	mtlsEnabled bool,
	metricsScrapeToken string,
	allowInsecureLocal bool,
	deduper *stream.EventDeduplicator,
	publisher stream.EventPublisher,
	metrics *ingestMetrics,
) {
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"status":             "ok",
			"service":            "govshield-ingest",
			"version":            "0.4.0",
			"deployment_profile": profile,
			"mtls_enabled":       mtlsEnabled,
			"nats_ready":         publisher != nil && publisher.Ready(),
			"timestamp":          time.Now().UTC().Format(time.RFC3339),
		})
	})

	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, _ *http.Request) {
		if publisher == nil || !publisher.Ready() {
			writeJSON(w, http.StatusServiceUnavailable, map[string]any{
				"status":     "not_ready",
				"nats_ready": false,
				"timestamp":  time.Now().UTC().Format(time.RFC3339),
			})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"status":     "ready",
			"nats_ready": true,
			"timestamp":  time.Now().UTC().Format(time.RFC3339),
		})
	})

	// HIGH-05: Fail closed on /metrics when GOVSHIELD_METRICS_SCRAPE_TOKEN is unset (unless explicit insecure local dev).
	mux.HandleFunc("GET /metrics", func(w http.ResponseWriter, r *http.Request) {
		if metricsScrapeToken == "" {
			if !allowInsecureLocal {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
		} else {
			auth := r.Header.Get("Authorization")
			tok := strings.TrimPrefix(auth, "Bearer ")
			if !strings.HasPrefix(auth, "Bearer ") ||
				subtle.ConstantTimeCompare([]byte(tok), []byte(metricsScrapeToken)) != 1 {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
		}
		w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
		natsUp := 0
		if publisher != nil && publisher.Ready() {
			natsUp = 1
		}
		fmt.Fprintf(w, "# TYPE govshield_ingest_events_accepted_total counter\ngovshield_ingest_events_accepted_total %d\n", metrics.acceptedTotal.Load())
		fmt.Fprintf(w, "# TYPE govshield_ingest_events_duplicate_total counter\ngovshield_ingest_events_duplicate_total %d\n", metrics.duplicateTotal.Load())
		fmt.Fprintf(w, "# TYPE govshield_ingest_rejected_auth_total counter\ngovshield_ingest_rejected_auth_total %d\n", metrics.rejectedAuth.Load())
		fmt.Fprintf(w, "# TYPE govshield_ingest_rejected_schema_total counter\ngovshield_ingest_rejected_schema_total %d\n", metrics.rejectedSchema.Load())
		fmt.Fprintf(w, "# TYPE govshield_ingest_rejected_rate_limit_total counter\ngovshield_ingest_rejected_rate_limit_total %d\n", metrics.rejectedRate.Load())
		fmt.Fprintf(w, "# TYPE govshield_ingest_broker_errors_total counter\ngovshield_ingest_broker_errors_total %d\n", metrics.brokerErrorTotal.Load())
		fmt.Fprintf(w, "# TYPE govshield_ingest_dedup_cache_size gauge\ngovshield_ingest_dedup_cache_size %d\n", deduper.Len())
		fmt.Fprintf(w, "# TYPE govshield_ingest_nats_ready gauge\ngovshield_ingest_nats_ready %d\n", natsUp)
	})
}

// newAdminMux builds the internal-only probe and Prometheus metrics mux (CRIT-01),
// allowing Kubernetes liveness/readiness probes and Prometheus scraping on :9091
// without weakening strict mTLS RequireAndVerifyClientCert on :8081.
func newAdminMux(
	profile string,
	mtlsEnabled bool,
	metricsScrapeToken string,
	allowInsecureLocal bool,
	deduper *stream.EventDeduplicator,
	publisher stream.EventPublisher,
	metrics *ingestMetrics,
) *http.ServeMux {
	mux := http.NewServeMux()
	registerAdminHandlers(mux, profile, mtlsEnabled, metricsScrapeToken, allowInsecureLocal, deduper, publisher, metrics)
	return mux
}

func newIngestMux(
	profile string,
	mtlsEnabled bool,
	ingestBearerSecret string,
	metricsScrapeToken string,
	allowInsecureLocal bool,
	deduper *stream.EventDeduplicator,
	publisher stream.EventPublisher,
	metrics *ingestMetrics,
	limiter ...*ingestRateLimiter,
) *http.ServeMux {
	var rl *ingestRateLimiter
	if len(limiter) > 0 && limiter[0] != nil {
		rl = limiter[0]
	} else {
		rl = newIngestRateLimiter(200, 400, 10000)
	}

	mux := http.NewServeMux()
	registerAdminHandlers(mux, profile, mtlsEnabled, metricsScrapeToken, allowInsecureLocal, deduper, publisher, metrics)

	authenticateClient := func(w http.ResponseWriter, r *http.Request) (clientIdentity, bool) {
		id := extractMTLSIdentity(r.TLS)
		if id.Verified {
			return id, true
		}
		// HIGH-05: When mTLS is enabled, never allow downgrade to unbound static bearer token.
		if mtlsEnabled {
			metrics.rejectedAuth.Add(1)
			writeJSON(w, http.StatusUnauthorized, map[string]any{
				"accepted": false,
				"error":    "verified mTLS client certificate is mandatory when mTLS is enabled",
			})
			return clientIdentity{}, false
		}
		if ingestBearerSecret != "" {
			auth := r.Header.Get("Authorization")
			token := strings.TrimPrefix(auth, "Bearer ")
			if !strings.HasPrefix(auth, "Bearer ") ||
				subtle.ConstantTimeCompare([]byte(token), []byte(ingestBearerSecret)) != 1 {
				metrics.rejectedAuth.Add(1)
				writeJSON(w, http.StatusUnauthorized, map[string]any{
					"accepted": false,
					"error":    "unauthorized ingest client",
				})
				return clientIdentity{}, false
			}
			return clientIdentity{Verified: false}, true
		}
		if !allowInsecureLocal {
			metrics.rejectedAuth.Add(1)
			writeJSON(w, http.StatusUnauthorized, map[string]any{
				"accepted": false,
				"error":    "client authentication required (mTLS or configured ingest token)",
			})
			return clientIdentity{}, false
		}
		return clientIdentity{Verified: false}, true
	}

	rateLimitKey := func(id clientIdentity, r *http.Request) string {
		if id.Verified && id.TenantID != "" {
			return "mtls:" + id.TenantID + ":" + id.AgentID
		}
		host, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil || host == "" {
			host = r.RemoteAddr
		}
		return "peer:" + host
	}

	verifyIdentityBinding := func(id clientIdentity, ev schema.EventV0) error {
		if !id.Verified {
			return nil
		}
		if id.TenantID == "" {
			return errors.New("mTLS client certificate missing tenant identity (SPIFFE SAN or OU)")
		}
		if subtle.ConstantTimeCompare([]byte(id.TenantID), []byte(ev.TenantID)) != 1 {
			return fmt.Errorf("mTLS certificate tenant %q does not match event tenant_id %q", id.TenantID, ev.TenantID)
		}
		if id.AgentID != "" && subtle.ConstantTimeCompare([]byte(id.AgentID), []byte(ev.AgentID)) != 1 {
			return fmt.Errorf("mTLS certificate agent %q does not match event agent_id %q", id.AgentID, ev.AgentID)
		}
		return nil
	}

	mux.HandleFunc("POST /v0/ingest", func(w http.ResponseWriter, r *http.Request) {
		id, ok := authenticateClient(w, r)
		if !ok {
			return
		}
		now := time.Now().UTC()
		if !rl.Allow(rateLimitKey(id, r), 1, now) {
			metrics.rejectedRate.Add(1)
			w.Header().Set("Retry-After", "1")
			writeJSON(w, http.StatusTooManyRequests, map[string]any{
				"accepted": false,
				"error":    "ingest rate limit exceeded",
			})
			return
		}
		if publisher == nil || !publisher.Ready() {
			metrics.brokerErrorTotal.Add(1)
			writeJSON(w, http.StatusServiceUnavailable, map[string]any{
				"accepted": false,
				"error":    "telemetry broker unavailable",
			})
			return
		}

		bodyReader, cleanup, err := boundedBodyReader(w, r, maxIngestBytes)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"accepted": false,
				"error":    "invalid request encoding",
			})
			return
		}
		defer cleanup()

		var ev schema.EventV0
		dec := json.NewDecoder(bodyReader)
		dec.DisallowUnknownFields()
		if err := dec.Decode(&ev); err != nil {
			metrics.rejectedSchema.Add(1)
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"accepted": false,
				"error":    "invalid JSON telemetry payload",
			})
			return
		}

		if err := ev.Validate(); err != nil {
			metrics.rejectedSchema.Add(1)
			writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
				"accepted": false,
				"error":    err.Error(),
			})
			return
		}

		if err := verifyIdentityBinding(id, ev); err != nil {
			metrics.rejectedAuth.Add(1)
			writeJSON(w, http.StatusForbidden, map[string]any{
				"accepted": false,
				"error":    err.Error(),
			})
			return
		}

		ev.ReceivedAt = now.Format(time.RFC3339)
		tp := extractOrGenerateTraceparent(r.Header.Get("traceparent"))
		reqID := strings.TrimSpace(r.Header.Get("X-Request-Id"))
		if reqID == "" {
			reqID = ev.EventID
		}
		w.Header().Set("traceparent", tp)
		w.Header().Set("X-Request-Id", reqID)

		// CRIT-02: Publish durably to JetStream BEFORE marking local dedup cache so
		// transient broker 503 failures never poison deduplication and agent retries succeed.
		// JetStream's native Nats-Msg-Id (tenant_id:event_id) protects against concurrent duplicates.
		pubCtx := stream.WithTraceContext(r.Context(), tp, reqID)
		receipt, err := publisher.PublishEvent(pubCtx, ev)
		if err != nil {
			metrics.brokerErrorTotal.Add(1)
			log.Printf("JetStream publish failed for event %s (traceparent=%s): %v", ev.EventID, tp, err)
			writeJSON(w, http.StatusServiceUnavailable, map[string]any{
				"accepted": false,
				"error":    "failed to durably persist telemetry event to JetStream",
			})
			return
		}

		isLocalNew := deduper.MarkIfNew(ev.TenantID, ev.EventID, now)
		isDup := receipt.Duplicate || !isLocalNew
		if isDup {
			metrics.duplicateTotal.Add(1)
		} else {
			metrics.acceptedTotal.Add(1)
		}

		writeJSON(w, http.StatusAccepted, map[string]any{
			"accepted":    true,
			"duplicate":   isDup,
			"event_id":    ev.EventID,
			"subject":     ev.NATSSubject(),
			"stream":      receipt.Stream,
			"sequence":    receipt.Sequence,
			"received_at": ev.ReceivedAt,
			"traceparent": tp,
		})
	})

	mux.HandleFunc("POST /v0/ingest/batch", func(w http.ResponseWriter, r *http.Request) {
		id, ok := authenticateClient(w, r)
		if !ok {
			return
		}
		now := time.Now().UTC()
		if !rl.Allow(rateLimitKey(id, r), 1, now) {
			metrics.rejectedRate.Add(1)
			w.Header().Set("Retry-After", "1")
			writeJSON(w, http.StatusTooManyRequests, map[string]any{
				"accepted": false,
				"error":    "ingest rate limit exceeded",
			})
			return
		}
		if publisher == nil || !publisher.Ready() {
			metrics.brokerErrorTotal.Add(1)
			writeJSON(w, http.StatusServiceUnavailable, map[string]any{
				"accepted": false,
				"error":    "telemetry broker unavailable",
			})
			return
		}

		bodyReader, cleanup, err := boundedBodyReader(w, r, maxBatchIngestBytes)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"accepted": false,
				"error":    "invalid batch encoding",
			})
			return
		}
		defer cleanup()

		var events []schema.EventV0
		dec := json.NewDecoder(bodyReader)
		dec.DisallowUnknownFields()
		if err := dec.Decode(&events); err != nil {
			metrics.rejectedSchema.Add(1)
			writeJSON(w, http.StatusBadRequest, map[string]any{
				"accepted": false,
				"error":    "invalid JSON telemetry batch array",
			})
			return
		}
		if len(events) == 0 || len(events) > maxBatchEvents {
			metrics.rejectedSchema.Add(1)
			writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
				"accepted": false,
				"error":    fmt.Sprintf("batch must contain between 1 and %d events", maxBatchEvents),
			})
			return
		}

		// Charge remaining per-event rate-limit tokens (1 token was already checked pre-decode)
		if len(events) > 1 && !rl.Allow(rateLimitKey(id, r), float64(len(events)-1), now) {
			metrics.rejectedRate.Add(1)
			w.Header().Set("Retry-After", "1")
			writeJSON(w, http.StatusTooManyRequests, map[string]any{
				"accepted": false,
				"error":    "ingest batch rate limit exceeded for event volume",
			})
			return
		}

		// Validate all events and mTLS bindings before publishing any record
		for i := range events {
			if err := events[i].Validate(); err != nil {
				metrics.rejectedSchema.Add(1)
				writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
					"accepted": false,
					"index":    i,
					"error":    err.Error(),
				})
				return
			}
			if err := verifyIdentityBinding(id, events[i]); err != nil {
				metrics.rejectedAuth.Add(1)
				writeJSON(w, http.StatusForbidden, map[string]any{
					"accepted": false,
					"index":    i,
					"error":    err.Error(),
				})
				return
			}
		}

		nowStr := now.Format(time.RFC3339)
		accepted := 0
		duplicates := 0
		tp := extractOrGenerateTraceparent(r.Header.Get("traceparent"))
		reqID := strings.TrimSpace(r.Header.Get("X-Request-Id"))
		w.Header().Set("traceparent", tp)
		if reqID != "" {
			w.Header().Set("X-Request-Id", reqID)
		}

		for i := range events {
			events[i].ReceivedAt = nowStr
			evReqID := reqID
			if evReqID == "" {
				evReqID = events[i].EventID
			}
			pubCtx := stream.WithTraceContext(r.Context(), tp, evReqID)
			// CRIT-02: Mark deduper strictly AFTER durable JetStream ack succeeds.
			receipt, err := publisher.PublishEvent(pubCtx, events[i])
			if err != nil {
				metrics.brokerErrorTotal.Add(1)
				log.Printf("JetStream batch publish failed at index %d (%s, traceparent=%s): %v", i, events[i].EventID, tp, err)
				writeJSON(w, http.StatusServiceUnavailable, map[string]any{
					"accepted":     false,
					"published":    accepted,
					"failed_index": i,
					"error":        "broker failure during durable batch publish",
				})
				return
			}
			isLocalNew := deduper.MarkIfNew(events[i].TenantID, events[i].EventID, now)
			if receipt.Duplicate || !isLocalNew {
				duplicates++
				metrics.duplicateTotal.Add(1)
			} else {
				accepted++
				metrics.acceptedTotal.Add(1)
			}
		}

		writeJSON(w, http.StatusAccepted, map[string]any{
			"accepted":    true,
			"published":   accepted,
			"duplicates":  duplicates,
			"total":       len(events),
			"received_at": nowStr,
		})
	})

	return mux
}

func boundedBodyReader(w http.ResponseWriter, r *http.Request, limit int64) (io.Reader, func(), error) {
	limited := http.MaxBytesReader(w, r.Body, limit)
	if strings.EqualFold(r.Header.Get("Content-Encoding"), "gzip") {
		gz, err := gzip.NewReader(limited)
		if err != nil {
			_ = limited.Close()
			return nil, func() {}, err
		}
		return io.LimitReader(gz, limit+1), func() {
			_ = gz.Close()
			_ = limited.Close()
		}, nil
	}
	return limited, func() { _ = limited.Close() }, nil
}

func parseEnvInt(name string, fallback int) int {
	raw := strings.TrimSpace(os.Getenv(name))
	if raw == "" {
		return fallback
	}
	v, err := strconv.Atoi(raw)
	if err != nil || v <= 0 {
		return fallback
	}
	return v
}

func main() {
	listenAddr := os.Getenv("GOVSHIELD_LISTEN_ADDR")
	if listenAddr == "" {
		listenAddr = ":8081"
	}
	adminListenAddr := strings.TrimSpace(os.Getenv("GOVSHIELD_ADMIN_LISTEN_ADDR"))
	profile := os.Getenv("GOVSHIELD_DEPLOYMENT_PROFILE")
	if profile == "" {
		profile = "connected"
	}
	tlsCertFile := os.Getenv("GOVSHIELD_TLS_CERT_FILE")
	tlsKeyFile := os.Getenv("GOVSHIELD_TLS_KEY_FILE")
	tlsCAFile := os.Getenv("GOVSHIELD_TLS_CA_FILE")
	ingestBearerSecret := os.Getenv("GOVSHIELD_INGEST_SHARED_TOKEN")
	metricsScrapeToken := os.Getenv("GOVSHIELD_METRICS_SCRAPE_TOKEN")
	allowInsecureLocal := os.Getenv("GOVSHIELD_ALLOW_INSECURE_LOCAL_INGEST") == "true"

	natsURL := os.Getenv("GOVSHIELD_NATS_URL")
	if natsURL == "" {
		natsURL = "nats://nats:4222"
	}

	streamReplicas := parseEnvInt("GOVSHIELD_NATS_STREAM_REPLICAS", 1)
	rateLimitRPS := float64(parseEnvInt("GOVSHIELD_INGEST_RATE_LIMIT_RPS", 200))
	rateLimitBurst := float64(parseEnvInt("GOVSHIELD_INGEST_RATE_LIMIT_BURST", 400))

	// GS2 asymmetric Ed25519 license gate (fail-closed when GOVSHIELD_REQUIRE_LICENSE=true or token provided).
	requireLicense := strings.EqualFold(os.Getenv("GOVSHIELD_REQUIRE_LICENSE"), "true")
	licenseToken := strings.TrimSpace(os.Getenv("GOVSHIELD_LICENSE_TOKEN"))
	licenseKeysJSON := os.Getenv("GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON")
	if requireLicense || licenseToken != "" {
		ring, err := license.ParsePublicKeyRing(licenseKeysJSON)
		if err != nil {
			log.Fatalf("fatal: invalid GS2 license public key ring: %v", err)
		}
		revokedMap := map[string]bool{}
		for _, rid := range strings.Split(os.Getenv("GOVSHIELD_REVOKED_LICENSE_IDS"), ",") {
			if trimmed := strings.TrimSpace(rid); trimmed != "" {
				revokedMap[trimmed] = true
			}
		}
		ent, err := license.VerifyGS2(licenseToken, ring, profile, "ingest_gateway", revokedMap, time.Now().UTC())
		if err != nil {
			log.Fatalf("fatal: GS2 offline license verification failed: %v", err)
		}
		log.Printf("govshield-ingest license verified (license_id=%s, kid=%s, tier=%s, max_endpoints=%d)", ent.LicenseID, ent.KeyID, ent.Tier, ent.MaxEndpoints)
	}

	publisher, err := stream.NewJetStreamPublisher(stream.NATSConfig{
		URL:            natsURL,
		StreamName:     os.Getenv("GOVSHIELD_NATS_STREAM"),
		StreamReplicas: streamReplicas,
		CredsFile:      os.Getenv("GOVSHIELD_NATS_CREDS_FILE"),
		NKeySeedFile:   os.Getenv("GOVSHIELD_NATS_NKEY_SEED_FILE"),
		Token:          os.Getenv("GOVSHIELD_NATS_TOKEN"),
		User:           os.Getenv("GOVSHIELD_NATS_USER"),
		Password:       os.Getenv("GOVSHIELD_NATS_PASSWORD"),
		TLSCAFile:      os.Getenv("GOVSHIELD_NATS_TLS_CA_FILE"),
		TLSCertFile:    os.Getenv("GOVSHIELD_NATS_TLS_CERT_FILE"),
		TLSKeyFile:     os.Getenv("GOVSHIELD_NATS_TLS_KEY_FILE"),
	})
	if err != nil {
		log.Fatalf("fatal: failed to initialize durable NATS JetStream publisher: %v", err)
	}
	defer publisher.Close()

	deduper := stream.NewEventDeduplicator(10*time.Minute, 100000)
	metrics := &ingestMetrics{}
	limiter := newIngestRateLimiter(rateLimitRPS, rateLimitBurst, 10000)
	hasAnyTLS := tlsCertFile != "" || tlsKeyFile != "" || tlsCAFile != ""
	mtlsEnabled := tlsCertFile != "" && tlsKeyFile != "" && tlsCAFile != ""
	if hasAnyTLS && !mtlsEnabled {
		log.Fatalf("fatal: incomplete mTLS configuration; GOVSHIELD_TLS_CERT_FILE, GOVSHIELD_TLS_KEY_FILE, and GOVSHIELD_TLS_CA_FILE must all be set together")
	}

	// CRIT-01: Default to dedicated internal admin port :9091 whenever mTLS is active
	// so Kubernetes HTTP probes & Prometheus scrapes succeed without mTLS client certs.
	if adminListenAddr == "" && mtlsEnabled {
		adminListenAddr = ":9091"
	}

	mux := newIngestMux(
		profile,
		mtlsEnabled,
		ingestBearerSecret,
		metricsScrapeToken,
		allowInsecureLocal,
		deduper,
		publisher,
		metrics,
		limiter,
	)

	srv := &http.Server{
		Addr:              listenAddr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	if mtlsEnabled {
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

	var adminSrv *http.Server
	if adminListenAddr != "" && adminListenAddr != listenAddr {
		adminMux := newAdminMux(
			profile,
			mtlsEnabled,
			metricsScrapeToken,
			allowInsecureLocal,
			deduper,
			publisher,
			metrics,
		)
		adminSrv = &http.Server{
			Addr:              adminListenAddr,
			Handler:           adminMux,
			ReadHeaderTimeout: 5 * time.Second,
			ReadTimeout:       10 * time.Second,
			WriteTimeout:      10 * time.Second,
			IdleTimeout:       30 * time.Second,
		}
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	if adminSrv != nil {
		go func() {
			log.Printf("govshield-ingest internal admin probe/metrics listener active on %s", adminListenAddr)
			if err := adminSrv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
				log.Fatalf("ingest admin server failed: %v", err)
			}
		}()
	}

	go func() {
		if srv.TLSConfig != nil {
			log.Printf("govshield-ingest listening with strict TLS 1.3 mTLS + JetStream on %s (profile=%s, replicas=%d)", listenAddr, profile, streamReplicas)
			if err := srv.ListenAndServeTLS(tlsCertFile, tlsKeyFile); err != nil && !errors.Is(err, http.ErrServerClosed) {
				log.Fatalf("ingest mTLS server failed: %v", err)
			}
		} else {
			log.Printf("govshield-ingest listening with JetStream on %s (profile=%s, replicas=%d)", listenAddr, profile, streamReplicas)
			if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
				log.Fatalf("ingest server failed: %v", err)
			}
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if adminSrv != nil {
		_ = adminSrv.Shutdown(shutdownCtx)
	}
	_ = srv.Shutdown(shutdownCtx)
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func isValidW3CTraceparent(value string) bool {
	if len(value) != 55 || !strings.HasPrefix(value, "00-") {
		return false
	}
	if value[35] != '-' || value[52] != '-' {
		return false
	}
	traceID := value[3:35]
	spanID := value[36:52]
	flags := value[53:55]
	if traceID == "00000000000000000000000000000000" || spanID == "0000000000000000" {
		return false
	}
	for _, seg := range []string{traceID, spanID, flags} {
		if _, err := hex.DecodeString(seg); err != nil {
			return false
		}
		if seg != strings.ToLower(seg) {
			return false
		}
	}
	return true
}

func extractOrGenerateTraceparent(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if isValidW3CTraceparent(trimmed) {
		return trimmed
	}
	var traceID [16]byte
	var spanID [8]byte
	_, _ = rand.Read(traceID[:])
	_, _ = rand.Read(spanID[:])
	return fmt.Sprintf("00-%s-%s-01", hex.EncodeToString(traceID[:]), hex.EncodeToString(spanID[:]))
}
