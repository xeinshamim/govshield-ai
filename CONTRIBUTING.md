# Contributing to GovShield AI — Human Engineering & Governance Standards

GovShield AI is a sovereign, multi-tenant national cybersecurity platform. All changes merged to protected branches (`main`, `release/*`) must comply with human-accountable engineering governance, cryptographic commit attribution, strict security boundaries, and verifiable testing.

---

## 1. Repository Ownership & Branch Protection Rules

1. **Signed Commits Required (`git commit -S`):** Every human contributor must configure GPG or SSH commit signing. Unsigned commits must be blocked on `main` and `release/*`.
2. **Mandatory Pull Requests & `CODEOWNERS` Approval:** Direct pushes to `main` are prohibited. Every PR requires approval from the designated domain team in `.github/CODEOWNERS`.
3. **Two-Person Security Sign-Off:** Changes touching authentication, RBAC/ABAC, PostgreSQL migrations/RLS, WORM forensic storage, AI safety/kill-switch, Go ingest, Linux eBPF / Windows agents, Kubernetes/Helm/Terraform, or CI/CD workflows require explicit sign-off from **both** the domain owner and `@govshield-ai/appsec-reviewers`.
4. **Transparent Provenance Disclosure:** Every PR must complete the provenance disclosure section in `.github/PULL_REQUEST_TEMPLATE.md`. Contributors using AI coding assistants must explicitly disclose AI assistance, add `Co-Authored-By:` trailers when appropriate, and verify every modified line personally before opening a PR. Never misrepresent AI-generated code as purely human-authored.

---

## 2. Canonical Architecture & Track Boundaries

GovShield AI currently houses two strictly defined tracks (see `docs/adr/ADR-008-canonical-sovereign-production-control-plane.md` and `docs/adr/ADR-014-canonical-onprem-production-stack.md`):

- **Track A (Canonical Sovereign Production Stack):**
  - `services/api/` (Python FastAPI control plane)
  - `services/ingest/` (Go mTLS/JetStream ingestion gateway)
  - `services/pysigma_worker/` (Isolated Sigma transpilation worker)
  - `agents/linux-endpoint/` & `agents/windows-endpoint/` (Go + C eBPF / Sysmon agents)
  - `apps/console/` (Standalone Next.js 15 Enterprise Security Console BFF)
  - `apps/corporate-web/` (Standalone Next.js 15 Bilingual Corporate Website)
  - `database/` (Immutable PostgreSQL 16 + TimescaleDB migrations `001`–`022` + RLS suite)
  - `infrastructure/` (Helm 11-overlay chart, Terraform, Keycloak, Vault, Air-Gap, DR scripts)
  - `packages/contracts/` (Canonical JSON schemas & OpenAPI contracts)
- **Track B (Integrated Preview & Operational Workbench):**
  - `server.ts`, `src/`, `firestore.rules`, `firebase-blueprint.json`
- **Production Release Isolation:** Production sovereign bundles must be exported via `infrastructure/scripts/export-track-a-release.sh` so preview-only workspace files (`.aistudio/`, `metadata.json`, `firebase-applet-config.json`, Track B preview UI) are never packaged into government production artifacts.

---

## 3. Non-Negotiable Engineering Rules

1. **Inspect Before Editing:** Read the existing implementation and ADRs before proposing changes.
2. **Never Edit Historical Migrations:** `database/migrations/001` through `022` are SHA-256 locked (`CHECKSUMS.sha256` & `CHECKSUMS_ADDITIVE.sha256`). All schema changes must be strictly additive new migrations with verified rollback procedures.
3. **Backend-First Contract Discipline:** Do not integrate frontend UI against unverified endpoints. Define schemas, implement validation + server-side auth/RBAC/RLS, pass API tests, and update `docs/api/openapi.yaml` first.
4. **Zero-Trust Security Invariants:**
   - Default-deny authentication and server-side RBAC/ABAC on every operational route.
   - Never trust client-supplied `tenant_id`.
   - Preserve passive-only OT/SCADA interlocks (`403` on active industrial write attempts without dual-control hardware/safety override).
   - Preserve human-in-the-loop dual-control approval for destructive SOAR/response actions and AI rule promotions.
   - Zero external CDNs or runtime remote fonts (strict air-gap compatibility).
5. **Architecture Decision Records (ADRs):** Any structural change requires a new ADR under `docs/adr/` before implementation.

---

## 4. Mandatory Local Pre-PR Verification Gates

Before requesting human review, run and attach actual outputs from:

```bash
# One-command full verification gate:
npm run verify:all

# Or run individual gates + Python & Track A boundary verification:
npm run lint
npm run lint:security
npm run tokens:check
npm run contracts:check
npm test
PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -t services/api
bash database/verify_migration_checksums.sh
bash infrastructure/scripts/export-track-a-release.sh --check
bash infrastructure/scripts/verify-production-release.sh
npm run build
```

For Track A standalone sub-applications and native toolchains (required in CI / staging runners):

```bash
cd apps/corporate-web && npm ci && npm run typecheck && npm test && npm run build
cd apps/console && npm ci && npm run typecheck && npm test && npm run build
cd services/ingest && go test -race ./...
cd agents/linux-endpoint && go test -race ./...
cd agents/windows-endpoint && go test -race ./...
```

---

## 5. Workspace Hygiene

- Do **not** commit `.aistudio/`, `.govshield-data/`, `bun.lock`, `.env`, `dist/`, `.next/`, or `node_modules/`.
- Use `npm` lockfiles (`package-lock.json`, `lockfileVersion: 3`) consistently across root, `apps/console`, and `apps/corporate-web`.
- Never claim tests passed, security audits completed, or regulatory compliance achieved unless executed in the target environment with archived evidence.
