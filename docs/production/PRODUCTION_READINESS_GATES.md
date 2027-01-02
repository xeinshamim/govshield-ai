# GovShield AI — Production Readiness Gates

- **Last Reconciled:** 2026-12-21
- **Classification:** L3 Confidential — Executive Program Governance & Release Authority
- **Overall Program Gate Status:** **`NOT_READY_FOR_PRODUCTION` / `BLOCKED` on External CI, Staging, DB, IdP, DR, Load & VAPT Gates**
- *(Repository code and local unit/build suites for Node.js, TypeScript, and Python pass deduplicated tests; Phase 1 Go fixes and Phases 2–4 hardening are complete in source and awaiting Go 1.23 / Linux CI & Staging execution.)*

---

## 1. Gate Governance Principles (Evidence-Over-Claims)

GovShield AI enforces a strict, non-negotiable release taxonomy so government procurement officers, CISOs, and sovereign operators always see exact verification status rather than marketing assumptions:

- **`UNIT_TESTED` (PASS):** Automated deterministic tests executed and verified in the current workspace or CI runner.
- **`IMPLEMENTED`:** Production code, manifests, policies, or scripts written and statically validated, awaiting target infrastructure runtime execution.
- **`BLOCKED`:** Requires external toolchain or live infrastructure not present in the local sandbox (`go` 1.23, `psql`/PostgreSQL 16, `docker`/`trivy`/`syft`/`cosign`, `helm`, Keycloak 26, Redis cluster, MinIO cluster, or staging Kubernetes).
- **`NOT_EXECUTED`:** Requires independent third-party engagement (accredited VAPT firm or ISO/IEC 27001 certification body).

**Release Sign-Off Rule:** Production launch authorization requires **all nine gates (`G-01` through `G-09`)** to reach verified `PASS` with archived SHA-256 evidence bundles.

---

## 2. Mandatory Gate Matrix

| Gate ID | Gate Name | Acceptance Criteria | Current Status | Evidence / Blocker |
| :--- | :--- | :--- | :--- | :--- |
| **G-01** | **TypeScript, Next.js & Vite Builds + Unit Tests** | `tsc --noEmit`, `eslint firestore.rules`, `vite build`, `next build` (Console & Corporate Web), full deduplicated JS/TS tests pass | `UNIT_TESTED` (**PASS**) | Root `npm test`, standalone `apps/corporate-web` & `apps/console` tests/builds, `lint:security`, `tokens:check`, and `contracts:check` PASS |
| **G-02** | **Python Control Plane Unit & Security Tests** | `services/api` `unittest` suite passes under both `GOVSHIELD_ENV=testing` and default env; `eval/run_eval.py` = 100% | `UNIT_TESTED` (**PASS**) | `services/api` security, RBAC, FinOps, AI guardrail, and DR fixture tests PASS |
| **G-03** | **Go Agents & Ingest Race Tests + `go.sum` Lockfile** | `go test -race ./... && go vet ./...` across `agents/linux-endpoint`, `agents/windows-endpoint`, `services/ingest`; authentic `services/ingest/go.sum` verified | `BLOCKED` | Phase 1 fixes (`DEF-001`..`003`) implemented in source; `go` 1.23 absent in sandbox (`DEF-004` blocked) |
| **G-04** | **PostgreSQL 16 Migrations `001`–`016` & `NOBYPASSRLS` Isolation** | Clean & idempotent advisory-locked `./database/migrate.sh`, `public`+`soc` zero-policy/`WITH CHECK` audit == 0, `run_postgres_rls_tests.sh` PASS under `govshield_app` & `govshield_runtime` | `BLOCKED` | Pinned `database/migrations/CHECKSUMS.sha256` cryptographically verified (`22/22` locked migrations + automated tamper test); live `psql`/DB absent locally |
| **G-05** | **Phase 2 Container Hardening & Signed Supply Chain** | Hardened Dockerfiles + `.dockerignore`, Trivy 0 Critical/High, Syft CycloneDX SBOM, Cosign sign + verify, Helm deploy + rollback | `BLOCKED` | Phase 2 Dockerfile & `.dockerignore` hardening `IMPLEMENTED` in source (`verify-production-release.sh`: `0 issues`, Harbor `DRY_RUN=1` PASS); live `docker`/`trivy`/`syft`/`cosign`/`helm` execution absent locally |
| **G-06** | **Live Keycloak 26 OIDC + MFA + Back-Channel Logout E2E** | Real PKCE `S256`, TOTP/WebAuthn AAL2 enforcement, refresh rotation, instant SID/SUB logout across replicas | `BLOCKED` | Live Keycloak 26 & Redis cluster absent |
| **G-07** | **Live Disaster Recovery & WORM Continuity Drill** | Encrypted backup + restore of PG/Keycloak/NATS/MinIO with measured `RTO_SECONDS` and `verify_audit_worm_chain() == 0` | `BLOCKED` | Live stateful cluster & `pg_dump`/`mc` absent |
| **G-08** | **60-Minute Staging Endurance, Burst & Alerting Drill** | `staging_endurance_test.py --duration-seconds 3600` meets latency/error SLOs; Prometheus/Alertmanager fires & routes alerts | `BLOCKED` | Staging K8s cluster absent |
| **G-09** | **Independent Accredited Third-Party VAPT** | Accredited assessor report + re-test sign-off with `0` Critical and `0` High open findings | `NOT_EXECUTED` | External security firm engagement required |

