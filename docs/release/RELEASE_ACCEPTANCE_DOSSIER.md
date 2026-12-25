# GovShield AI — Phase 12 Sovereign Release Acceptance Dossier

- **Document ID:** `GS-REL-PHASE12-DOSSIER-v2.0`
- **Last Updated:** 2026-12-24
- **Platform Release Baseline:** GovShield AI Platform `v2.0.0` (Track A Sovereign Control Plane + Track B Operational Command/SOC/Forensic/Governance Suite + Cycle 2 Enterprise UI Security & UX Compliance)
- **Associated Audit & Readiness Artifacts:**
  - `docs/audit/PRODUCTION_ACCEPTANCE_CHECKLIST.md`
  - `docs/audit/PHASE_0_TO_12_MASTER_EXECUTION_LEDGER.md`
  - `docs/audit/STAGING_VALIDATION_PLAN.md`
  - `docs/audit/VAPT_READINESS_PACKAGE.md`
  - `docs/audit/UI_RELEASE_ACCEPTANCE_REPORT.md`
  - `docs/governance/GOVERNMENT_PILOT_READINESS_PACKAGE.md`
  - `docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md`
  - `infrastructure/scripts/run-staging-acceptance-pack.sh`

---

## 1. Honest Current Release Verdict & Authority Boundary

> **Current Verified Status (Local / Repository Sandbox):** **`READY FOR INTERNAL LAB`** (`LOCAL_BASELINE_PASSED_STAGING_PENDING` — `10/10` Local Pack Gates PASS)  
> **Controlled Pilot / National Production Status:** **`BLOCKED PENDING LIVE STAGING EXECUTION, INDEPENDENT VAPT, AND FORMAL AUTHORITY SIGN-OFF`**

No live PostgreSQL 16 cluster, Keycloak IdP, Kubernetes/Helm cluster, Harbor/Cosign signing runner, MinIO WORM cluster, 60-minute endurance soak, or independent third-party VAPT engagement has been executed inside the sandboxed development container. This dossier defines the exact evidence bundle, acceptance thresholds, fail-closed staging runner, rollback triggers, and multi-authority sign-off procedure required to promote GovShield AI from **`READY FOR INTERNAL LAB`** to **`READY FOR CONTROLLED PILOT`** and subsequently **`READY FOR NATIONAL PRODUCTION`**.

---

## 2. Verified Local & Repository Engineering Baseline

The following engineering controls and test suites are implemented and verified in the repository prior to staging promotion:

| Domain | Verified Artifact / Control | Verification Evidence |
| :--- | :--- | :--- |
| **Application & API Suites** | Express Track B Backend + Track A Next.js Console BFF + Corporate Web + FastAPI Telemetry/AI Core + Cycle 1 & Cycle 2 UI Security/WCAG Compliance Suites | `npm test` (`156/156` root Node/TS tests) + `apps/console` (`32/32`) + `apps/corporate-web` (`9/9`) + `services/api/tests` (`117/121` Python passing; `4` optional-`fastapi` skipped in lightweight sandbox) · `0` runtime CVEs (`npm audit --omit=dev` across root, `apps/console`, and `apps/corporate-web`) |
| **Build, Type Safety & Live Browser Smoke** | Strict TypeScript checks across all 3 apps + Firestore rules lint + Vite 8 & Next.js 15.5.29 production bundles + live `node server.ts` + live `apps/console` dynamic CSP nonce SSR + real Headless Chromium 5-viewport/Dark+Light verification | `npm run lint` (`0` errors) + `apps/console` `typecheck`/`next build` (`23/23` routes, live per-request CSP nonce rotation verified) + `apps/corporate-web` `typecheck`/`next build` (`26/26` routes) + `npx eslint firestore.rules` (`0` errors) + `npm run build` + `verify-live-production-browser.mjs --require-browser` (`33` real Chromium renders + `5` live WCAG 2.2 AA / Bengali / `<th scope>` / semantic token / secret-hygiene DOM audits, `0` overflow, `0` JS errors) |
| **Database Schema & Immutability** | Protected numbered PostgreSQL migrations `001–016` + additive `017–021` (including Migration `013` RLS `WITH CHECK`, `014` WORM immutability, `015` Governance/Kill-Switch/Devices `FORCE RLS`, `016` `security_invoker` views & `soc.domain_state_snapshots`), `pg_advisory_lock` serialization, and `public` + `soc` schema RLS/`WITH CHECK` audits | `bash database/verify_migration_checksums.sh` (`16/16` SHA-256 locked via `database/migrations/CHECKSUMS.sha256`) + `sha256sum -c database/migrations/CHECKSUMS_ADDITIVE.sha256` (`017–018` OK) |
| **Track B PostgreSQL Convergence (`GAP-01`)** | `WriteThroughPersistenceAdapter` + `DomainStateRepository` across all 5 governance/security services (`GovernancePolicyService`, `DeviceRegistryService`, `AiKillSwitchService`, `CriticalActionAuthService`, `IdentityGovernanceService`) | `postgresWriteThroughConvergence.test.ts` (cross-replica rehydration, parameterized `set_config`, cold-start safety, fail-closed startup enforcement) |
| **AI Governance & Kill Switch** | 5-level fail-closed AI Kill Switch (Global, External Egress, Model, Feature, Agency), hard env override, active job abort, dual-control reactivation, tamper-evident audit chain | `track1SecurityHardening.test.ts` + Python AI kill-switch tests |
| **Identity, MFA & Session Security** | OIDC PKCE `S256` (web + native desktop/Android/iOS clients), refresh token single-use rotation (`refreshTokenMaxReuse=0`), Back-Channel Logout 1.0, multi-instance revocation, fail-closed `401`/`503`, Cycle 2 idle timeout (25m/30m), cross-tab `BroadcastChannel` revocation sync, Multi-SIEM deploy MFA step-up (`X-GovShield-MFA-Assertion`) | `authPhase2.test.ts`, `backchannelLogout.test.ts`, `uiSecurityComplianceAudit.test.ts`, `test_phase5_keycloak_mfa.py` |
| **API Contract & Sovereign Pre-Flight** | Canonical OpenAPI 3.1.0 (`docs/api/openapi.yaml` — `45` paths incl. `24/24` FastAPI routes), RFC 9457 Problem Details, `11` Helm overlays (`dev/integration/sectest/staging/pilot/production/dr/gcc/south-asia/airgapped/multidc`), Sovereign Terraform IaC, pinned `@sha256:` Dockerfiles, Phase 11 operational runbooks, Cycle 1 & Cycle 2 UI Audit Package (`docs/audit/UI_*.md`) | `bash infrastructure/scripts/verify-production-release.sh` (`39/39` checks, `0` issues) + `run-staging-acceptance-pack.sh --mode local` (`10/10` local gates PASS) |

