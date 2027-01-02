# GovShield AI — Architecture Decision Records (ADR) Index

Canonical index of accepted and implemented ADRs in `docs/adr/`.

| ID | File | Topic | Status |
| :--- | :--- | :--- | :--- |
| ADR-001 | `ADR-001-dual-runtime.md` | Dual Runtime Architecture (Go Endpoint/Ingest + Python API/Detection) | Accepted |
| ADR-002 | `ADR-002-nats-jetstream.md` | NATS JetStream for Sovereign Event Streaming | Accepted |
| ADR-003 | `ADR-003-sovereign-storage.md` | Sovereign Storage Stack (PostgreSQL + TimescaleDB + MinIO) | Accepted |
| ADR-004 | `ADR-004-identity-keycloak-rbac.md` | Identity, Access Control & Console Isolation (Keycloak OIDC + RBAC/ABAC + MFA) | Accepted |
| ADR-005 | `ADR-005-dual-deployment-profiles.md` | Dual Deployment Profiles (Docker Compose → 3-Node HA Helm/K8s) | Accepted |
| ADR-006 | `ADR-006-local-ai-intelligence.md` | Sovereign Local AI Intelligence (`vLLM` / `Ollama`) & Deterministic Fallback | Accepted |
| ADR-008 | `ADR-008-canonical-sovereign-production-control-plane.md` | Canonical Sovereign Production Control Plane vs Prototype Preview Portal | Accepted |
| ADR-009 | `ADR-009-national-scale-multidc-and-windows-telemetry-strategy.md` | Multi-DC Architecture, eBPF ABI v2 & Windows Telemetry Strategy | Implemented (2A/2B/2C) / Proposed (eBPF v2) |
| ADR-014 | `ADR-014-canonical-onprem-production-stack.md` | Canonical On-Premises Production Architecture & Dual-Stack Governance | Accepted |
| ADR-015 | `ADR-015-sovereign-track-convergence-and-rbac-unification.md` | Sovereign Track Convergence & Unified RBAC Taxonomy | Accepted |
| ADR-016 | `ADR-016-cross-platform-clients-and-native-pkce.md` | Cross-Platform Client Strategy & Native OIDC PKCE Architecture | Accepted |
| ADR-017 | `ADR-017-ai-emergency-kill-switch-and-dual-control.md` | Runtime AI Emergency Kill Switch & Centralized Dual-Control | Accepted |
| ADR-018A | `ADR-018-canonical-track-a-boundary-and-zero-trust-hardening.md` | Canonical Track A Production Boundary & Zero-Trust Runtime Hardening | Accepted |
| ADR-018B | `ADR-018-ed25519-hardware-bound-offline-licensing.md` | Asymmetric Ed25519 Hardware-Bound Offline Licensing (`GS2`) | Accepted |
| ADR-019 | `ADR-019-signed-model-manifests-and-envelope-encryption.md` | Signed AI Model Manifests & Envelope Encryption Interface | Accepted |
| ADR-020 | `ADR-020-unified-bilingual-ai-guardrails-cache-and-backpressure.md` | Unified Bilingual AI Guardrails, Tenant-Isolated Caching & Backpressure | Accepted |
| ADR-021 | `ADR-021-additive-migration-017-model-governance-audit-finops.md` | Additive Migration 017 for Licensing, Model Governance, AI Audit & FinOps | Accepted |
| ADR-022 | `ADR-022-timescaledb-rls-and-soc-guc-migration-remediation.md` | TimescaleDB RLS & SOC GUC Migration Remediation | Implemented |
| ADR-023 | `ADR-023-assigned-portal-access-and-command-architecture.md` | Assigned-Portal-Only Access Control & 10-Domain National Command Architecture | Accepted & Implemented |
| ADR-024 | `ADR-024-express-vs-fastapi-api-ownership-matrix.md` | Express vs. FastAPI Authoritative API Ownership Matrix & Track B Cutover Policy | Accepted & Enforced |

## Numbering Notes

- **Reserved/Skipped Numbers:** `ADR-007` and `ADR-010–ADR-013` are reserved historical slots.
- **Legacy Dual `ADR-018`:** Both `ADR-018-canonical-track-a-boundary-and-zero-trust-hardening.md` and `ADR-018-ed25519-hardware-bound-offline-licensing.md` retain their historical filenames to preserve automated contract test references (`enterpriseAiSecurityContracts.test.ts` and `verify-production-release.sh`). New ADRs MUST start at **`ADR-025`**.
