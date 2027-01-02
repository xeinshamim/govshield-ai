# GovShield AI — Security Control Matrix (Defense-in-Depth Baseline)

> **Matrix Version:** `v2.4`  
> **Alignment Frameworks:** ISO/IEC 27001:2022 Annex A (Readiness), NIST SP 800-53 Rev. 5, OWASP ASVS Level 2/3, CIS Benchmarks  
> **Honesty Policy:** Every control below explicitly states whether it is **Implemented & Unit-Tested**, **Configuration-Enforced**, or **Pending Live Cluster/External Verification**.

---

## 1. Comprehensive Security Control Matrix

| Control ID | Domain | Security Control | Implementation Reference | ISO 27001:2022 | NIST 800-53 | Verification Status |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **SC-01** | **Identity & Auth** | Keycloak OIDC PKCE + Firebase RS256 verification; zero email-literal admin elevation | `src/server/authMiddleware.ts`, `identityGovernanceService.ts` | A.5.15, A.8.5 | IA-2, AC-2 | Implemented & Tested (Live Keycloak smoke pending) |
| **SC-02** | **Authorization** | Server-side default-deny RBAC/ABAC + time-bounded Portal Assignments (`portalAccess.ts`) | `src/server/portalAccess.ts` | A.5.15, A.5.18 | AC-3, AC-6 | Implemented & Tested |
| **SC-03** | **Privileged Access** | Step-up MFA (`mfaVerified`) + Four-Eyes Separation of Duties (`approverUid != proposerUid`) | `soarApprovalsRoutes.ts`, `governanceRoutes.ts` | A.8.2, A.5.3 | AC-5, IA-2(1) | Implemented & Tested |
| **SC-04** | **Session Security** | Global session revocation backed by Redis revocation ledger | `revocationLedger.ts`, `authMiddleware.ts` | A.8.5 | AC-12, SC-23 | Implemented & Tested |
| **SC-05** | **Multi-Tenancy** | Server-bound `tenantId` + PostgreSQL Row-Level Security (`NOBYPASSRLS` + `set_config`) | `database/migrations/001–022`, `postgresPool.ts` | A.8.3, A.8.22 | AC-4, SC-4 | Implemented & Locked (Live psql RLS drill pending) |
| **SC-06** | **API Protection** | Distributed Redis Lua rate limiting (fail-closed `HTTP 503` on sensitive routes) + Zod/Pydantic validation | `distributedRateLimiter.ts`, `server.ts` | A.8.20, A.8.26 | SC-5, SI-10 | Implemented & Tested |
| **SC-07** | **Web Hardening** | Strict per-request nonce CSP (zero `unsafe-inline` scripts), CORP/COOP, `X-Powered-By` disabled, zero `dangerouslySetInnerHTML` | `server.ts`, `apps/corporate-web/src/middleware.ts`, `lint:security` | A.8.26, A.8.28 | SC-8, SI-10 | Implemented & Automated (`lint:security` 0 violations) |
| **SC-08** | **Forensic Integrity** | SHA-256 Merkle/hash-chained WORM audit ledger + MinIO S3 Object Lock (`COMPLIANCE` mode) | `wormAuditService.ts`, `s3ObjectLockClient.ts` | A.8.15, A.5.28 | AU-9, AU-10 | Implemented & Tested (Live MinIO drill pending) |
| **SC-09** | **AI Sovereignty** | Local vLLM/Ollama default, 5-level fail-closed AI Kill Switch, NFKC + EN/BN prompt-injection & PII guardrails, SSRF metadata block | `sovereignAiGateway.ts`, `aiKillSwitchRoutes.ts` | A.8.24, A.8.12 | SI-10, SC-7 | Implemented & Tested (Live GPU inference pending) |
| **SC-10** | **OT/SCADA Safety** | Passive-only SPAN/data-diode monitoring; active control writes hard-blocked with `HTTP 403` | `ciiSecurityRoutes.ts` | A.8.20, A.8.22 | SC-7, CM-7 | Implemented & Tested |
| **SC-11** | **PQC Readiness** | Live TLS cipher/certificate inventory & HNDL risk scoring against NIST FIPS 203/204/205 | `pqcCryptoService.ts` | A.8.24 | SC-12, SC-13 | Inventory Implemented (Hybrid transport on roadmap) |
| **SC-12** | **Supply Chain** | Pinned SHA-256 Docker digests, non-root `10001:10001`, Syft SBOM, Trivy, Cosign signing workflows | `Dockerfile`, `.github/workflows/` | A.8.25, A.8.30 | SR-3, SA-11 | Configured & Audited |
| **SC-13** | **Resilience & DR** | Server disk-readback SHA-256 verification + isolated restore drills (`CHECKSUM_VERIFIED` → `RESTORE_TESTED`) | `operationsVault.ts`, `infrastructure/scripts/` | A.8.13, A.8.14 | CP-9, CP-10 | Implemented & Tested (Live timed DR drill pending) |
| **SC-14** | **Vulnerability Mgmt** | RFC 9116 `/.well-known/security.txt`, Responsible Disclosure Policy, Assurance Vault VAPT tracking | `server.ts`, `assuranceRoutes.ts` | A.8.8 | RA-5, SI-2 | Implemented (External 3rd-party VAPT pending) |

---

## 2. Independent Assurance Gate Policy

GovShield AI **never** claims formal ISO/IEC 27001 certification, SOC 2 Type II attestation, or production clearance until:
1. Accredited Stage 1 & Stage 2 external ISMS audits complete.
2. Independent third-party black-box & grey-box VAPT completes with zero unresolved Critical/High findings.
3. Timed live staging DR restore, multi-tenant PostgreSQL RLS, and MinIO WORM Object Lock drills are signed off in `PROJECT_STATUS.md`.
