# GovShield AI — Production Go / No-Go Decision Matrix

- **Reconciliation Date:** 2026-12-21 (following Phase 0 Read-Only Audit & Batch A/B Remediation)
- **Previous Weighted Score Snapshot (2026-12-15, superseded):** Stage 1 `66.20` → Stage 3 `89.90` *(retained only in historical reports; weighted percentages are no longer used for release gating to prevent masking critical external blockers)*.
- **Authoritative Readiness Policy:** `READY` · `READY WITH CONDITIONS` · `NOT READY` · `NOT VERIFIED`

---

## 1. Formal Tiered Readiness Decisions (No Percentage Masking)

| Deployment Tier | Scope | Decision | Evidence Basis & Blocking Prerequisites |
|---|---|:---:|---|
| **1. Internal Lab / Development** | Engineering, QA & sandbox environments | **`READY`** | **Verified 2026-12-21:** `201/201` unique automated tests passing (`123` root Node incl. `8` `productionReadinessContracts`, `9` Corporate Web & `13` Console + `78` Python 3.11), `0` npm CVEs across all 3 JS packages, clean `tsc --noEmit` & Vite/Next.js 15 builds, `16/16` migration SHA-256 checksums (`001`–`016`) verified, `6/6` Dockerfiles pinned with `@sha256:`, `values-gcc.yaml` & `values-south-asia.yaml` upgraded to TLS `https://`, all `11` Helm overlays wired across CI/DevSecOps/Staging Acceptance Pack, signed CD supporting Staging/Pilot overlays with accurate `cosignVerified` evidence, and synthetic Encrypt-then-MAC DR round-trip + negative tamper rejection verified. |
| **2. Staging** | Production-like isolated staging cluster | **`NOT VERIFIED`** | Requires live GitHub Actions execution (`ci-platform.yml` `10` jobs + `devsecops-pipeline.yml` `6` jobs), authoritative Git commit SHA capture, live PostgreSQL/TimescaleDB `001`–`016` migration & RLS test execution, live NATS/Redis/Keycloak/MinIO smoke, `helm lint`/`template` + `terraform validate`, Playwright WCAG 2.2 AA E2E, and OWASP ZAP baseline DAST. |
| **3. Controlled Pilot (2,500 endpoints)** | Authorized 2,500-endpoint pilot (Linux & Windows) | **`NOT READY`** | Requires verified Staging pass, Go `-race` tests across ingest & Linux/Windows agents, Windows WiX MSI build & Authenticode signing, Linux kernel-BTF eBPF validation, timed Backup/Restore DR drill, capacity/load test for 2,500 endpoints, operational staffing/training, and explicit pilot authorization. |
| **4. Government Production** | Sovereign ministry/bank production deployment | **`NOT READY`** | Requires completed Controlled Pilot, immutable Cosign-signed runtime image digests, independent third-party VAPT + retest, full RBAC/HSM/KMS/break-glass verification, and formal architecture/security/QA/infra/ops/compliance/customer sign-off. |
| **5. National-Scale Deployment (Multi-DC)** | Multi-DC critical infrastructure & national fleet | **`NOT READY`** | Requires multi-DC sovereign infrastructure, ClickHouse/NATS Supercluster DR chaos drills, sustained high-EPS soak certification, Linux eBPF ABI v2 matrix validation, and regulatory approvals (CSA 2023, Bangladesh Bank ICT, BGD e-GOV CIRT). |

---

## 2. Capability Verification Taxonomy (2026-12-21)

