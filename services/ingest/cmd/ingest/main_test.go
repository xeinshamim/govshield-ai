package main

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
	"time"

	"github.com/govshield-ai/govshield/services/ingest/internal/schema"
	"github.com/govshield-ai/govshield/services/ingest/internal/stream"
)

type fakePublisher struct {
	ready     bool
	err       error
	published []schema.EventV0
	seen      map[string]bool
	seq       uint64
}

func (f *fakePublisher) PublishEvent(_ context.Context, ev schema.EventV0) (stream.PublishReceipt, error) {
	if f.err != nil {
		return stream.PublishReceipt{}, f.err
	}
	if f.seen == nil {
		f.seen = make(map[string]bool)
	}
	key := ev.TenantID + ":" + ev.EventID
	dup := f.seen[key]
	f.seen[key] = true
	if !dup {
		f.published = append(f.published, ev)
		f.seq++
	}
	return stream.PublishReceipt{
		Stream:    "GOVSHIELD_TELEMETRY",
		Sequence:  f.seq,
		Duplicate: dup,
	}, nil
}

func (f *fakePublisher) Ready() bool { return f.ready }
func (f *fakePublisher) Close()      {}

func makeValidEventJSON(t *testing.T, tenantID, agentID, eventID string) []byte {
	t.Helper()
	ev := map[string]any{
		"schema_version": "0.1.0",
		"event_id":       eventID,
		"tenant_id":      tenantID,
		"agent_id":       agentID,
		"event_type":     "process_exec",
		"severity_hint":  "medium",
		"occurred_at":    time.Now().UTC().Format(time.RFC3339),
		"host": map[string]any{
			"hostname": "bd-bank-node-01",
			"os":       "linux",
			"arch":     "amd64",
		},
		"payload": map[string]any{
			"binary": "/usr/bin/curl",
		},
	}
	raw, err := json.Marshal(ev)
	if err != nil {
		t.Fatalf("marshal event: %v", err)
	}
	return raw
}

func TestDeduplicatorEnforcesHardMaxSizeBound(t *testing.T) {
	dedup := stream.NewEventDeduplicator(5*time.Minute, 100)
	now := time.Now().UTC()
	for i := 0; i < 250; i++ {
		if isNew := dedup.MarkIfNew("tenant-a", fmt.Sprintf("evt-%d", i), now); !isNew {
			t.Fatalf("unexpected duplicate at iteration %d", i)
		}
	}
	if dedup.Len() > 100 {
		t.Fatalf("expected deduplicator size <= 100, got %d", dedup.Len())
	}
}

func TestExtractMTLSIdentityAndTenantBindingEnforcement(t *testing.T) {
	spiffeURI, _ := url.Parse("spiffe://govshield.bd/tenant/11111111-1111-4111-8111-111111111111/agent/agent-dhaka-01")
	leaf := &x509.Certificate{
		Subject: pkix.Name{CommonName: "agent-dhaka-01"},
		URIs:    []*url.URL{spiffeURI},
	}
	tlsState := &tls.ConnectionState{
		VerifiedChains: [][]*x509.Certificate{{leaf}},
	}

	ident := extractMTLSIdentity(tlsState)
	if !ident.Verified || ident.TenantID != "11111111-1111-4111-8111-111111111111" || ident.AgentID != "agent-dhaka-01" {
		t.Fatalf("unexpected extracted identity: %+v", ident)
	}

	pub := &fakePublisher{ready: true}
	mux := newIngestMux(
		"connected",
		true,
		"should-be-ignored-when-mtls-enabled",
		"metrics-token-secret",
		false,
		stream.NewEventDeduplicator(5*time.Minute, 1000),
		pub,
		&ingestMetrics{},
	)

	// HIGH-05: Shared bearer token must NOT bypass mandatory mTLS when mtlsEnabled=true
	validBody := makeValidEventJSON(t, "11111111-1111-4111-8111-111111111111", "agent-dhaka-01", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
	reqDowngrade := httptest.NewRequest(http.MethodPost, "/v0/ingest", bytes.NewReader(validBody))
	reqDowngrade.Header.Set("Authorization", "Bearer should-be-ignored-when-mtls-enabled")
	recDowngrade := httptest.NewRecorder()
	mux.ServeHTTP(recDowngrade, reqDowngrade)
	if recDowngrade.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when attempting bearer downgrade under mTLS, got %d", recDowngrade.Code)
	}

	// Spoofed tenant_id in JSON body must be rejected with 403 Forbidden
	spoofBody := makeValidEventJSON(t, "22222222-2222-4222-8222-222222222222", "agent-dhaka-01", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
	req := httptest.NewRequest(http.MethodPost, "/v0/ingest", bytes.NewReader(spoofBody))
	req.TLS = tlsState
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 Forbidden for spoofed tenant_id under mTLS, got %d (%s)", rec.Code, rec.Body.String())
	}

	// Matching tenant_id & agent_id succeeds with 202 and publishes to JetStream
	reqOK := httptest.NewRequest(http.MethodPost, "/v0/ingest", bytes.NewReader(validBody))
	reqOK.TLS = tlsState
	recOK := httptest.NewRecorder()
	mux.ServeHTTP(recOK, reqOK)
	if recOK.Code != http.StatusAccepted {
		t.Fatalf("expected 202 Accepted for valid mTLS event, got %d (%s)", recOK.Code, recOK.Body.String())
	}
	if len(pub.published) != 1 {
		t.Fatalf("expected 1 published JetStream message, got %d", len(pub.published))
	}
}

