# GovShield AI — STRIDE Threat Model (Phase 2 Baseline)

Version: 1.0 · Date: 2026-12-12 · Scope: Endpoint Agent, Go Ingest, NATS JetStream, FastAPI Control Plane, PostgreSQL/TimescaleDB, MinIO, Keycloak, Local AI Service.

## Trust Boundaries
1. **TB-1 (Public Internet ↔ Corporate Web)**: Unauthenticated HTTP traffic isolated strictly to `apps/corporate-web`.
2. **TB-2 (Monitored Linux Host ↔ Go Ingest)**: Per-agent mTLS (TLS 1.3) carrying signed Event Schema v0 payloads.
3. **TB-3 (Ingest ↔ NATS JetStream ↔ FastAPI/Detection)**: Internal Docker/K8s network with per-tenant NATS subject permissions and service credentials.
4. **TB-4 (FastAPI ↔ Sovereign Storage)**: Parameterized SQL over TLS with PostgreSQL Row-Level Security (`app.current_tenant_id`) and WORM audit triggers.
5. **TB-5 (Telemetry ↔ Local AI Inference)**: Untrusted telemetry isolation boundary preventing prompt injection and prohibiting autonomous execution.

## STRIDE Threat Matrix

| Category | Component / Vector | Risk | Concrete Mitigation Control | Verification Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Spoofing** | Rogue host impersonating a registered endpoint agent | High | Per-agent X.509 mTLS client certificates signed by internal CA; certificate fingerprint bound to `agent_id` and `tenant_id` | Phase 3 mTLS integration test |
| **Spoofing** | Forged JWT bearer token on FastAPI control plane | Critical | Strict OIDC JWKS signature, `iss`, `aud`, `exp`, and `tenant_id` verification via Keycloak; reject `alg=none` | Phase 2/3 auth unit + integration tests |
| **Tampering** | Malicious actor deleting or editing SOC audit trail in DB | Critical | PostgreSQL `BEFORE UPDATE OR DELETE` WORM trigger (`prevent_audit_log_mutation`) + cryptographic SHA-256 hash chaining (`prev_hash` → `entry_hash`) | Phase 2 SQL migration verification |
| **Tampering** | Compromised container image or offline air-gap bundle | High | `cosign` image signing, `Syft` CycloneDX SBOM generation, `Trivy` vulnerability gate blocking Critical/High CVEs in CI | CI security pipeline |
| **Repudiation** | Operator denies modifying detection rules or closing alerts | High | Every mutating API route writes an immutable WORM `audit_logs` record capturing `actor_sub`, `tenant_id`, `action`, `resource_id`, and `request_id` | Phase 2/3 API audit test |
| **Information Disclosure** | Cross-tenant telemetry or incident leak | Critical | Mandatory PostgreSQL RLS policies (`tenant_id = current_setting('app.current_tenant_id', true)::uuid`) + NATS subject prefix isolation + ABAC middleware | Phase 2/3 multi-tenant isolation test |
| **Information Disclosure** | Telemetry leaking to external cloud APIs in air-gapped mode | Critical | Zero outbound calls in `airgapped` profile; local vLLM/Ollama only; zero external font/script CDNs | Automated air-gap zero-egress test |
| **Denial of Service** | Flood of malformed or burst events overwhelming ingestion | High | Go ingest payload size cap (256 KB), strict JSON Schema v0 validation, JetStream `max_bytes` / `max_msgs` backpressure, and endpoint local ring buffer | Phase 3/6 load test (5k–10k EPS) |
| **Elevation of Privilege** | Prompt injection in process command lines triggering remediation | Critical | Telemetry strictly delimited as untrusted data; local AI outputs structured advisory JSON only and holds zero credentials or execution tools | Phase 7 AI red-team test suite |
| **Elevation of Privilege** | Container escape on on-premises host | High | Non-root container UIDs, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, least-privilege Linux eBPF capabilities isolated to endpoint daemon | Docker & K8s security lint |