| Capability Area | State | Verified Evidence |
|---|---|---|
| Dual-Track Web Portals (Track A Corporate/Console + Track B Hub/Command/Docs) | `UNIT_TESTED` | Root, Corporate Web (`26` routes), and Console (`21` routes) typechecks/tests/builds PASS (`0` npm CVEs). |
| Express v1 API (`137` parsed handlers: `135` auth-gated + `2` public docs reads) | `INTEGRATION_TESTED` | In-process Express suites passing within `121/121` root Node tests (uses local sandbox fallback persistence). |
| FastAPI Control Plane (`24` endpoints) | `UNIT_TESTED` | `78/78` Python 3.11 `unittest` suite passing (`PYTHONPATH=services/api`); `24/24` documented in `docs/api/openapi.yaml`. |
| Database Migrations `001`–`016` & ClickHouse DDL | `IMPLEMENTED` | `16/16` SHA-256 checksums OK (`database/verify_migration_checksums.sh`); live DB execution pending CI/Staging. |
| Go Ingest & Linux/Windows Endpoint Agents (`13` Go test files) | `IMPLEMENTED` | Source & tests present; `0` pre-compiled binaries committed; `go` compiler / BTF kernel / Windows host unavailable in sandbox. |
| Helm (`11` overlays), Terraform, Harbor, Vault, Keycloak, NATS, DR & Air-Gap IaC | `IMPLEMENTED` | `6/6` Dockerfiles `@sha256:` pinned; `11/11` Helm overlays zero plaintext `http://`; live cluster validation pending CI/Staging. |
| Live Staging / Pilot / VAPT / ISO 27001 / Regulatory Sign-off | `NOT VERIFIED` | No live deployment URLs, signed runtime digests, timed DR drill logs, or external audit certificates attached. |

---

## 3. Verified 2026-12-21 Remediations Closed In-Repo

1. **Regional Helm TLS Parity:** Upgraded `aiBaseUrl` from `http://` to `https://` in `values-gcc.yaml` (`:24`) and `values-south-asia.yaml` (`:25`) to match `values-airgapped.yaml` and `values-production.yaml`.
2. **Release Pre-Flight Coverage:** Extended `infrastructure/scripts/verify-production-release.sh` to enforce zero plaintext `http://` across all `9` env/regional overlays (`dev`, `integration`, `sectest`, `staging`, `pilot`, `production`, `dr`, `gcc`, `south-asia`) in addition to `airgapped` and `multidc` (`11/11` overlays).
3. **OpenAPI 3.1 Full Track A Parity:** Expanded `docs/api/openapi.yaml` to `45` documented paths covering **`24/24` (100%)** of the Track A FastAPI control-plane endpoints (`services/api/app/main.py`) plus core Track B Express paths.
4. **Automated Regression Contract Test:** Added `src/server/__tests__/productionReadinessContracts.test.ts` (8 tests) enforcing OpenAPI FastAPI parity, 11-overlay Helm TLS, staging/production fail-closed env templates, `@sha256:` Dockerfile pinning, 16 migration checksums, non-percentage Go/No-Go gates, 11-overlay CI/DevSecOps/acceptance-pack coverage, and CD Staging/Pilot + `cosignVerified` integrity.
5. **Toolchain Pin Honesty & Config Documentation:** Retained Next.js 15 sub-app TypeScript `5.8.3` / CJS compatibility (`__dirname` in `next.config.ts`) and marked local-dev `http://` defaults in `.env.example` and `values.yaml` as dev-only.
6. **CI/DevSecOps/Acceptance-Pack 11-Overlay Parity:** Upgraded `.github/workflows/ci-platform.yml`, `.github/workflows/devsecops-pipeline.yml`, and `infrastructure/scripts/run-staging-acceptance-pack.sh` to lint/render all `11/11` Helm overlays (`dev`–`multidc`, including layered `values-airgapped.yaml`+`values-gcc.yaml` and `values-production.yaml`+`values-multidc.yaml`) with zero `0.0.0.0/0` egress checks while preserving legacy gate ID `g07_helm_7env_validate`.
7. **Signed CD Staging/Pilot Coverage & Evidence Integrity Fix:** Added `values-staging.yaml` and `values-pilot.yaml` to `.github/workflows/cd-release-rollback.yml`, added `values-airgapped.yaml` layering for `values-gcc.yaml`, and fixed the hardcoded `"cosignVerified": true` field so it reflects actual Cosign verification execution.
8. **Synthetic DR Encrypt-then-MAC & Tamper Rejection Check:** Executed `backup-sovereign-state.sh` and `restore-sovereign-state.sh` against a synthetic temporary fixture (`SHA256SUMS.txt` OK, `RTO_SECONDS=1`) and confirmed 1-byte ciphertext tampering fails closed (`DR_TAMPER_REJECTION=OK`). Live PostgreSQL/MinIO DR drill remains an external Staging/Pilot gate.
