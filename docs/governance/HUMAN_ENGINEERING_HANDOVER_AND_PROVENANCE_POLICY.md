# GovShield AI — Human Engineering Handover & Code Provenance Policy

**Document Status:** Operational Governance Standard (`v1.0`)  
**Owner:** Principal Engineering & Security Assurance Board  
**Applies To:** All GovShield AI repositories, Track A sovereign releases, and external procurement / audit packs.

---

## 1. Purpose & Honest Provenance Baseline

GovShield AI's initial multi-module platform baseline (`v2.0.0-baseline`) was iteratively architected and scaffolded inside Google AI Studio under continuous human architectural direction, security auditing, and requirements specification. Because the workspace export did not preserve historical `.git` commit logs, per-line authorship across the baseline snapshot is formally recorded as **unknown / AI-Studio-assisted baseline** rather than claimed as purely human-authored.

This document establishes the formal, auditable process by which a dedicated **human engineering organization** assumes full technical ownership, verifies every security boundary, executes live infrastructure drills outside the build sandbox, and governs all future releases with cryptographic traceability.

**Non-Negotiable Principle:** GovShield AI **never** conceals, fabricates, or manipulates code provenance, Git authorship, test execution logs, penetration test reports, or compliance certifications. Sovereign trust is earned through transparent baseline disclosure, line-by-line human review sign-off, reproducible builds, and accredited independent verification.

---

## 2. Day-0 Human Git Initialization & Cryptographic Baseline Procedure

Execute the following once on the sovereign engineering workstation / internal Git server (GitLab Self-Managed or GitHub Enterprise) **before** onboarding developers:

```bash
# 1. Produce a clean workspace free of preview/ephemeral artifacts
rm -rf .aistudio .govshield-data bun.lock dist .mypy_cache .ruff_cache

# 2. Initialize signed production Git repository
git init -b main
git config commit.gpgsign true
git config tag.gpgsign true

# 3. Record the honest, transparent initial baseline commit & signed tag
git add .
git commit -S -m "chore(baseline): import GovShield AI v2.0.0-baseline for human engineering handover

Provenance Disclosure:
- Initial platform baseline developed iteratively in Google AI Studio under human
  architectural direction (see docs/governance/HUMAN_ENGINEERING_HANDOVER_AND_PROVENANCE_POLICY.md).
- All subsequent commits on main and release/* require GPG/SSH-signed human
  authorship, CODEOWNERS review, and CI/CD verification gates."

git tag -s v2.0.0-baseline -m "Signed initial handover baseline prior to human engineering audit"
```

### Mandatory Git Server Protections
- Protect `main` and `release/*`: disallow force-pushes, disallow deletions, require signed commits, require linear or audited merge-commit history.
- Require **at least 2 approving human reviews** (including `.github/CODEOWNERS` domain owner + `@govshield-ai/appsec-reviewers` on security-critical paths).
- Require all CI jobs in `.github/workflows/ci-platform.yml` and `.github/workflows/devsecops-pipeline.yml` to pass before merge.

---

## 3. Minimum Human Engineering Team Ownership Matrix

| Role | Git Team Handle | Primary Owned Modules | Mandatory Sign-Off Scope |
|---|---|---|---|
| **Principal Architect & Backend Lead** | `@govshield-ai/principal-architects`, `@govshield-ai/backend-core` | `services/api/`, `packages/contracts/`, `docs/adr/`, `src/server/` | API contracts, ADRs, Track A boundary |
| **Database Architect** | `@govshield-ai/database-architects` | `database/migrations/`, `database/tests/`, `firestore.rules` | Schema migrations, PostgreSQL RLS, TimescaleDB retention |
| **Systems & Endpoint Engineer** | `@govshield-ai/systems-endpoint-eng` | `services/ingest/`, `agents/linux-endpoint/`, `agents/windows-endpoint/` | Go mTLS ingest, C eBPF sensor, Windows Sysmon agent |
| **Senior Frontend Engineer** | `@govshield-ai/frontend-platform` | `apps/console/`, `apps/corporate-web/`, `design-tokens/`, `src/components/` | Next.js BFF, bilingual UI, design-system parity, WCAG 2.2 AA |
| **AppSec & AI Safety Lead** | `@govshield-ai/appsec-reviewers`, `@govshield-ai/ai-safety-engineering` | `services/api/app/core/`, `services/api/app/ai/`, `security/`, `scripts/lint-ts-security.mjs` | OIDC/PKCE, RBAC/ABAC, WORM custody, AI guardrails & kill-switch |
| **DevSecOps & SRE Lead** | `@govshield-ai/devsecops-sre` | `infrastructure/`, `.github/`, `.gitlab-ci.yml`, `Dockerfile*` | Helm 11 overlays, Terraform, Vault, Air-Gap bundles, DR |
| **QA & Compliance Lead** | `@govshield-ai/qa-automation`, `@govshield-ai/compliance-governance` | `tests/e2e/`, `docs/compliance/`, `docs/governance/` | E2E/load suites, ISO/IEC 27001 evidence, VAPT coordination |

---

## 4. 90-Day Human Engineering Takeover Plan

### Phase A (Days 1–15) — Repository Takeover & Track A Sovereign Isolation
- Initialize signed Git repository and enforce branch protection + `CODEOWNERS`.
- Run `bash infrastructure/scripts/export-track-a-release.sh --check` in CI to verify clean Track A release boundary isolation (zero AI Studio preview metadata or Track B preview files inside Track A production bundles).
- Provision isolated staging Kubernetes cluster (3-node HA), PostgreSQL 16 + TimescaleDB 2.17, NATS JetStream, Redis, Keycloak, Vault, and MinIO S3 Object Lock.

