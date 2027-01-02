# Document 17 — National Cybersecurity Architecture, Zero Trust & Sovereign Security Reference Architecture

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-17` |
| **Specification Reference** | `Stranex Core.pdf` pp. 422–453 |
| **Status** | `VERIFIED` (Repository architecture & ADRs `001`–`023`) / `PROPOSED` (DC appliance layering) |
| **Cross-References** | `docs/adr/`, `ARCHITECTURE.md`, `DOC_02`, `DOC_25`, `DOC_27` |

## 1. Zero Trust Core Principles Implemented
1. **Verify Explicitly:** Every request authenticated via RS256 OIDC JWT + mandatory MFA + Redis revocation check (`oidc.py`).
2. **Least Privilege & ABAC:** 41 governance roles mapped to 6 canonical Track A roles + `org_type`, `clearance_tier`, `sovereign_enclave`, and portal/module grants (`018_portal_module_assignments.sql`).
3. **Assume Breach & Micro-Segment:** Default-deny K8s NetworkPolicies, PostgreSQL `FORCE RLS` + `NOBYPASSRLS`, separate Zone Z1/Z2/Z3/Z4 planes, zero outbound egress from Zone Z3.
4. **Immutable Accountability:** SHA-256 WORM hash chains, Merkle verification, `legal_hold_active` freeze (`024`), 4-eyes approvals.

## 2. Track A vs. Track B Sovereign Boundary (`ADR-008`, `ADR-014`, `ADR-018`)
- **Track A (Canonical Sovereign Production):** `services/api/`, `services/ingest/`, `services/pysigma_worker/`, `agents/`, `apps/console/`, `apps/corporate-web/`, `database/`, `infrastructure/`. Verified clean via `bash infrastructure/scripts/export-track-a-release.sh --check` (`0 issues`).
- **Track B (Integrated Preview / Workbench):** `server.ts`, `src/`, `firestore.rules`. Strictly excluded from sovereign Track A exports and government production clusters.

## 3. Data Plane vs. Control Plane Separation
- **Telemetry Data Plane:** mTLS Go Ingest (`services/ingest/`, admin port `9091` separated) → NATS JetStream → TimescaleDB/PostgreSQL + MinIO WORM.
- **Interactive Control Plane:** Console BFF (`apps/console/`) → FastAPI (`60` routes) → Redis revocation + PostgreSQL RLS + Vault/HSM + local vLLM/Ollama.
- **Key Architecture Decision Records:** `docs/adr/ADR-001` through `ADR-023` (governing offline Ed25519 licensing, AI kill switch, signed model manifests, RLS hardening, and assigned portal access).

---

<!-- SOURCE-ADDENDUM-START: DOC_17 -->
## Source Specification Reconciliation Addendum — Document 17 (`DOC-17`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT NINETEEN` (lines `12,242`–`13,165`, `924` source lines). Internal specification title: *GOVSHIELD AI — NATIONAL CYBERSECURITY ARCHITECTURE, ZERO TRUST & SOVEREIGN SECURITY REFERENCE ARCHITECTURE MASTER PROMPT*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D17-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `17A` | National Cybersecurity Reference Architecture | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17B` | Existing GovShield AI Architecture Audit | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17C` | Zero Trust Architecture and Access Control Blueprint | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17D` | National Identity and Privileged Access Architecture | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17E` | National Network Security and Segmentation Architecture | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17F` | Application, API and Database Security Architecture | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17G` | Cryptographic and Data Sovereignty Architecture | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17H` | Infrastructure, Container and Supply-Chain Security Architecture | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17I` | AI, Agent and Multi-Agency Security Architecture | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |
| `17J` | Security Architecture Validation and Implementation Roadmap | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-17` baseline |

### D17-ADD.2 Mandatory Governance Registers, Inventories & Matrices (1 Captured)

- Repository Architecture Inventory

### D17-ADD.4 Operational Templates, Forms & Checklists (3 Captured)

- 5. Context assessment.
- 9. Risk reassessment.
- 11. Audit logging.

### D17-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (2 Captured)

- [ ] Evidence requirements.
- [ ] No implementation without explicit approval.

> **Non-Claim Safeguard (`DOC-17`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_17 -->
