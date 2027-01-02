# Document 25 — National Cybersecurity Identity & Access Management, PAM & Zero Trust Federation

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-25` |
| **Specification Reference** | `Stranex Core.pdf` pp. 636–659 |
| **Status** | `VERIFIED` (Code & Keycloak realm `CCR-01`/`CCR-02` + `ATEST-01`–`14`) / `UNVERIFIED` (Live IdP & hardware PAM vault) |

## 1. Unified Identity & Authorization Architecture
- **41 National Governance Roles (`RL-N01`–`RL-I03`):** Registered in `infrastructure/keycloak/govshield-realm.json`, `services/api/app/core/governance_rbac.py`, `src/server/rbacTaxonomyAdapter.ts`, and `apps/console/src/lib/contracts.ts`, mapped cleanly to the 6 canonical Track A roles (`platform_superadmin`, `tenant_admin`, `soc_lead`, `soc_analyst`, `auditor_readonly`, `agent_ingestor`).
- **4 ABAC Contextual Claims (`CCR-02`):** `governance_role`, `org_type`, `clearance_tier`, `sovereign_enclave`.
- **Fail-Closed Vendor & Assessor Boundaries:** `org_type=vendor` blocked from standing `platform_superadmin` & sovereign governance mutations (`ATEST-02`, `ATEST-03`); `org_type=independent` strictly read-only (`ATEST-04`).
- **MFA & Session Hardening:** Mandatory `totp`/`hwk`/`aal2` for privileged roles (`ATEST-05`), PKCE `S256`, refresh token rotation (`revokeRefreshToken=true, maxReuse=0`), backchannel logout, Redis distributed revocation, idle session monitor, cross-tab sign-out sync.
- **Just-in-Time (JIT) & Break-Glass:** Time-bound `TEMPORARY`/`EMERGENCY` portal assignments (`018`), self-approval prohibited (4-eyes), mandatory `incident_ticket_ref` validated via `itsm.py` (`CCR-05`).
- **Cross-Agency Access:** Strictly warrant-backed (`023_cross_agency_grants.sql`, `CCR-03`).
- **Quarterly Access Recertification:** All privileged, agency admin, vendor JIT, and assessor grants reviewed & revoked if stale (`G-05`, `A-02`).

---

<!-- SOURCE-ADDENDUM-START: DOC_25 -->
## Source Specification Reconciliation Addendum — Document 25 (`DOC-25`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT TWENTY-SEVEN` (lines `18,506`–`19,193`, `688` source lines). Internal specification title: *DOCUMENT 25 — NATIONAL CYBERSECURITY IDENTITY, ACCESS MANAGEMENT, PRIVILEGED ACCESS MANAGEMENT, ZERO TRUST ACCESS & FEDERATION GOVERNANCE FRAMEWORK*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D25-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `25A` | National Identity Governance Charter | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-25` baseline |
| `25B` | National IAM Architecture | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-25` baseline |
| `25C` | RBAC Role-Permission and Portal Access Matrix | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-25` baseline |
| `25D` | ABAC and Multi-Agency Authorization Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-25` baseline |
| `25E` | Privileged Access Management Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-25` baseline |
| `25F` | Zero Trust Access Architecture | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-25` baseline |
| `25G` | Federation and Government–Agency SSO Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-25` baseline |
| `25H` | Service Account and Machine Identity Security Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-25` baseline |
| `25I` | Identity Monitoring, Audit and KPI/KRI Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-25` baseline |
| `25J` | Implementation Roadmap, Testing and Government Acceptance Pack | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-25` baseline |

### D25-ADD.2 Mandatory Governance Registers, Inventories & Matrices (2 Captured)

- RBAC Role-Permission and Portal Access Matrix
- RACI and Role-Permission Matrix

### D25-ADD.4 Operational Templates, Forms & Checklists (4 Captured)

- Audit logging.
- 7. Session recording, where appropriate and lawful.
- Conduct independent assessment.
- Obtain formal operational approval.

> **Non-Claim Safeguard (`DOC-25`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_25 -->
