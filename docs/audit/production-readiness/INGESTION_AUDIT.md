# GovShield AI — Telemetry Ingestion Gateway Audit (`services/ingest`)

- **Audit Date:** 2026-12-15
- **Service:** `services/ingest/` (Go 1.23 `net/http` + `nats.go` JetStream publisher)
- **Live Execution Status:** **`NOT VERIFIED` (`go` binary absent in audit container — `HIGH-06`)**. Analysis below is strictly source-code verified across `cmd/ingest/main.go`, `internal/stream/publisher.go`, `internal/stream/dedup.go`, `internal/schema/validator.go`, and `Dockerfile`.

---

## 1. Confirmed Strengths

1. **Strict TLS 1.3 mTLS + SPIFFE X.509 Identity Extraction (`cmd/ingest/main.go:51-86, 500-514`):** Supports `spiffe://<trust-domain>/tenant/<tenant_id>/agent/<agent_id>` URI SANs and falls back to Subject `OU[0]` + `CN`, enforcing constant-time comparison (`subtle.ConstantTimeCompare`) against every ingested event's `tenant_id` and `agent_id`.
2. **Gzip-Bomb & Request-Size Guards (`cmd/ingest/main.go:29-31, 422-436`):** Enforces `http.MaxBytesReader` + `io.LimitReader(gz, limit+1)` (256 KiB single event, 4 MiB decompressed batch, max 100 events/batch) and `json.Decoder.DisallowUnknownFields()`.
3. **W3C `traceparent` Propagation (`cmd/ingest/main.go:267-275`, `publisher.go:186-193`):** Propagates `traceparent` and `X-Request-Id` into NATS JetStream message headers cleanly.
4. **JetStream Per-Message `Nats-Msg-Id` Deduplication (`publisher.go:201`):** Sets `nats.MsgId(ev.TenantID+":"+ev.EventID)` for broker-level duplicate suppression.
5. **Graceful HTTP & NATS Shutdown (`cmd/ingest/main.go:516-536`, `publisher.go:218-223`):** Handles `SIGINT`/`SIGTERM`, drains HTTP connections (10s timeout), and drains NATS connection.

---

## 2. Detailed Ingestion Findings

### Finding `CRIT-02` — Premature In-Memory Deduplication Before JetStream Broker Ack Causes Silent Permanent Telemetry Loss on Retry
- **Unique ID:** `CRIT-02`
- **Title:** In-Memory `EventDeduplicator` Marks Events as Seen Before NATS JetStream Acknowledges Persistence, Silently Dropping Retried Telemetry
- **Severity:** `CRITICAL`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/ingest/cmd/ingest/main.go`
- **Exact code references:**
  - Single-event handler: `services/ingest/cmd/ingest/main.go:254-285` (`isNew := deduper.MarkIfNew(...)` at line 254 BEFORE `publisher.PublishEvent(...)` at line 276)
  - Batch handler: `services/ingest/cmd/ingest/main.go:379-400` (`!deduper.MarkIfNew(...)` at line 379 BEFORE `publisher.PublishEvent(...)` at line 389)
- **Technical evidence:** Both handlers invoke `deduper.MarkIfNew(ev.TenantID, ev.EventID, now)` prior to publishing to NATS JetStream, and neither handler evicts the key from `deduper` when `publisher.PublishEvent` returns an error.
- **Impact:** Whenever NATS JetStream experiences a brief network blip, leader election, or disk flush timeout, the gateway returns `503 Service Unavailable`. The Linux endpoint agent retries the exact same `event_id` (via `mtls.go` exponential backoff or `diskspool.go`). Upon retry, `deduper.MarkIfNew` returns `false`, the gateway responds `202 Accepted {"duplicate": true}`, and the critical security event (e.g., ransomware `execve` or FIM tampering) is **permanently lost without error**.
- **Exploitability or failure scenario:** During a 5-second NATS JetStream leader failover, 500 endpoint agents send batches containing malicious `process_exec` telemetry. Ingest returns `503`, agents retry 250ms later, Ingest marks every single retried event as `duplicate: true` and returns `202 Accepted`, causing a total SOC blind spot for the failover window.
- **Recommended remediation:** Either (a) move `deduper.MarkIfNew` strictly **after** `publisher.PublishEvent` succeeds (relying on JetStream's native `nats.MsgId(ev.TenantID+":"+ev.EventID)` for concurrent in-flight dedup), OR (b) add `deduper.Remove(tenantID, eventID)` on publish failure (still preferring post-ack marking to avoid concurrent-failure races).
- **Required regression tests:** Unit test in `services/ingest/cmd/ingest/main_test.go` using a mock publisher that fails on attempt 1 (returns `503`) and succeeds on attempt 2 — asserting attempt 2 publishes cleanly (`duplicate: false`, `accepted: true`) for both `/v0/ingest` and `/v0/ingest/batch`.
- **Verification criteria:** `go test -race ./...` passes the retry-after-broker-failure test for both single and batch endpoints.

### Finding `HIGH-05` — Fail-Open `/metrics`, Unbound Shared Bearer Token & Zero Per-Client Rate Limiting
- **Unique ID:** `HIGH-05`
- **Title:** Fail-Open `/metrics`, Unbound Shared Bearer Token Allowing Cross-Tenant Event Spoofing, and Absent Ingest Rate Limiting
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/ingest/cmd/ingest/main.go`
- **Exact code references:**
  - `services/ingest/cmd/ingest/main.go:128-137` (`GET /metrics` skips auth when `metricsScrapeToken == ""`)
  - `services/ingest/cmd/ingest/main.go:152-196` (`authenticateClient` / `verifyIdentityBinding` skips tenant binding when using `ingestBearerSecret`)
  - `services/ingest/cmd/ingest/main.go:198-417` (no per-agent/per-tenant rate limiting)
