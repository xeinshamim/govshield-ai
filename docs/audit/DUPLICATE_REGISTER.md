# GovShield AI — Exact (SHA-256) & Semantic Duplicate Register

**Audit Date:** 2026-12-28  
**Classification Taxonomy:**  
- **Class A** — Safe duplicate (tool/framework generated)  
- **Class B** — Intentional application-specific copy (required for standalone Docker build isolation)  
- **Class C** — Shared candidate (future workspace package candidate; preserved for standalone build stability)  
- **Class D** — Conflicting duplicate (reconciled)  
- **Class E** — Obsolete / orphaned artifact (**removed in Stage 1**)

---

## 1. Exact SHA-256 Duplicate Findings & Resolution

| ID | Files | Class | Status & Disposition |
|---|---|:---:|---|
| DUP-E01..E08 | `.aistudio/artifacts/brain/*` ↔ `public/assets/aistudio/*` (10 files total in `public/assets/aistudio/`) | **E** | **REMOVED** `public/assets/aistudio/` completely; retained defensive HTTP 404 block in `server.ts`, service worker exclusion, and Vite strip; added `.gitignore`/`.dockerignore` rules and release-gate rejection. |
| DUP-E09 | `test-results/.playwright-artifacts-0/traces/*.network` (6× 0-byte files + trace artifacts) | **E** | **REMOVED** `test-results/`; enforced in `.gitignore` and `.dockerignore`. |
| DUP-E10 | `apps/console/tsconfig.tsbuildinfo`, `apps/corporate-web/tsconfig.tsbuildinfo`, `infrastructure/benchmarks/__pycache__/*` | **E** | **REMOVED** stale build/bytecode caches; added `*.tsbuildinfo`, `__pycache__/`, `*.pyc` to `.gitignore` and `.dockerignore`. |
| DUP-E11 | Root `bun.lock` vs canonical `package-lock.json` | **E** | **REMOVED** `bun.lock`; npm `package-lock.json` (`lockfileVersion: 3`) is enforced across all 3 Node workspaces, Dockerfiles, and CI. |
| DUP-A01 | `apps/console/next-env.d.ts` ↔ `apps/corporate-web/next-env.d.ts` (262 B) | **A** | **KEPT** — Standard Next.js generated ambient TypeScript declaration required per Next.js app. |
| DUP-B01 | `src/assets/images/airgap-vault-topology.webp` ↔ `apps/corporate-web/public/images/airgap-vault-topology.webp` (193,530 B) | **B** | **KEPT + GUARDED** — Required for standalone `apps/corporate-web` Docker context; SHA-256 parity enforced by `verify-production-release.sh` and `deploymentIntegrityRemediation.test.ts`. |
| DUP-B02 | `public/assets/og-govshield-hero.jpg` ↔ `apps/corporate-web/public/images/og-govshield-hero.jpg` (97,364 B) | **B** | **KEPT + GUARDED** — Required for standalone `apps/corporate-web` Docker context; SHA-256 parity enforced automatically. |
| DUP-B03 | `public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf` ↔ `apps/corporate-web/public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf` (17,890 B) | **B** | **KEPT + GUARDED** — Generated via `npm run build:whitepaper`; SHA-256 parity enforced automatically. |

---

## 2. Semantic Duplicate Findings & Resolution

| Component / Artifact | Locations | Class | Resolution |
|---|---|:---:|---|
| `GovShieldMark.tsx`, `useFocusTrap.ts`, `theme-init.js` | `src/`, `apps/console/`, `apps/corporate-web/` | **C** | Retained per-app to preserve standalone Docker build contexts without cross-workspace npm symlink fragility; candidate for future private `@govshield/ui` tarball publish. |
| `contactSchema.ts`, `siteContent.ts`, `ArchitectureExplorer.tsx`, `ContactForm.tsx`, `LivePlatformStatusStrip.tsx` | `src/` vs `apps/corporate-web/` | **C / B** | Track B preview vs Track A public edge. Kept isolated to prevent public-edge coupling to Track B runtime. |
| `middleware.ts`, `robots.ts`, `i18n.ts` | `apps/console/` vs `apps/corporate-web/` | **B** | Intentionally distinct trust-zone security postures (`console`: `noindex` + auth session guard; `corporate-web`: SEO + public headers). |
| `fim.go`, `fim_test.go`, `mtls.go` | `agents/linux-endpoint/` vs `agents/windows-endpoint/` | **B** | Intentionally OS-specific Go endpoint implementations. |
| `BACKEND_AUDIT.md`, `DATABASE_AUDIT.md`, `FRONTEND_AUDIT.md`, `INFRASTRUCTURE_AUDIT.md`, `SECURITY_AUDIT.md` | `docs/audit/` **AND** `docs/audit/production-readiness/` | **D** | **RECONCILED** — Historical snapshots remain preserved for audit trail; the authoritative current baseline is established in the 9 canonical `docs/audit/` reports dated `2026-12-28` (`REPOSITORY_INVENTORY.md`, `ARCHITECTURE_MAP.md`, `DUPLICATE_REGISTER.md`, `SECURITY_FINDINGS.md`, `DEPLOYMENT_INTEGRITY_REPORT.md`, `TEST_EXECUTION_REPORT.md`, `PRODUCTION_READINESS_REPORT.md`, `REMEDIATION_REGISTER.md`, `FINAL_GO_NO_GO.md`). |
| `infrastructure/k8s/production-stack.yaml` vs `infrastructure/helm/govshield-platform/` | `infrastructure/k8s/` vs `infrastructure/helm/` | **E** | Explicitly deprecated per `ADR-008` header warning; excluded from all CI/CD deployment workflows. |
