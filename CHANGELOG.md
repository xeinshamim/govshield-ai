# Changelog — GovShield AI Technologies

## [1.8.1] — 2026-12-12 (Security Review, Dual-Control Approvals & GitHub/GitLab Release/Rollback Governance)
### Added
- **Security Hardening Across Endpoint, Ingest, Auth & AI Service (`security/SECURITY_REVIEW_ENDPOINT_API_AUTH_AI.md`)**:
  - `agents/linux-endpoint/internal/transport/mtls.go`: Enforced `https://` scheme validation, mandatory mTLS certificate/key/CA bundle configuration, TLS 1.3 minimum, and bounded 4 KB response drains.
  - `services/ingest/cmd/ingest/main.go`: Enforced TLS 1.3 `tls.RequireAndVerifyClientCert`, constant-time pre-shared bearer token validation (`GOVSHIELD_INGEST_SHARED_TOKEN`), fail-closed rejection of unauthenticated requests unless `GOVSHIELD_ALLOW_INSECURE_LOCAL_INGEST=true`, and `Cache-Control: no-store`.
  - `services/api/app/core/oidc.py`: Enforced minimum 32-character HS256 secrets, required `exp`/`iss`/`aud`/`sub` claims for `RS256`/`ES256`, and aligned `totp` / `aal2`–`aal3` MFA claim detection.
  - `services/api/app/ai/providers.py`: Blocked HTTP 3xx redirects (`_NoRedirectHandler`) and capped local LLM responses at 256 KB (`MAX_AI_RESPONSE_BYTES`).
- **Four-Eyes Dual-Control Human Approval Gate (`services/api/app/approvals/workflow.py`, `app/services/pipeline.py`, `app/main.py`)**: Added `POST /api/v1/approvals/requests`, `POST /api/v1/approvals/{approval_id}/decide`, and `POST /api/v1/approvals/{approval_id}/execute` requiring independent MFA-verified privileged approvers (`soc_lead`, `tenant_admin`, `platform_superadmin`) prior to `production_deploy`, `privileged_operation`, or `incident_response` execution, with WORM SHA-256 chain auditing.
- **GitHub & GitLab Versioning, Automated CI & Human-Approved Deploy/Rollback (`.github/workflows/cd-release-rollback.yml`, `.gitlab-ci.yml`, `docs/RELEASE_ROLLBACK_GOVERNANCE.md`)**: Added tag-driven semantic versioning, full build/test automation across all services, manual `production-approval` / GitLab Protected Environment human gates before Helm production deploy and `helm rollback`, and updated `services/api/tests/test_security_review_and_approvals.py` (**33/33** Python tests passing).

## [1.8.0] — 2026-12-12 (Phase 8: Commercialization, ISO/IEC 27001 Readiness & Regional Expansion)
### Added
- **Offline/Connected License Entitlement Engine (`services/api/app/commercial/licensing.py`, `app/core/config.py`, `app/services/pipeline.py`, `app/main.py`)**: Added `GS1` HMAC-SHA256 constant-time license verification enforcing tenant ID, deployment profile, region, expiration, and node quota checks with `POST /api/v1/licensing/verify` and WORM `license.entitlement.verified` audit logging.
- **ISO/IEC 27001:2022 Annex A Readiness & Regional Overlays (`services/api/app/commercial/iso27001.py`, `docs/PHASE8_COMMERCIAL_ISO27001_GUIDE.md`)**: Added `GET /api/v1/compliance/iso27001?tenant_id=...&region=bd_primary|south_asia|gcc` computing real Control Plane evidence across Annex A controls (`A.5.15`, `A.5.24`, `A.5.36`, `A.8.5`, `A.8.15`, `A.8.16`, `A.8.24`), triage SLA rate, explicit BN/EN non-certification readiness disclaimers, and WORM `compliance.iso27001.exported` auditing.
- **Regional Helm Overlays (`infrastructure/helm/govshield-platform/values-south-asia.yaml`, `values-gcc.yaml`, `templates/deployments.yaml`)**: Added zero-egress regional Helm overlays and Vault `secretKeyRef` injection for `GOVSHIELD_LICENSE_VERIFICATION_KEY` and `GOVSHIELD_REGION`.
- **Enterprise Console Compliance & Licensing UI (`apps/console/src/app/api/console/compliance/iso27001/route.ts`, `licensing/verify/route.ts`, `src/components/ComplianceLicensingView.tsx`)**: Added authenticated SSRF/CSRF-hardened BFF endpoints, Zod schemas, bilingual BN/EN UI, Annex A control table, JSON evidence export, and interactive offline license verifier.
- **Tests & CI**: Added `services/api/tests/test_phase8_commercial_iso.py` (**28/28** Python tests passing), extended `apps/console/tests/console-contracts.test.ts`, and updated `.github/workflows/ci-platform.yml`.

