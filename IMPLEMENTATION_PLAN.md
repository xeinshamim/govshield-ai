# Implementation Plan — GovShield AI Technologies

## Phase 1: Bilingual Corporate Website (Completed)
- [x] Architecture preflight specification (`ARCHITECTURE.md`)
- [x] Standalone Next.js 15 App Router website (`apps/corporate-web`) with strict TypeScript & Tailwind CSS v4
- [x] Self-hosted zero-CDN fonts (`Hind Siliguri`, `Plus Jakarta Sans`, `JetBrains Mono`) & local static imagery
- [x] Bilingual `/bn` (default) & `/en` across all 8 corporate pages + `/privacy`, `/terms`, `/robots.txt`, `/sitemap.xml`
- [x] Hardened `POST /api/contact` (CSRF origin check, rate limiter, honeypot, Zod, optional SMTP) & standalone Docker config
- [x] Automated tests (6/6 passing) and production `next build` verified

## Phase 2: Enterprise Architecture & Foundation (Completed)
- [x] Formal Architecture Decision Records (`docs/adr/ADR-001` through `ADR-005`)
- [x] STRIDE Threat Model (`security/STRIDE_THREAT_MODEL.md`) & RBAC/ABAC Matrix (`security/RBAC_MATRIX.md`)
- [x] Event Schema v0 & Alert Schema v0 JSON Schemas + shared TS contract (`packages/contracts/`)
- [x] Sovereign PostgreSQL + TimescaleDB schema migration (`database/migrations/001_initial_sovereign_schema.sql`) with WORM audit triggers & multi-tenant RLS
- [x] Sovereign infrastructure configs: NATS JetStream (`infrastructure/nats/nats-server.conf`), Keycloak OIDC Realm (`infrastructure/keycloak/govshield-realm.json`), and hardened Docker Compose (`infrastructure/docker/docker-compose.platform.yml`)
- [x] Python FastAPI Core API skeleton (`services/api/`) with RBAC/ABAC enforcement, SHA-256 audit hash-chain verifier, Event Schema v0 validation & runnable `unittest` suite
- [x] Go Ingest service (`services/ingest/`) & Linux Endpoint Agent (`agents/linux-endpoint/`) skeletons with Event v0 validation, bounded ring buffer & Go unit tests
- [x] Multi-stack CI pipeline (`.github/workflows/ci-platform.yml`) with Trivy security gate

## Phase 3: Core Cybersecurity Modules (Completed — Core Verified; Host Go/Docker Pending)
- [x] Linux Endpoint SHA-256 FIM watcher (`agents/linux-endpoint/internal/collector/fim.go`) & strict TLS 1.3 mTLS transport (`internal/transport/mtls.go`)
- [x] Tenant-scoped TTL deduplicator in `services/ingest/internal/stream/dedup.go` wired into `cmd/ingest/main.go`
- [x] Strict OIDC JWT verifier (`services/api/app/core/oidc.py`), 4 sovereign JSON Sigma rules (`services/api/rules/*.json`), stateful per-tenant sliding-window correlator (`app/detection/engine.py`), and parameterized PostgreSQL RLS + WORM repository (`app/repositories/storage.py`)
- [x] End-to-end Python integration tests (`services/api/tests/test_phase3_integration.py` — 11/11 passing)

## Phase 4: Authenticated Enterprise Security Console (Completed — Core Verified; Live Stack Smoke Pending)
- [x] Strictly decoupled Next.js 15 App Router console (`apps/console`, port 3001, `robots.ts` + `X-Robots-Tag: noindex, nofollow`, zero-CDN `@fontsource` fonts)
- [x] Strictly in-memory OIDC Bearer session context (`ConsoleSessionContext.tsx` — never writes tokens to `localStorage`/`sessionStorage`)
- [x] Hardened server-side BFF API proxy routes (`/api/console/status`, `/api/console/alerts`, `/api/console/alerts/[alertId]/triage`, `/api/console/rules`, `/api/console/audit`) with SSRF host allowlist, anti-CSRF origin validation, and Zod 4 contracts
- [x] Bilingual (BN/EN) SOC Alert Triage Workbench, Sigma Detection Rules Inspector, WORM Audit Chain Verifier, and Session/RBAC Policy panel
- [x] Multi-stage non-root standalone `apps/console/Dockerfile`, `govshield-console` wired into `infrastructure/docker/docker-compose.platform.yml`, `enterprise-console` CI job added to `.github/workflows/ci-platform.yml`, and 6/6 contract/security tests passing

## Phase 5: Local AI Intelligence Service (Completed — Core Verified; Live GPU/Ollama Smoke Pending)
- [x] Architecture Decision Record (`docs/adr/ADR-006-local-ai-intelligence.md`)
- [x] Local `vLLM` (`/v1/chat/completions`) and `Ollama` (`/api/chat`) inference adapters + `DeterministicRuleAdvisor` under `LocalInferenceProvider` abstraction (`services/api/app/ai/providers.py`, `service.py`)
- [x] Sovereign host egress allowlist, untrusted telemetry prompt-injection sanitizer, evidence citation grounding, and advisory-only output safety validator (`services/api/app/ai/guardrails.py`)
- [x] Control Plane `POST /api/v1/alerts/{alert_id}/analyze` with RBAC (`ai:analyze`), ABAC tenant isolation, MFA enforcement, and WORM SHA-256 audit logging (`ai.analysis.generated`)
- [x] Console BFF `POST /api/console/alerts/[alertId]/analyze`, bilingual BN/EN Advisory Forensic Brief UI in `AlertsWorkbench.tsx`, optional Compose `local-ai` Ollama profile, and 6 new Phase 5 integration tests (`services/api/tests/test_phase5_ai_intelligence.py` — 17/17 total Python tests passing)

