# Document 6 — National Cybersecurity Data Governance, Sovereignty, Privacy, Protection & Legal Compliance

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-06` |
| **Specification Reference** | `Stranex Core.pdf` pp. 169–185 |
| **Status** | `PARTIALLY VERIFIED` (Technical RLS, legal holds, PII redaction & zero-egress controls exist in code; statutory retention & privacy rulings `TBC`) |
| **Core Mandate** | **Vendor Platform IP and Government/Agency Data MUST remain strictly separated.** Zero sensitive data leaves sovereign borders or hits external AI providers without explicit Government data-governance approval (`AUTH-15`). |

## 1. Ownership & Sovereignty Boundary
- **Government & Agency Data (100% Government-Owned):** Telemetry events, alerts, incidents, detection rules authored for agencies, forensic evidence, chain-of-custody logs, WORM audit chains, case timelines, compliance attestations, user directory bindings, and legal hold records (`VERIFIED` in schema `001`–`024`).
- **GovShield Vendor IP (Vendor-Owned, Subject to Escrow `CLAUSE-09`):** Platform source code, generic schemas, UI libraries, generic connector frameworks, and proprietary non-tenant models (`DOC_81`).
- **Data Residency:** Primary + DR storage strictly confined to Bangladesh sovereign enclaves (`bd-sovereign-primary` / `BD-NDC-PRIMARY`, `BD-NDC-DR`, `values-production.yaml`, `values-south-asia.yaml`). Enforced in runtime ABAC via `sovereign_enclave` (`ATEST-13`).

## 2. Classification Tiers & Handling Matrix (`TBC-04` pending final Government directive)

| Classification | Representative GovShield Data | Encryption & Access Control | External AI Egress | Retention & Deletion |
| :--- | :--- | :--- | :--- | :--- |
| **`PUBLIC`** | Corporate website, allowlisted public docs (`Zone Z1`) | TLS 1.3; public read | Allowed only if approved | Versioned archive |
| **`RESTRICTED`** | Operational configs, anonymized metrics, internal SOPs | TLS 1.3 + AES-256 + MFA | **Blocked by default** | `TBC-05` |
| **`CONFIDENTIAL`** | Agency asset CMDB, VAPT findings, user identity records | RLS + ABAC + MFA | **Strictly prohibited** | `TBC-05` |
| **`SECRET`** | Active SEV-1 crisis dossiers, warrant grants, forensic PCAPs | RLS + `SECRET` clearance + HSM + WORM | **Strictly prohibited** | Legal hold freeze (`024`) |
| **`TOP_SECRET`** | National command directives, root key ceremony artifacts | Air-gapped / hardware MFA + quorum | **Strictly prohibited** | Statutory permanent (`TBC-05`) |

## 3. Technical Isolation, Legal Hold & Privacy Controls
- **Agency Isolation (`VERIFIED` SQL):** PostgreSQL `FORCE ROW LEVEL SECURITY` + `NOBYPASSRLS` + `WITH CHECK` predicates across tenant tables (`database/migrations/001`–`024`).
- **Cross-Agency Data Sharing (`VERIFIED` `CCR-03`):** Disabled by default; permitted ONLY via time-bound, 4-eyes warrant/crisis-order grant (`023_cross_agency_grants.sql`) with immutable `GLOBAL_CROSS_TENANT_FANOUT` audit logging.
- **Forensic Legal Hold & Secure Deletion (`VERIFIED` `CCR-04`):** `024_forensic_legal_holds.sql` freezes retention purges (`409 LEGAL_HOLD_ACTIVE`) until independent dual-control lift (`A-10` + `G-06`/`I-05`). WORM audit/evidence delete is prohibited even for `platform_superadmin` (`ATEST-12`).
- **Personal Information & AI Redaction (`VERIFIED` code):** `services/api/app/ai/` and `src/lib/firebase.ts` redact emails, Bearer tokens, and hostile prompt strings; external AI egress defaults to `OFF`.

## 4. Open Data Governance Decisions
- `TBC-03`: Warrant/executive-order statutory authority for cross-agency reads.
- `TBC-04`: Official Bangladesh classification & security vetting tiers.
- `TBC-05`: Statutory retention periods per record class and archival destruction certificates.
- `TBC-06`: Permanent vs. exception-based sovereign AI egress rule.

---

<!-- SOURCE-ADDENDUM-START: DOC_06 -->
## Source Specification Reconciliation Addendum — Document 6 (`DOC-06`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT SIX` (lines `4,910`–`5,374`, `465` source lines). Internal specification title: *National Cybersecurity Data Governance, Sovereignty, Privacy, Protection & Legal Compliance Framework*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D06-ADD.1 Complete Sub-Deliverable Register (9 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `6A` | National Data Governance Framework | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6B` | Data Classification and Inventory | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6C` | Sovereign Data Architecture | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6D` | Privacy and Legal Compliance Assessment | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6E` | Data Retention and Secure Deletion Policy | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6F` | Evidence Governance and Chain of Custody | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6G` | AI and Third-Party Data Governance | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6H` | Government–Vendor Data Responsibility Schedule | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |
| `6I` | National Data Governance Master Register | `G-04 / I-05 / RL-N06` | `PROPOSED` | Mapped to `DOC-06` baseline |

### D06-ADD.2 Mandatory Governance Registers, Inventories & Matrices (6 Captured)

- PIA/DPIA methodology
- Privacy control matrix
- Retention schedule
- Custody records
- Document 6H — Government–Vendor Data Responsibility Schedule
- Contract-ready responsibility matrix

### D06-ADD.3 SOP, Playbook & Procedure Coverage Checklist (2 Captured)

- [ ] Verification evidence
- [ ] Mark unknown or unapproved retention values as TBC.

### D06-ADD.4 Operational Templates, Forms & Checklists (3 Captured)

- Privacy notices where applicable
- Privacy impact assessment
- Develop a Privacy Impact Assessment (PIA) methodology.

> **Non-Claim Safeguard (`DOC-06`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_06 -->