---

## 3. Phase 12 — 12-Gate Sovereign Release Acceptance Matrix

Every gate below MUST record **`PASS`** with a SHA-256-hashed evidence artifact inside the staging acceptance bundle before Controlled Pilot or Production Go-Live approval may be granted.

| Gate | Release Acceptance Domain | Executable Verification Command / Procedure | Quantitative Pass Threshold | Local Status | Staging / Go-Live Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **G-01** | **Staging & CI 19-Dependency Readiness** | `bash infrastructure/scripts/discover-staging-environment.sh` | `PRESENT=19/19`, `ABSENT=0/19` on authorized CI/staging runner | `BLOCKED (0/19 local)` | **REQUIRED** |
| **G-02** | **JS/TS, Python & Go/eBPF/MSI CI Builds** | `.github/workflows/ci-platform.yml` + `npm run lint && npm test && npm run build` + Python `unittest` | `0` compile/lint errors, `100%` test pass rate, Go `-race` clean, eBPF CO-RE + Windows WiX v4 MSI built | `PASS (JS/TS/Next.js/Py); BLOCKED (Go/eBPF/MSI)` | **REQUIRED** |
| **G-03** | **Migration Checksum Lock & Live PostgreSQL 16 `NOBYPASSRLS` Isolation** | `bash database/verify_migration_checksums.sh` && `DATABASE_URL=... bash database/migrate.sh` && `bash database/tests/run_postgres_rls_tests.sh` | `16/16` checksums valid; `POSTGRES_RLS_ISOLATION_SUITE_PASSED` under `govshield_app` (`NOBYPASSRLS`); `0` cross-tenant leaks; `0` broken WORM audit links | `PASS (checksums); BLOCKED (live PG16)` | **REQUIRED** |
| **G-04** | **Supply-Chain Provenance (Harbor, Trivy, Syft SBOM, Cosign)** | `bash infrastructure/harbor/harbor-build-sign-push.sh` + `verify-production-release.sh --require-digests` | `0` unresolved Critical/High CVEs, CycloneDX SBOM attached, immutable `@sha256:` digests, `cosign verify` & `cosign verify-attestation` exit `0` | `PASS (static/lockfiles/0 CVEs); BLOCKED (live Harbor/Cosign)` | **REQUIRED** |
| **G-05** | **Keycloak OIDC, PKCE `S256`, MFA & Session Revocation Drill** | Staging Keycloak `govshield` realm + BFF Back-Channel Logout + multi-instance Redis revocation drill | PKCE `S256` enforced, `amr`/`acr` (`aal2`/`aal3`) enforced on privileged roles, rotated refresh token replay rejected, revoked session blocked `< 5s` across all replicas | `PASS (LOCAL); BLOCKED (live Keycloak/Redis)` | **REQUIRED** |
| **G-06** | **AI Emergency Kill Switch & Dual-Control Authorization Drill** | Execute `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md` on live staging | Global/Egress/Model/Feature/Agency kill switch halts active & new AI calls `< 5s`, deterministic SOC/forensic workflows stay `200 OK`, reactivation blocked without dual-control approval | `PASS (LOCAL); BLOCKED (live multi-replica)` | **REQUIRED** |
| **G-07** | **Infrastructure as Code, 11-Overlay Helm & Kubernetes Rollback Drill** | `helm lint`/`helm template` on all `11` overlays + `terraform validate` + `.github/workflows/cd-release-rollback.yml` | Zero plaintext `http://`, Pod Security `restricted`, NetworkPolicies enforced, controlled `helm rollback` restores prior healthy revision cleanly | `PASS (STATIC); BLOCKED (live K8s/Helm/TF)` | **REQUIRED** |
| **G-08** | **WCAG 2.2 AA Accessibility & Multi-Portal E2E Smoke** | `node infrastructure/scripts/verify-live-production-browser.mjs --require-browser` + `npx playwright test tests/e2e/wcag-a11y-and-portal-smoke.spec.ts` | `0` overflow across `320–1440px`, `0` critical/serious WCAG 2.2 AA violations across all 4 portals (light & dark themes, EN & BN), zero console/page errors | `PASS (live local Chromium 33 renders); BLOCKED (CI @axe-core/playwright & real devices)` | **REQUIRED** |
| **G-09** | **60-Minute Staging Endurance, Burst & k6 SLO Verification** | `python3 infrastructure/benchmarks/staging_endurance_test.py --duration-seconds 3600 ...` & `k6 run infrastructure/benchmarks/k6-sovereign-slo.js` | `classification == "STAGING_60M_ENDURANCE"`, 5xx error rate `< 0.1%` (max `< 1.0%`), `p95` within SLO budget, `0` pod OOMKills or memory leaks | `PASS (harness/smoke); BLOCKED (60m staging soak)` | **REQUIRED** |
| **G-10** | **Encrypted Disaster Recovery & WORM Forensic Custody Drill** | `backup-sovereign-state.sh` + `restore-sovereign-state.sh` + `WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md` | `HMAC-SHA256` & `SHA256SUMS.txt` verified, `verify_audit_worm_chain()` = `0` broken links, measured `RTO_SECONDS <= 3600`, measured `RPO <= 6h` | `PASS (dry-run test); BLOCKED (live DB/MinIO)` | **REQUIRED** |
| **G-11** | **Observability, SLO Alerting & OWASP ZAP DAST Gate** | `SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md` + Alertmanager firing drill + OWASP ZAP baseline/API scan | `:9091` & `:9092` authenticated metrics scraped, test alert fires & resolves in Alertmanager, `0` High/Critical DAST findings | `PASS (STATIC); BLOCKED (live Prometheus/ZAP)` | **REQUIRED** |
| **G-12** | **Independent Third-Party VAPT & Operator Training Sign-Off** | Deliver `docs/audit/VAPT_READINESS_PACKAGE.md` to accredited assessor; complete SOC/admin operator training | `100%` of Critical & High VAPT findings remediated and verified in signed re-test report; pilot cohort trained | `BLOCKED (external assessor)` | **REQUIRED** |