func TestCrit02BrokerFailureDoesNotPoisonDeduplicatorOnRetry(t *testing.T) {
	pub := &fakePublisher{ready: true, err: errors.New("transient jetstream leader election")}
	mux := newIngestMux(
		"connected",
		false,
		"super-secret-ingest-token-32-bytes",
		"metrics-token-secret",
		false,
		stream.NewEventDeduplicator(5*time.Minute, 1000),
		pub,
		&ingestMetrics{},
	)

	evBody := makeValidEventJSON(t, "11111111-1111-4111-8111-111111111111", "agent-01", "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")

	// Attempt 1: broker fails -> must return 503
	req1 := httptest.NewRequest(http.MethodPost, "/v0/ingest", bytes.NewReader(evBody))
	req1.Header.Set("Authorization", "Bearer super-secret-ingest-token-32-bytes")
	rec1 := httptest.NewRecorder()
	mux.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503 on transient broker error, got %d", rec1.Code)
	}

	// Attempt 2: broker recovers -> retry of SAME event_id MUST publish cleanly (duplicate: false)
	pub.err = nil
	req2 := httptest.NewRequest(http.MethodPost, "/v0/ingest", bytes.NewReader(evBody))
	req2.Header.Set("Authorization", "Bearer super-secret-ingest-token-32-bytes")
	rec2 := httptest.NewRecorder()
	mux.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusAccepted {
		t.Fatalf("expected 202 Accepted on retry after broker recovery, got %d", rec2.Code)
	}
	var resp map[string]any
	_ = json.Unmarshal(rec2.Body.Bytes(), &resp)
	if resp["duplicate"] != false {
		t.Fatalf("CRIT-02 regression: retried event after 503 was falsely treated as duplicate: %v", resp)
	}
	if len(pub.published) != 1 {
		t.Fatalf("expected 1 published event after retry, got %d", len(pub.published))
	}
}

func TestBatchGzipIngestAndRateLimitAndFailClosedMetrics(t *testing.T) {
	pub := &fakePublisher{ready: true}
	dedup := stream.NewEventDeduplicator(5*time.Minute, 1000)
	metrics := &ingestMetrics{}

	// HIGH-05: Admin mux with empty metrics token must fail closed (401) unless allowInsecureLocal=true
	adminMuxNoToken := newAdminMux("connected", true, "", false, dedup, pub, metrics)
	reqMetricsUnauth := httptest.NewRequest(http.MethodGet, "/metrics", nil)
	recMetricsUnauth := httptest.NewRecorder()
	adminMuxNoToken.ServeHTTP(recMetricsUnauth, reqMetricsUnauth)
	if recMetricsUnauth.Code != http.StatusUnauthorized {
		t.Fatalf("HIGH-05 regression: expected 401 when metricsScrapeToken unset, got %d", recMetricsUnauth.Code)
	}

	// CRIT-01: Admin mux serves /healthz and /readyz without requiring mTLS client cert
	reqHealth := httptest.NewRequest(http.MethodGet, "/readyz", nil)
	recHealth := httptest.NewRecorder()
	adminMuxNoToken.ServeHTTP(recHealth, reqHealth)
	if recHealth.Code != http.StatusOK {
		t.Fatalf("CRIT-01 regression: expected 200 on admin /readyz, got %d", recHealth.Code)
	}

	// Batch gzip + rate limiter enforcement (burst = 1)
	tightLimiter := newIngestRateLimiter(1, 2, 100)
	mux := newIngestMux(
		"connected",
		false,
		"super-secret-ingest-token-32-bytes",
		"metrics-token-secret",
		false,
		dedup,
		pub,
		metrics,
		tightLimiter,
	)

	ev1 := makeValidEventJSON(t, "11111111-1111-4111-8111-111111111111", "agent-01", "cccccccc-cccc-4ccc-8ccc-cccccccccccc")
	ev2 := makeValidEventJSON(t, "11111111-1111-4111-8111-111111111111", "agent-01", "dddddddd-dddd-4ddd-8ddd-dddddddddddd")
	batchRaw := []byte("[" + string(ev1) + "," + string(ev2) + "]")

	var gzBuf bytes.Buffer
	gw := gzip.NewWriter(&gzBuf)
	_, _ = gw.Write(batchRaw)
	_ = gw.Close()

	req := httptest.NewRequest(http.MethodPost, "/v0/ingest/batch", &gzBuf)
	req.RemoteAddr = "10.0.0.55:44321"
	req.Header.Set("Authorization", "Bearer super-secret-ingest-token-32-bytes")
	req.Header.Set("Content-Encoding", "gzip")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("expected 202 Accepted for gzip batch, got %d (%s)", rec.Code, rec.Body.String())
	}
	if len(pub.published) != 2 {
		t.Fatalf("expected 2 published events, got %d", len(pub.published))
	}

	// Immediate second request from same client must hit 429 Too Many Requests
	reqBurst := httptest.NewRequest(http.MethodPost, "/v0/ingest", bytes.NewReader(ev1))
	reqBurst.RemoteAddr = "10.0.0.55:44322"
	reqBurst.Header.Set("Authorization", "Bearer super-secret-ingest-token-32-bytes")
	recBurst := httptest.NewRecorder()
	mux.ServeHTTP(recBurst, reqBurst)
	if recBurst.Code != http.StatusTooManyRequests {
		t.Fatalf("HIGH-05 regression: expected 429 Too Many Requests on burst, got %d", recBurst.Code)
	}
}
