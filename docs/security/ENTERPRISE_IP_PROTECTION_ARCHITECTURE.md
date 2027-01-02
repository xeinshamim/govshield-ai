# GovShield AI — Enterprise IP Protection & Source Boundary Architecture

> **Standard ID:** `GS-SEC-IP-04`  
> **Scope:** Intellectual property protection, build hygiene, runtime obfuscation boundaries, and LGPL/open-source license isolation across commercial and sovereign deployments.

---

## 1. Core Architectural Controls

Enterprise and sovereign deployments require delivering auditable security guarantees to government customers while protecting proprietary detection heuristics, orchestration workflows, and fine-tuned AI assets from unauthorized redistribution or accidental exposure.

| Protection Domain | Implemented Engineering Control | Verification Gate |
| :--- | :--- | :--- |
| **Container Build Hygiene** | Multi-stage builds strip tests (`src/server/__tests__`), internal walkthroughs, `.git` history, and frontend source maps from production runtime images | `Dockerfile` stage-2 inspection + `verify-production-release.sh` |
| **Static Asset Boundary** | Vite strips internal developer assets (`/assets/aistudio`) from `dist/` and Express blocks `/assets/aistudio/*` with `HTTP 404` | `websiteAuditRemediation.test.ts` |
| **LGPL-3.0 Process Isolation** | `pySigma` and third-party SIEM transpilation libraries run strictly inside an isolated subprocess (`/opt/pysigma-venv`, `services/pysigma_worker/`) communicating over stdin/stdout JSON | Clean license boundary; fails closed when absent |
| **Cryptographic Licensing** | Offline Ed25519 hardware-bound licenses gate commercial modules and tenant capacities without cloud phone-home | `docs/security/CRYPTOGRAPHIC_LICENSE_OPERATIONS.md` |
| **Model Weight Protection** | Proprietary LoRA/fine-tuned checkpoints protected by Ed25519 manifests and Vault Transit AES-256-GCM envelope encryption decrypted only into volatile `tmpfs` | `docs/security/MODEL_ARTIFACT_PROTECTION.md` |
| **Public API Minimization** | Public `/api/health` exposes only `{"status":"ok"}`; internal telemetry, docs file paths, and diagnostics require authenticated `PLATFORM_SUPER_ADMIN` | `corporateDocsLiveData.test.ts` + `auditRemediation.test.ts` |

---

## 2. Public vs. Restricted Documentation Boundary

To protect sensitive internal operational procedures, database internals, and incident response configurations from unauthenticated reconnaissance:

- **`src/server/docsService.ts`** enforces a strict static allowlist (`MASTER_DOCS_CATALOG`) with canonical workspace path-traversal checks.
- **Public Documents (`restricted: false`):** Architecture overviews, installation guides, API specifications, ADRs, testing guides, and responsible disclosure policies are readable publicly.
- **Restricted Operational Documents (`restricted: true`):** Internal IAM policies, PostgreSQL RLS schemas, migration runbooks, AI kill-switch SOPs, IP protection architecture, and audit reports omit internal `filePath` metadata in public listings and return `null`/`HTTP 403` unless the caller presents a server-verified operator session.

---

## 3. Third-Party License Compliance & SBOM Governance

1. Every release builds a machine-readable **CycloneDX SBOM** (`Syft`) enumerating all Node.js, Python, and Go dependencies with SPDX license identifiers.
2. Copyleft dependencies requiring source disclosure if statically linked (GPL/AGPL) are prohibited in core proprietary binaries; LGPL tooling (`pySigma`) is strictly isolated across an OS subprocess boundary.
3. Customer procurement and government legal reviewers receive the full SBOM and third-party notices bundle with every commercial or pilot release package.