---

## 4. One-Command Staging Acceptance Pack Execution

Use `infrastructure/scripts/run-staging-acceptance-pack.sh` to generate a deterministic, SHA-256-sealed evidence bundle for audit review.

### 4.1 Local / CI Pre-Staging Mode (Honest Non-Destructive Baseline)
```bash
bash infrastructure/scripts/run-staging-acceptance-pack.sh \
  --mode local \
  --output-dir /tmp/govshield-acceptance-local
```
- Runs all locally executable engineering, build, test, checksum, and production pre-flight checks.
- Explicitly marks external staging gates as `SKIPPED_LOCAL_MODE` and records verdict `LOCAL_BASELINE_PASSED_STAGING_PENDING` — **never** fabricates live staging passes.

### 4.2 Authorized Live Staging Mode (Fail-Closed Release Gate)
```bash
DATABASE_URL="postgresql://<staging-owner>@<staging-pg>:5432/govshield?sslmode=require" \
STAGING_API_URL="https://<authorized-staging-api>" \
STAGING_BEARER_TOKEN="<scoped-staging-smoke-token>" \
  bash infrastructure/scripts/run-staging-acceptance-pack.sh \
    --mode staging \
    --output-dir /var/artifacts/govshield-staging-rc1
```
- Executes all local/CI verification gates PLUS live PostgreSQL migration & `NOBYPASSRLS` isolation tests, Helm lint/template across all `11` overlays, Terraform syntax/validation, and live staging `/api/health` + endurance smoke probes.
- **Fails closed (exits non-zero)** if any required staging CLI tool, secret-scoped environment variable, or gate check is missing or fails.

