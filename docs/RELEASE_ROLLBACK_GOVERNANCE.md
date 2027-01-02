# Milestone Versioning, CI/CD & Production Rollback Governance

- **Classification:** L3 Confidential — Release Engineering, DevSecOps & Change Advisory Board
- **Authoritative Workflows:** `.github/workflows/ci-platform.yml`, `.github/workflows/cd-release-rollback.yml`, `.gitlab-ci.yml`, `infrastructure/harbor/harbor-build-sign-push.sh`
- **Companion References:** `docs/deployment/CONTAINER_AND_RELEASE_GUIDE.md`, `docs/production/PRODUCTION_READINESS_GATES.md`, `docs/MIGRATIONS.md`

---

## 1. Milestone Semantic Tags (`GitHub` & `GitLab`)

Every milestone recorded in `CHANGELOG.md` maps directly to an immutable, GPG/SSH-signed Git semantic version tag (`v<major>.<minor>.<patch>`) so any sovereign environment can verify commit provenance and execute deterministic rollbacks:

| Tag | Milestone | Scope |
| :--- | :--- | :--- |
| `v1.1.0` | Phase 1 | Corporate Website (`apps/corporate-web`, Next.js 15) |
| `v1.2.0` | Phase 2 | Architecture ADRs, STRIDE, RBAC/ABAC, Event Schema v0, TimescaleDB+WORM+RLS DDL |
| `v1.3.0` | Phase 3 | Core Cybersecurity Modules (`DETECT`, `API`, `ENDPOINT` FIM/mTLS, `INGEST` Dedup) |
| `v1.4.0` | Phase 4 | Authenticated Enterprise Security Console (`apps/console`, Next.js 15) |
| `v1.5.0` | Phase 5 | Sovereign Local AI Intelligence (`vLLM` / `Ollama`, Prompt-Injection Guardrails) |
| `v1.6.0` | Phase 6 | 3-Node HA Helm Chart, Zero-Egress NetworkPolicies, Offline Cosign/Syft Bundle |
| `v1.7.0` | Phase 7 | Authorized Pilot Enablement (Bank & Government Tracks, Gate G6 KPI Reporting) |
| `v1.8.0` | Phase 8 | Commercial Licensing, ISO/IEC 27001 Readiness, South Asia & GCC Regional Overlays |

### Creating & Verifying a Signed Milestone Tag
```bash
# 1. Confirm clean working tree and passing pre-release verification
git status --short
bash infrastructure/scripts/verify-production-release.sh

# 2. Create signed annotated tag
git tag -s v1.8.0 -m "Release v1.8.0: Phase 8 + Security & Dual-Control Hardening"

# 3. Verify signature locally before pushing
git tag -v v1.8.0
git push origin main --tags
```

---

## 2. Automated Continuous Integration Gates

Every commit, pull/merge request, and release tag executes automated multi-stack verification across both `.github/workflows/ci-platform.yml` and `.gitlab-ci.yml`:

1. **Corporate Web (`apps/corporate-web`):** `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
2. **Enterprise SOC Console (`apps/console`):** `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
3. **Track B Platform & Design/Contract Gates (root):** `npm test`, `npm run lint`, `npm run lint:security`, `npm run tokens:check`, `npm run contracts:check`, `npm run build`.
4. **Control Plane API (`services/api`):** `py_compile`, full `unittest` suite under both default and `GOVSHIELD_ENV=testing`, `services/api/eval/run_eval.py` (`100%` golden pass gate), and multi-tenant ingest/detection/WORM benchmark.
5. **Go Ingest & Endpoint Agents (`services/ingest`, `agents/linux-endpoint`, `agents/windows-endpoint`):** `go mod verify`, `go vet ./...`, `go test -race ./...`, `go build`.
6. **Database Integrity:** `bash database/verify_migration_checksums.sh` (verifies SHA-256 locks across all protected baseline and additive migrations).
7. **Helm & Sovereign Air-Gap Policy:** `helm lint`, rendered manifest assertions verifying zero `0.0.0.0/0` egress rules in air-gapped and GCC overlays, and dry-run shell verification on DR and Harbor scripts.

---

## 3. Mandatory Human Dual-Control Before Production Deploy & Rollback

Production environments must **never** auto-deploy or auto-mutate without authenticated human approval:

- **GitHub Actions (`.github/workflows/cd-release-rollback.yml`):** Both `deploy-production` and `rollback-production` bind to GitHub Environment `production-approval`. Configure Environment Protection Rules with **Required reviewers** (two-person rule, preventing self-approval by the committer) and scope `PRODUCTION_KUBECONFIG_B64` exclusively to that environment.
- **GitLab CI (`.gitlab-ci.yml`):** Both `deploy_production` and `rollback_production` enforce `when: manual`, `allow_failure: false`, and `environment: name: production` backed by GitLab Protected Environments so only authorized platform release officers can execute deploy or rollback jobs.
- **Control Plane API (`/api/v1/approvals/*`):** Runtime privileged operations, release promotions requiring platform configuration changes, and incident containment actions enforce a server-side two-person workflow:
  1. Initiator submits `POST /api/v1/approvals/requests`.
  2. Independent MFA-verified approver (`approver_sub != requester_sub`) approves via `POST /api/v1/approvals/{approval_id}/decide`.
  3. Single-use execution via `POST /api/v1/approvals/{approval_id}/execute`, committing every transition to the tamper-evident WORM SHA-256 ledger.

---

## 4. Production Rollback Procedure & Database Safety Invariants

### 4.1 Rollback Decision Triggers
Initiate immediate controlled rollback if any of the following occur within 30 minutes of deployment:
- Control Plane `/api/v1/readyz` fails or 5xx error rate exceeds `1%` for 3 consecutive minutes.
- Session revocation or OIDC authentication failures spike across replicas.
- NATS JetStream consumer lag grows unbounded due to correlator regression.
- Post-deploy `verify_audit_worm_chain()` or `v_rls_policy_audit` reports any anomaly.

### 4.2 Step-by-Step Rollback Sequence
1. **Confirm Previous Healthy Helm Revision:**
   ```bash
   helm history govshield -n govshield-system
   ```
2. **Execute Approved Rollback Job:**
   - GitHub Actions: trigger `workflow_dispatch` on `.github/workflows/cd-release-rollback.yml` with `operation=rollback` and `rollback_revision=<rev>` (requires `production-approval` reviewer sign-off), **OR**
   - GitLab CI: trigger manual job `rollback_production` with `ROLLBACK_REVISION=<rev>`.
3. **Verify Pod Readiness & Core Invariants:**
   ```bash
   kubectl rollout status deployment -n govshield-system --timeout=3m
   curl -fsS https://console.soc.agency.gov.bd/api/v1/health
   curl -fsS -H "Authorization: Bearer ${TOKEN}" https://console.soc.agency.gov.bd/api/v1/audit-logs/verify
   ```
4. **Post-Rollback Evidence & Incident Review:**
   - Archive failed deployment logs, image digests, and rollback confirmation timestamps in the Change Management Ledger.
   - Quarantine the rolled-back image digest in Harbor so it cannot be accidentally re-deployed.

### 4.3 Database Schema Backward-Compatibility Invariant
- All TimescaleDB/PostgreSQL schema migrations are strictly **forward-only** and backward-compatible across adjacent `N` and `N-1` application releases (expand-and-contract pattern).
- **Never** drop active columns, weaken RLS policies, or disable WORM triggers (`trg_audit_logs_immutable`) during an incident rollback.
- If a schema defect requires structural repair, roll forward with a new numbered, checksummed migration after staging verification rather than running destructive `DOWN` scripts against production audit state.