## [1.7.0] — 2026-12-12 (Phase 7: Authorized Pilot Enablement)
### Added
- **Dual-Track Pilot KPI & Gate G6 Reporting Engine (`services/api/app/pilots/reporting.py`, `app/services/pipeline.py`, `app/main.py`)**: Added `GET /api/v1/pilots/report?tenant_id=...&track=...` supporting `bank_revenue_track` (Connected PoC) and `government_reference_track` (Air-Gapped PoC), measuring real triage completion rate, untriaged critical alerts, local AI analyses, prompt injections neutralized, WORM SHA-256 chain verification, 4 automated Gate G6 checks, explicit BN/EN non-certification readiness disclaimers, and WORM `pilot.report.exported` audit logging guarded by `audit_logs:read` RBAC + ABAC + MFA.
- **Enterprise Console Pilot Readiness View (`apps/console/src/app/api/console/pilots/report/route.ts`, `src/components/PilotReportView.tsx`)**: Added authenticated, anti-SSRF BFF route, `PilotTrackSchema` Zod validation, bilingual BN/EN i18n dictionary keys, track switcher UI, 6 live KPI cards, Gate G6 acceptance checklist, WORM export receipt hash, and JSON evidence download.
- **Pilot Onboarding Kit (`infrastructure/pilots/onboard-pilot-tenant.sh`, `README.md`)**: Added RFC-4122 UUID-validated, parameterized `psql -v` tenant onboarding script (immune to SQL injection, supporting `DRY_RUN=1`) and PoC acceptance runbook.
- **Tests & CI**: Added `services/api/tests/test_phase7_pilots.py` (**25/25** Python tests passing), extended `apps/console/tests/console-contracts.test.ts`, and wired `onboard-pilot-tenant.sh` checks into `.github/workflows/ci-platform.yml`.

## [1.6.0] — 2026-12-12 (Phase 6: Security Hardening, 3-Node HA Helm & Air-Gap Proof)
### Added
- **3-Node HA Kubernetes Helm Chart (`infrastructure/helm/govshield-platform/`)**: Complete chart (`Chart.yaml`, `values.yaml`, `values-airgapped.yaml`, `_helpers.tpl`, `namespace-psa.yaml`, `serviceaccounts.yaml`, `deployments.yaml`, `services.yaml`, `pdb.yaml`, `networkpolicies.yaml`, `NOTES.txt`) enforcing 3 replicas per stateless tier, topology spread + anti-affinity, `PodDisruptionBudget` (`minAvailable: 2`), Kubernetes PodSecurity `restricted`, `automountServiceAccountToken: false`, Vault/SOPS `secretKeyRef`, and default-deny zero-egress NetworkPolicies.
- **Offline Air-Gap Supply Chain (`infrastructure/airgap/`)**: `build-airgap-bundle.sh` (pinned OCI image export, CycloneDX & SPDX `syft` SBOMs, `SHA256SUMS.txt`, offline `cosign sign-blob --tlog-upload=false`), `verify-airgap-bundle.sh` (offline `cosign verify-blob`, SHA-256 digest check, SBOM check, and live K8s zero-egress/PSA proof), and `README.md`.
- **Hardening Baseline & Load Benchmark (`security/PHASE6_HARDENING_BASELINE.md`, `services/api/benchmarks/load_benchmark.py`)**: Reproducible multi-tenant ingest/detection/WORM benchmark harness (in-process + allowlisted local/on-prem `--http-target` mode) measuring real EPS, p50/p95/p99 latency, dedup counts, and WORM SHA-256 integrity.
- **CI & Automated Tests**: Added `services/api/tests/test_phase6_hardening_and_load.py` (**22/22** Python tests passing) and `helm-and-airgap` CI job in `.github/workflows/ci-platform.yml`.

## [1.5.0] — 2026-12-12 (Phase 5: Sovereign Local AI Intelligence)
### Added
- **`docs/adr/ADR-006-local-ai-intelligence.md`**: Formal architecture decision for on-premises `vLLM`/`Ollama` inference, prompt-injection sanitization, evidence citation grounding, and deterministic fallback.
- **Sovereign AI Engine (`services/api/app/ai/guardrails.py`, `providers.py`, `service.py`)**:
  - `VllmProvider` (`/v1/chat/completions`), `OllamaProvider` (`/api/chat`), and offline zero-latency `DeterministicRuleAdvisor` behind a unified `LocalInferenceProvider` protocol.
  - Sovereign host allowlist blocking external cloud LLM APIs and link-local/metadata IP ranges.
  - Prompt-injection sanitizer redacting delimiter escapes and hostile telemetry directives while flagging `prompt_injection_detected` and `matched_patterns` for analysts.
  - Output validator enforcing bilingual summaries, blocking unsafe autonomous commands, intersecting `cited_event_ids` strictly with verified `source_event_ids`, and degrading transparently to `deterministic_fallback` on local LLM failures.