### Phase B (Days 16–45) — Line-by-Line Human Security Code Review & Sign-Off
Every security-critical file in the baseline must receive a recorded human line-by-line review PR or signed audit entry:

| Audit Domain | Priority Files for Human Line-by-Line Sign-Off | Assigned Team | Sign-Off Status |
|---|---|---|---|
| **OIDC / PKCE / Session Revocation** | `services/api/app/core/oidc.py`, `apps/console/src/lib/oidcCrypto.ts`, `oidcSession.ts`, `consoleRevocationStore.ts`, `src/server/authMiddleware.ts` | `@govshield-ai/appsec-reviewers` | `PENDING_HUMAN_REVIEW` |
| **Multi-Tenant RLS & Migrations** | `database/migrations/001`–`022`, `database/tests/verify_postgres_rls_isolation.sql`, `services/api/app/repositories/storage.py` | `@govshield-ai/database-architects` | `PENDING_HUMAN_REVIEW` |
| **Go Ingest & Kernel/Windows Agents** | `services/ingest/cmd/main.go`, `agents/linux-endpoint/bpf/govshield_sensor.bpf.c`, `agents/windows-endpoint/cmd/agent/main.go` | `@govshield-ai/systems-endpoint-eng` | `PENDING_HUMAN_REVIEW` |
| **AI Safety, PII Redaction & Kill-Switch** | `services/api/app/ai/{guardrails,kill_switch,providers,service}.py`, `src/server/{sovereignAiGateway,aiKillSwitchService}.ts` | `@govshield-ai/ai-safety-engineering` | `PENDING_HUMAN_REVIEW` |
| **WORM Forensics & Dual-Control Approvals** | `services/api/app/approvals/workflow.py`, `services/api/app/core/merkle.py`, `src/server/storage/wormObjectStore.ts` | `@govshield-ai/appsec-reviewers` | `PENDING_HUMAN_REVIEW` |
| **Air-Gap Helm, Vault, mTLS & DR Scripts** | `infrastructure/helm/govshield-platform/`, `infrastructure/dr/*.sh`, `infrastructure/airgap/*.sh`, `infrastructure/keycloak/govshield-realm.json` | `@govshield-ai/devsecops-sre` | `PENDING_HUMAN_REVIEW` |

### Phase C (Days 46–70) — Live Infrastructure Verification Drills (Cannot Be Simulated in Sandbox)
Human engineers must execute and archive signed evidence artifacts for every external gate below before declaring production readiness:

| Gate ID | Verification Drill | Target Environment | Verification Command / Tool | Status |
|---|---|---|---|---|
| **LIVE-01** | PostgreSQL 16 + TimescaleDB 22 migrations + `NOBYPASSRLS` tenant isolation | Staging PG 16 / TSDB 2.17 | `bash database/migrate.sh && bash database/tests/run_postgres_rls_tests.sh` | `PENDING_HUMAN_EXECUTION` |
| **LIVE-02** | Keycloak OIDC PKCE + MFA + Back-Channel Logout revocation drill | Staging Keycloak + Console | `apps/console` live login + logout + revoked-token rejection test | `PENDING_HUMAN_EXECUTION` |
| **LIVE-03** | MinIO S3 Object Lock (`COMPLIANCE`) WORM immutability & timed DR restore | Staging MinIO + PG + Vault | `infrastructure/dr/backup-sovereign-state.sh` + `restore-sovereign-state.sh` | `PENDING_HUMAN_EXECUTION` |
| **LIVE-04** | Linux 5.8+ BTF eBPF compile/attach + Go `-race` + Windows Sysmon collector | Bare-metal Linux & Windows hosts | `clang -target bpf`, `go test -race ./...`, Windows installer smoke | `PENDING_HUMAN_EXECUTION` |
| **LIVE-05** | On-prem GPU `vLLM` / `Ollama` bilingual inference + 5k–10k EPS k6 soak | Staging GPU node + 3-node K8s | `services/api/eval/run_eval.py` + `k6 run infrastructure/benchmarks/k6-sovereign-slo.js` | `PENDING_HUMAN_EXECUTION` |
| **LIVE-06** | Headless Chromium Playwright E2E + `@axe-core/playwright` WCAG 2.2 AA | CI / Staging Chromium runner | `npx playwright test` | `PENDING_HUMAN_EXECUTION` |
| **LIVE-07** | Air-gap Helm bundle offline install & zero-egress network policy drill | Air-gapped K8s cluster | `infrastructure/airgap/build-airgap-bundle.sh` + `verify-airgap-bundle.sh` | `PENDING_HUMAN_EXECUTION` |

### Phase D (Days 71–90) — Independent Third-Party Assurance & Sovereign Sign-Off
1. **Accredited External VAPT:** Full gray-box & authenticated black-box penetration test across `apps/corporate-web`, `apps/console`, `services/api`, `services/ingest`, Keycloak realm, and Kubernetes network policies. All Critical/High findings remediated and re-tested by human engineers.
2. **Supply-Chain Attestation:** Run full CI pipeline with Syft CycloneDX SBOM generation, Cosign cryptographic image signing, Trivy zero-Critical/High scan, and Python `--require-hashes` pinning.
3. **ISO/IEC 27001:2022 & Sovereign Readiness Board:** External accredited auditor verifies Annex A controls against `services/api/app/commercial/iso27001.py` and live operational evidence.

---

## 5. Ongoing Governance Metrics for Human Engineering Maturity
Once live on the internal Git server, track quarterly:
- `100%` of commits on `main` cryptographically signed by verified human engineer keys.
- `100%` of security-boundary PRs approved by at least 2 human reviewers (`CODEOWNERS` + AppSec).
- `0` unverified claims of compliance, certification, or live test completion in documentation or release notes.
- All monolithic modules progressively decomposed into `<800`-line single-responsibility packages owned by named teams.