### 4.3 Evidence Bundle Custody Structure
Every run outputs:
- `<output-dir>/manifest.json` — Machine-readable summary of all gates, timestamps, host metadata, and final honest verdict.
- `<output-dir>/logs/*.log` — Raw captured command outputs (never prints secret environment variables).
- `<output-dir>/SHA256SUMS.txt` — Cryptographic manifest verifiable via `(cd <output-dir> && sha256sum -c SHA256SUMS.txt)`.

---

## 5. Phased Sovereign Rollout & Automatic Rollback Triggers

### 5.1 Controlled Deployment Stages
1. **Phase 12A — Controlled Pilot (2–3 Volunteer Ministries / Agencies, 14–30 days):**
   - Passive telemetry default on all Linux/Windows endpoints; human four-eyes approval required for all SOAR containment actions and AI reactivation.
   - Daily SOC triage review and weekly SLO + audit chain integrity verification.
2. **Phase 12B — Multi-Agency Expansion (10–25 Agencies):**
   - Enable multi-DC NATS Supercluster and ClickHouse cold-tier archival (`values-multidc.yaml`) after Phase 12A stability review.
3. **Phase 12C — National SOC Production Operations:**
   - Full CII sector onboarding under formal Government Release Authority authorization and continuous quarterly DR + VAPT cadence.

### 5.2 Mandatory Automatic Rollback Triggers
Initiate immediate rollback via `.github/workflows/cd-release-rollback.yml` (`helm rollback`) and/or `POST /api/v1/ai/kill-switch/activate` if **any** of the following occurs:
- Any cross-tenant data visibility anomaly or RLS policy failure (`P0` immediate halt).
- Sustained API 5xx error rate `>= 1.0%` over 5 minutes or health probe failure across `>= 50%` of replicas.
- Authentication / session revocation bypass or IdP outage causing fail-open behavior.
- Forensic WORM hash-chain integrity failure (`verify_audit_worm_chain() > 0` broken links).
- Uncontrolled AI execution, unauthorized external egress, or prompt-injection policy bypass (activate Global AI Kill Switch immediately; keep deterministic SOC/forensics online).

---

## 6. Formal Multi-Authority Release Sign-Off Record

> **Attached Staging Evidence Bundle SHA-256:** `PENDING_LIVE_STAGING_EXECUTION`  
> **Attached Signed VAPT Re-Test Report Reference:** `PENDING_INDEPENDENT_VAPT`  
> **Release Target Decision:** `[ ] Controlled Pilot` | `[ ] National Production` | `[X] Hold / Lab Only`

| Authority Role | Required Verification Scope | Designated Signatory | Status | Date (UTC) |
| :--- | :--- | :--- | :--- | :--- |
| **Principal Platform Architect** | Architecture integrity, migration immutability (`001–016`), OpenAPI 3.1 & rollback readiness | _Pending Assignment_ | `PENDING` | `____-__-__` |
| **Chief Information Security Officer (CISO)** | IAM/MFA/PKCE, PostgreSQL `NOBYPASSRLS`, AI Kill Switch, Cosign/SBOM, VAPT closure | _Pending Assignment_ | `PENDING` | `____-__-__` |
| **Head of National SOC Operations** | SOC/Forensics/SOAR/Detection UAT, runbook drills, operator training completion | _Pending Assignment_ | `PENDING` | `____-__-__` |
| **Data Protection & Compliance Officer** | L1–L5 classification, data residency, privacy/no-PII-egress, WORM retention & legal hold | _Pending Assignment_ | `PENDING` | `____-__-__` |
| **Site Reliability & Infrastructure Lead** | 60m endurance soak, Alertmanager firing drill, encrypted DR restore (`RTO <= 3600s`) | _Pending Assignment_ | `PENDING` | `____-__-__` |
| **Independent VAPT Lead** | Signed penetration test & remediation re-test attestation (`0` Critical/High open) | _Pending Assignment_ | `PENDING` | `____-__-__` |
| **Government Release Authority** | Final Controlled Pilot / Production Go-Live authorization | _Pending Assignment_ | `PENDING` | `____-__-__` |