- **Control Plane & Console Integration**:
  - Added tenant-scoped `get_alert` / `get_events_by_ids` (including parameterized PostgreSQL RLS SQL), `POST /api/v1/alerts/{alert_id}/analyze` with RBAC `ai:analyze` + WORM audit logging (`ai.analysis.generated`), and AI diagnostics on `GET /api/v1/health`.
  - Added anti-CSRF Console BFF `POST /api/console/alerts/[alertId]/analyze`, bilingual BN/EN Advisory Forensic Brief UI inside `AlertsWorkbench.tsx`, optional `ollama` (`profiles: ["local-ai"]`) service in `docker-compose.platform.yml`, and 6 Phase 5 Python tests (17/17 total passing).

## [1.4.0] — 2026-12-12 (Phase 4: Authenticated Enterprise Security Console)
### Added
- **Standalone Enterprise Security Console (`apps/console/`, Next.js 15, Port 3001)**: Strictly decoupled from `apps/corporate-web`, enforcing `noindex/nofollow` headers + `robots.ts` and self-hosted zero-CDN fonts (`Hind Siliguri`, `Plus Jakarta Sans`, `JetBrains Mono`).
- **Zero-Persistence OIDC Session & BFF Proxy (`apps/console/src/context/ConsoleSessionContext.tsx`, `src/lib/upstreamPolicy.ts`, `src/app/api/console/*`)**: Holds Bearer JWTs strictly in React RAM (never `localStorage`/`sessionStorage`), validates upstream `GOVSHIELD_API_URL` against an SSRF host allowlist, enforces `X-GovShield-Console: 1` + same-origin checks on triage mutations, and validates all UUID/triage payloads with Zod 4.
- **Bilingual (BN/EN) SOC Workspaces**:
  - `AlertsWorkbench.tsx`: Tenant-scoped alert queue, status/severity filters, bilingual titles, MITRE ATT&CK metadata, AI Advisory Only banner, and RBAC-gated triage submission with WORM audit hash receipt.
  - `RulesInspector.tsx`: Searchable inspection of active sovereign Sigma rules loaded in `services/api`.
  - `AuditChainVerifier.tsx`: Append-only WORM audit ledger viewer and SHA-256 cryptographic chain integrity verifier with MFA/RBAC 403 handling.
  - `SessionPanel.tsx`: Live OIDC claims, RBAC capability matrix, and token storage policy panel.
- **Container, Compose, CI & Tests**: Multi-stage non-root standalone `apps/console/Dockerfile`, `govshield-console` service in `infrastructure/docker/docker-compose.platform.yml`, `enterprise-console` job in `.github/workflows/ci-platform.yml`, and 6 automated contract/security tests (`apps/console/tests/console-contracts.test.ts`).

## [1.3.0] — 2026-12-12 (Phase 3: Core Cybersecurity Modules)
### Added
- `MASTER_ROADMAP.md` documenting the 24-month Phase 0–8 schedule, KPI Gates G1–G7, and non-negotiable engineering invariants.
- **GovShield Detect (`services/api/app/detection/engine.py` & `services/api/rules/`)**: Stateful per-tenant Sigma-compatible detection engine, false-positive exclusion support, sliding time-window threshold correlation, and 4 bundled sovereign rules (Webroot Defacement/Webshell `T1491.002`, Ransomware Backup Destruction `T1490`, Credential Bruteforce Correlation `T1110.001`, Reverse Shell `T1059.004`).
- **GovShield API Security & Storage (`services/api/app/core/oidc.py`, `app/repositories/storage.py`, `app/services/pipeline.py`, `app/main.py`)**: Strict OIDC JWT verifier (rejects `alg=none`, checks `iss`/`aud`/`exp`/MFA/roles), parameterized PostgreSQL+TimescaleDB RLS repository, idempotent event ingestion pipeline, RBAC/ABAC-enforced alert triage, and WORM SHA-256 audit hash-chain logging & verification.
- **GovShield Endpoint & Ingest (`agents/linux-endpoint/internal/collector/fim.go`, `internal/transport/mtls.go`, `services/ingest/internal/stream/dedup.go`)**: SHA-256 Linux File Integrity Monitoring watcher, TLS 1.3 mutual-TLS transport client, tenant-scoped TTL event deduplicator, and Go unit tests.
- **End-to-End Integration Tests (`services/api/tests/test_phase3_integration.py`)**: Verifying suppression, alert firing, idempotent dedup, cross-tenant bucket isolation, alert triage, WORM chain integrity, and JWT verification.

## [1.2.0] — 2026-12-12 (Phase 2: Enterprise Architecture & Foundation)
### Added
- ADRs 001–005, STRIDE Threat Model, RBAC/ABAC Matrix, Event/Alert Schema v0, TimescaleDB+WORM+RLS SQL migration, NATS/Keycloak/Compose infrastructure, service skeletons, and CI workflow.

## [1.1.0] — 2026-12-12 (Phase 1: Next.js 15 Corporate Website)
### Added
- Standalone Next.js 15 App Router bilingual corporate website (`apps/corporate-web/`), Docker standalone config, and 6-test verification suite.