## Phase 6: Security Hardening, 3-Node HA Helm/Kubernetes & Air-Gap Proof (Completed — Artifacts Verified; Live Cluster/VAPT Pending)
- [x] 3-Node HA Helm chart (`infrastructure/helm/govshield-platform/`) with `replicaCount: 3`, topology spread constraints, `PodDisruptionBudget` (`minAvailable: 2`), `ServiceAccount` (`automountServiceAccountToken: false`), and PodSecurity `restricted` (`runAsNonRoot`, `readOnlyRootFilesystem`, `drop: ["ALL"]`, `RuntimeDefault` seccomp)
- [x] Strict default-deny + zero-egress NetworkPolicies (`templates/networkpolicies.yaml`) and Profile B overrides (`values-airgapped.yaml`) with zero wildcard internet egress CIDRs
- [x] Offline `cosign` + `Syft` supply-chain bundle builder & air-gap verifier (`infrastructure/airgap/build-airgap-bundle.sh`, `verify-airgap-bundle.sh`, `README.md`) + `security/PHASE6_HARDENING_BASELINE.md`
- [x] Ingest & detection load-testing benchmark harness (`services/api/benchmarks/load_benchmark.py`) supporting in-process pipeline verification and allowlisted local/on-prem HTTP cluster benchmarking
- [x] Automated Phase 6 verification tests (`services/api/tests/test_phase6_hardening_and_load.py` — 22/22 total Python tests passing) & `helm-and-airgap` CI job

## Phase 7: Authorized Pilot Enablement (Completed — Core & Console Verified; Live Customer PoC Pending)
- [x] Dual-track Pilot KPI & Gate G6 acceptance reporting engine (`services/api/app/pilots/reporting.py`) with `bank_revenue_track` & `government_reference_track` metadata and explicit BN/EN non-certification readiness disclaimers
- [x] Control Plane `GET /api/v1/pilots/report` & `pipeline.generate_pilot_report` enforcing `audit_logs:read` RBAC, ABAC tenant isolation, MFA verification, and WORM `pilot.report.exported` audit logging
- [x] Enterprise Console BFF (`apps/console/src/app/api/console/pilots/report/route.ts`) & bilingual `PilotReportView.tsx` (track selector, 6 measured KPI cards, 4 Gate G6 operational checks, WORM receipt hash, and JSON evidence export)
- [x] Parameterized PostgreSQL tenant onboarding helper (`infrastructure/pilots/onboard-pilot-tenant.sh`) and PoC runbook (`infrastructure/pilots/README.md`)
- [x] Phase 7 automated verification (`services/api/tests/test_phase7_pilots.py` — **25/25** Python tests passing), `apps/console` Zod contract test (`PilotTrackSchema` + i18n checks), and CI script dry-run checks

## Phase 8: Commercialization, ISO/IEC 27001 Readiness & Regional Expansion (Completed — Core, Console & Overlays Verified; Host Audit Pending)
- [x] Offline/connected HMAC-SHA256 license entitlement signing & verification engine (`services/api/app/commercial/licensing.py`) + `POST /api/v1/licensing/verify` with WORM `license.entitlement.verified` auditing
- [x] ISO/IEC 27001:2022 Annex A operational readiness & SLA evidence pack generator (`services/api/app/commercial/iso27001.py`) + `GET /api/v1/compliance/iso27001` supporting `bd_primary`, `south_asia`, and `gcc` regions with explicit non-certification disclaimers
- [x] South Asia & GCC Helm regional expansion overlays (`infrastructure/helm/govshield-platform/values-south-asia.yaml`, `values-gcc.yaml`) + `GOVSHIELD_REGION` / `GOVSHIELD_LICENSE_VERIFICATION_KEY` `secretKeyRef` injection in `deployments.yaml`
- [x] Enterprise Console BFF (`/api/console/compliance/iso27001`, `/api/console/licensing/verify`) and bilingual `ComplianceLicensingView.tsx` (region switcher, Annex A control table, SLA summary, JSON export, offline license verification form)
- [x] Phase 8 automated verification (`services/api/tests/test_phase8_commercial_iso.py` — **28/28** Python tests passing), Console Zod contracts, and CI Helm template checks

## Post-Phase 8 Host & Field Execution Checklist (Pending External Infrastructure)
- Run `go test -race ./...` (`services/ingest`, `agents/linux-endpoint`), `helm lint` + 3-node Kubernetes air-gap proof, offline `cosign`/`syft` signing, live 5k–10k EPS HTTP+TimescaleDB benchmark, external VAPT, and accredited third-party ISO/IEC 27001 audit