- **Technical evidence:** See `SECURITY_AUDIT.md` (`HIGH-05`) for full analysis.
- **Impact:** Public metrics leakage if env var omitted; arbitrary cross-tenant event injection if shared bearer token is enabled; single compromised agent can exhaust JetStream IOPS/storage via unbounded 4 MiB batch loops.
- **Exploitability or failure scenario:** A single compromised endpoint floods `POST /v0/ingest/batch` at 100 req/s (400 MiB/s), saturating NATS JetStream disk and crowding out legitimate alerts from other ministries.
- **Recommended remediation:** Require `GOVSHIELD_METRICS_SCRAPE_TOKEN` (fail closed `401` if unset) or isolate `/metrics` + `/healthz` + `/readyz` on a dedicated internal admin port (also resolving `CRIT-01`); enforce strict mTLS in production (ban shared bearer token unless `GOVSHIELD_ALLOW_INSECURE_LOCAL_INGEST=true`); implement per-tenant & per-agent token-bucket rate limiting (`429 Too Many Requests`).
- **Required regression tests:** Go tests asserting fail-closed `/metrics`, rejected shared-token in production mode, and `429` throttling above burst threshold.
- **Verification criteria:** All negative security & throttle tests pass under `go test -race ./...`.

### Finding `MED-02` — Hardcoded Single-Replica NATS JetStream Stream Creation & Config Drift
- **Unique ID:** `MED-02`
- **Title:** `JetStreamPublisher` Hardcodes `Replicas: 1` When Auto-Creating `GOVSHIELD_TELEMETRY`, Defeating 3-Node HA Quorum
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/ingest/internal/stream/publisher.go`, `/services/api/app/workers/nats_consumer.py`
- **Exact code references:**
  - `services/ingest/internal/stream/publisher.go:151-164` (`Replicas: 1`, `Duplicates: 10 * time.Minute`)
  - `services/api/app/workers/nats_consumer.py:197-208` (omits `num_replicas` -> defaults to `1`; omits `duplicate_window` -> defaults to `2m`)
- **Technical evidence:** Both Go and Python auto-provision the `GOVSHIELD_TELEMETRY` stream with `Replicas: 1` and mismatched duplicate windows (`10m` vs `2m`).
- **Impact:** On a 3-node NATS HA cluster, losing the single NATS server hosting the `Replicas: 1` stream causes complete telemetry ingestion outage and potential loss of unacknowledged events.
- **Exploitability or failure scenario:** Node 2 of a 3-node NATS JetStream cluster reboots for kernel patching; because `GOVSHIELD_TELEMETRY` was auto-created with `Replicas: 1` on Node 2, all ingest pods return `503` until Node 2 returns.
- **Recommended remediation:** Make stream replica count configurable via `GOVSHIELD_NATS_STREAM_REPLICAS` (defaulting to `3` in Helm `values.yaml`, `1` only in single-node dev compose), unify `duplicate_window=10m` across Go and Python, and declare stream provisioning via a deterministic NATS bootstrap job.
- **Required regression tests:** Unit tests asserting `NATSConfig.StreamReplicas` propagates to `StreamConfig.Replicas`, plus 3-node NATS cluster failover test in staging.
- **Verification criteria:** `nats stream info GOVSHIELD_TELEMETRY` reports `Replicas: 3` and `Duplicates: 10m0s` in 3-node HA Helm deployments.