---

## 3. Gate Closure Execution Sequence (Staging & CI Runner)

When deploying to an authorized Linux CI/staging environment with full toolchains, close the remaining blocked gates in this exact dependency order:

1. **Close `G-03` (Go Supply Chain & Race Verification):**
   ```bash
   (cd services/ingest && go mod tidy && go mod verify && go vet ./... && go test -race ./...)
   (cd agents/linux-endpoint && go vet ./... && go test -race ./...)
   (cd agents/windows-endpoint && go vet ./... && go test -race ./...)
   ```
2. **Close `G-04` (PostgreSQL 16 + RLS Isolation):**
   ```bash
   bash database/verify_migration_checksums.sh
   ./database/migrate.sh
   bash database/tests/run_postgres_rls_tests.sh
   ```
3. **Close `G-05` (Signed Container Build & Air-Gap Bundle):**
   ```bash
   bash infrastructure/harbor/harbor-build-sign-push.sh
   helm lint infrastructure/helm/govshield-platform -f infrastructure/helm/govshield-platform/values-production.yaml
   helm lint infrastructure/helm/govshield-platform -f infrastructure/helm/govshield-platform/values-airgapped.yaml
   ```
4. **Close `G-06` (Live Identity & Back-Channel Logout):**
   - Import `infrastructure/keycloak/govshield-realm.json` into Keycloak 26, enforce WebAuthn/TOTP MFA, verify `S256` PKCE login, and confirm instant `401 token_revoked` across >= 2 API replicas after logout.
5. **Close `G-07` & `G-08` (DR Drill + 60-Minute Endurance + Alerting):**
   - Run `backup-sovereign-state.sh` + `restore-sovereign-state.sh` against staging standby, record `RTO_SECONDS`, then run `staging_endurance_test.py --duration-seconds 3600` while verifying Prometheus/Alertmanager alert delivery.
6. **Close `G-09` (External VAPT):**
   - Provide staging environment + threat model (`docs/security/THREAT_MODEL_STRIDE.md`) to an accredited security testing firm and archive signed zero-Critical/zero-High re-test attestation.

---

## 4. Sign-Off Evidence Package Requirements

Every closed gate must attach:
- Exact Git commit SHA and signed release tag (`vX.Y.Z`).
- Raw tool output logs hashed with SHA-256 (`sha256sum`).
- Approving engineer `sub` and independent reviewer `sub` (four-eyes verification).
- Explicit list of any accepted residual risks (only Medium/Low risks eligible for time-bound CISO waiver; zero Critical/High waivers permitted).
