# Milestone Versioning, CI/CD & Production Rollback Governance

## 1. Milestone Semantic Tags (`GitHub` & `GitLab`)
Every milestone in `CHANGELOG.md` maps directly to an immutable, signed Git semantic version tag (`v<major>.<minor>.<patch>`) so any environment can verify provenance or roll back cleanly:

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

### Creating a Signed Milestone Tag
```bash
git tag -s v1.8.0 -m "Release v1.8.0: Phase 8 + Security & Dual-Control Hardening"
git push origin main --tags
```

## 2. Automated CI on Every Code Change
Every commit, tag, and pull/merge request runs automated verification across both `.github/workflows/ci-platform.yml` and `.gitlab-ci.yml`:
1. `apps/corporate-web`: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`
2. `apps/console`: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`
3. `services/api`: `py_compile`, full `unittest` suite, and multi-tenant ingest/detection/WORM benchmark
4. `services/ingest` & `agents/linux-endpoint`: `go vet ./...`, `go test -race ./...`, `go build`
5. `infrastructure/helm/govshield-platform` & `infrastructure/airgap`: `helm lint`, manifest template checks ensuring zero `0.0.0.0/0` egress in air-gapped/GCC overlays, and shell dry-run verification

## 3. Mandatory Human Approval Before Production Deploy & Rollback
Production operations must never auto-deploy without human review:
- **GitHub Actions (`.github/workflows/cd-release-rollback.yml`)**: Both `deploy-production` and `rollback-production` bind to GitHub Environment `production-approval`. Configure Environment Protection Rules with **Required reviewers** (two-person rule, preventing self-approval by the committer) and restrict `PRODUCTION_KUBECONFIG_B64` exclusively to that environment.
- **GitLab CI (`.gitlab-ci.yml`)**: Both `deploy_production` and `rollback_production` enforce `when: manual`, `allow_failure: false`, and `environment: name: production` backed by GitLab Protected Environments so only authorized platform operators can trigger deploy or rollback.
- **Control Plane API (`/api/v1/approvals/*`)**: Production deployment changes, privileged operations, and incident containment actions require a two-person approval workflow (`POST /api/v1/approvals/requests` -> separate MFA-verified approver via `POST /api/v1/approvals/{approval_id}/decide` -> single-use consumption via `POST /api/v1/approvals/{approval_id}/execute`), logging every transition into the tamper-evident WORM SHA-256 ledger.

## 4. Production Rollback Procedure & Database Safety
1. Confirm the previous healthy Helm revision:
   `helm history govshield -n govshield-system`
2. Trigger either:
   - GitHub Actions `workflow_dispatch` with `operation=rollback` and `rollback_revision=<rev>`, OR
   - GitLab `rollback_production` manual job with `ROLLBACK_REVISION=<rev>`.
3. Verify pod readiness and API health:
   - `kubectl rollout status deployment -n govshield-system --timeout=3m`
   - `GET /api/v1/health` and `GET /api/v1/audit-logs/verify`
4. **Database Schema Invariant**: All TimescaleDB/PostgreSQL schema migrations are strictly forward-only and backward-compatible across adjacent `n` and `n-1` API versions (expand-and-contract pattern; never drop active columns or WORM triggers during an incident rollback).
