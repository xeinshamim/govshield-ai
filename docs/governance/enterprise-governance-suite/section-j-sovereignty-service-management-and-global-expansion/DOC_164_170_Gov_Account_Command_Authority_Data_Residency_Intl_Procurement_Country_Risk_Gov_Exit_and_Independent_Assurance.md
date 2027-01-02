# GovShield AI Enterprise Governance Suite — Section J — Sovereignty, Service Management & Global Expansion
## Documents 164–170 (`GOVSHIELD-DOC-164` through `GOVSHIELD-DOC-170`)

| Document Control | Value |
| :--- | :--- |
| **Suite Section** | Section J — Sovereignty, Service Management & Global Expansion (`DOC-164`–`DOC-170`) |
| **Format Alignment** | Aligned verbatim to `GOVSHIELD-DOC-01`–`DOC-88` (Executive Summary, Capability Matrix, Mermaid Diagram, `SOURCE-ADDENDUM` `D-ADD.1`–`D-ADD.5`) |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; zero code edits) |
| **Evidence Baseline** | `UNVERIFIED — non-git workspace snapshot (inspection date 2027-01-01)` |
| **Cross-References** | `GOVSHIELD-GOV-00..01C`, `00_MASTER_88_DOCUMENT_INDEX`, `02_MASTER_D001_D275_INDEX`, `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER` |

### Section Governance & Traceability Architecture

```mermaid
flowchart LR
    %% Section J (164-170)
    UP["Upstream Baseline<br/>DOC-001 / 051 / 066 + Section Refs"]
    D164["DOC-164<br/>Government Customer Relationship and..."]
    D165["DOC-165<br/>National Cybersecurity Command Aut..."]
    D166["DOC-166<br/>Multi-Country Data Residency and Cro..."]
    D167["DOC-167<br/>International Government Procureme..."]
    D168["DOC-168<br/>Country Risk, Geopolitical Risk and ..."]
    D169["DOC-169<br/>Government Exit, Technology Transi..."]
    D170["DOC-170<br/>National Cybersecurity Platform In..."]
    REG["Registers & Evidence Vault<br/>(D-ADD.1..D-ADD.4 | PROPOSE/TBC)"]
    GATE["Human Approval Gate<br/>(GATE-01..10 | AUTH-01..21)"]
    UP --> D164
    D164 --> D165
    D165 --> D166
    D166 --> D167
    D167 --> D168
    D168 --> D169
    D169 --> D170
    D170 --> REG --> GATE
```

---

<!-- DOC-BLOCK-START: DOC_164 -->
## Document 164 — Government Customer Relationship & Contract Performance (`GOVSHIELD-DOC-164`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-164` (`DOC-164`, Deliverables: `D164-A`–`D164-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,263`–`101,341` |
| **Upstream Cross-References** | Documents 47, 11 |
| **Subject Scope** | Government Account Plan, Obligation Tracking, Performance Review |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Customer Relationship & Contract Performance** covering: *Government Account Plan, Obligation Tracking, Performance Review*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-164-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-164-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-164-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_164 -->
## Source Specification Reconciliation Addendum — Document 164 (`DOC-164`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,263`–`101,341`). Internal specification title: *DOCUMENT 164 — Government Customer Relationship & Contract Performance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D164-ADD.1 Complete Sub-Deliverable Register (10 Items: `D164-A`–`D164-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D164-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Customer Relationship & Contract Performance** (Government Account Plan, Obligation Tracking, Performance Review); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 47, 11) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-C`** | Master Register | Authoritative inventory schema for Government Customer Relationship & Contract Performance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `164.1`–`164.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-F`** | Controls & Evidence | Preventive/detective/corrective controls for Government Account Plan, Obligation Tracking, Performance Review; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |
| **`D164-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-164` baseline |

### D164-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-164-01` — **Government Customer Relationship & Contract Performance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-164-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D164-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Customer Relationship & Contract Performance** (Government Account Plan, Obligation Tracking, Performance Review).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `164.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `164.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `164.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `164.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D164-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-164-01` — Subject Charter & Policy Approval Template (`D164-A`).
- `TPL-164-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-164-03` — Control Testing & Audit Evidence Sampling Checklist (`D164-F`).
- `TPL-164-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D164-J`).
- `TPL-164-05` — Data Entry & Review Record Form for *Government Customer Relationship & Contract Performance Master Register*.
- `TPL-164-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-164-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-164-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-164-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-164-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D164-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 47, 11) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D164-C`) and maker-checker dry-run test verified (`D164-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D164-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-164`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_164 -->
<!-- DOC-BLOCK-END: DOC_164 -->

---

<!-- DOC-BLOCK-START: DOC_165 -->
## Document 165 — National Cybersecurity Command Authority & Escalation Governance (`GOVSHIELD-DOC-165`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-165` (`DOC-165`, Deliverables: `D165-A`–`D165-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,342`–`101,420` |
| **Upstream Cross-References** | Documents 1, 14 |
| **Subject Scope** | National Command বনাম Vendor সীমারেখা, Escalation Path |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`SOVEREIGN_CORE`):** Direct operationalization of `GOVSHIELD-GOV-01` National Command Authority (`G-01`–`G-02`, `AUTH-06`). Zero vendor unilateral override.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **National Cybersecurity Command Authority & Escalation Governance** covering: *National Command বনাম Vendor সীমারেখা, Escalation Path*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-165-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-165-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-165-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_165 -->
## Source Specification Reconciliation Addendum — Document 165 (`DOC-165`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,342`–`101,420`). Internal specification title: *DOCUMENT 165 — National Cybersecurity Command Authority & Escalation Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D165-ADD.1 Complete Sub-Deliverable Register (10 Items: `D165-A`–`D165-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D165-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **National Cybersecurity Command Authority & Escalation Governance** (National Command বনাম Vendor সীমারেখা, Escalation Path); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 1, 14) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-C`** | Master Register | Authoritative inventory schema for National Cybersecurity Command Authority & Escalation Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `165.1`–`165.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-F`** | Controls & Evidence | Preventive/detective/corrective controls for National Command বনাম Vendor সীমারেখা, Escalation Path; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |
| **`D165-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-165` baseline |

### D165-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-165-01` — **National Cybersecurity Command Authority & Escalation Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-165-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D165-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **National Cybersecurity Command Authority & Escalation Governance** (National Command বনাম Vendor সীমারেখা, Escalation Path).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `165.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `165.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `165.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `165.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D165-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-165-01` — Subject Charter & Policy Approval Template (`D165-A`).
- `TPL-165-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-165-03` — Control Testing & Audit Evidence Sampling Checklist (`D165-F`).
- `TPL-165-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D165-J`).
- `TPL-165-05` — Data Entry & Review Record Form for *National Cybersecurity Command Authority & Escalation Governance Master Register*.
- `TPL-165-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-165-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-165-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-165-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-165-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D165-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 1, 14) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D165-C`) and maker-checker dry-run test verified (`D165-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D165-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-165`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_165 -->
<!-- DOC-BLOCK-END: DOC_165 -->

---

<!-- DOC-BLOCK-START: DOC_166 -->
## Document 166 — Multi-Country Data Residency & Cross-Border Data Transfer (`GOVSHIELD-DOC-166`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-166` (`DOC-166`, Deliverables: `D166-A`–`D166-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,421`–`101,499` |
| **Upstream Cross-References** | Documents 6 |
| **Subject Scope** | Residency Matrix, Transfer Mechanism, Transfer Impact Assessment |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_CLUSTER`):** Coordinates with `DOC 203` (Cross-Border Data Processing & International Transfer Assessment) and `DOC 184` (Global Customer Data Segregation).

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Multi-Country Data Residency & Cross-Border Data Transfer** covering: *Residency Matrix, Transfer Mechanism, Transfer Impact Assessment*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-166-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-166-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-166-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_166 -->
## Source Specification Reconciliation Addendum — Document 166 (`DOC-166`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,421`–`101,499`). Internal specification title: *DOCUMENT 166 — Multi-Country Data Residency & Cross-Border Data Transfer*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D166-ADD.1 Complete Sub-Deliverable Register (10 Items: `D166-A`–`D166-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D166-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Multi-Country Data Residency & Cross-Border Data Transfer** (Residency Matrix, Transfer Mechanism, Transfer Impact Assessment); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 6) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-C`** | Master Register | Authoritative inventory schema for Multi-Country Data Residency & Cross-Border Data Transfer Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `166.1`–`166.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-F`** | Controls & Evidence | Preventive/detective/corrective controls for Residency Matrix, Transfer Mechanism, Transfer Impact Assessment; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |
| **`D166-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-166` baseline |

### D166-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-166-01` — **Multi-Country Data Residency & Cross-Border Data Transfer Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-166-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D166-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Multi-Country Data Residency & Cross-Border Data Transfer** (Residency Matrix, Transfer Mechanism, Transfer Impact Assessment).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `166.1` operating procedure: Lawful basis, data/model ownership, provenance, purpose limitation and minimization.
- [ ] Chapter `166.2` operating procedure: Security classification, access, retention, transfer, deletion and evidence integrity.
- [ ] Chapter `166.3` operating procedure: Human oversight, explainability, fairness, contestability and safety where ai is in scope.
- [ ] Chapter `166.4` operating procedure: Assurance mapping, independent assessment, exceptions and certification-scope discipline.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D166-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-166-01` — Subject Charter & Policy Approval Template (`D166-A`).
- `TPL-166-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-166-03` — Control Testing & Audit Evidence Sampling Checklist (`D166-F`).
- `TPL-166-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D166-J`).
- `TPL-166-05` — Data Entry & Review Record Form for *Multi-Country Data Residency & Cross-Border Data Transfer Master Register*.
- `TPL-166-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-166-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-166-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-166-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-166-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D166-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 6) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D166-C`) and maker-checker dry-run test verified (`D166-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D166-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-166`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_166 -->
<!-- DOC-BLOCK-END: DOC_166 -->

---

<!-- DOC-BLOCK-START: DOC_167 -->
## Document 167 — International Government Procurement & Tender Compliance (`GOVSHIELD-DOC-167`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-167` (`DOC-167`, Deliverables: `D167-A`–`D167-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,500`–`101,578` |
| **Upstream Cross-References** | Documents 56 |
| **Subject Scope** | Country Tender Rule, Local Partner, Bid Governance |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **International Government Procurement & Tender Compliance** covering: *Country Tender Rule, Local Partner, Bid Governance*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-167-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-167-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-167-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_167 -->
## Source Specification Reconciliation Addendum — Document 167 (`DOC-167`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,500`–`101,578`). Internal specification title: *DOCUMENT 167 — International Government Procurement & Tender Compliance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D167-ADD.1 Complete Sub-Deliverable Register (10 Items: `D167-A`–`D167-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D167-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **International Government Procurement & Tender Compliance** (Country Tender Rule, Local Partner, Bid Governance); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 56) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-C`** | Master Register | Authoritative inventory schema for International Government Procurement & Tender Compliance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `167.1`–`167.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-F`** | Controls & Evidence | Preventive/detective/corrective controls for Country Tender Rule, Local Partner, Bid Governance; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |
| **`D167-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-167` baseline |

### D167-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-167-01` — **International Government Procurement & Tender Compliance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-167-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D167-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **International Government Procurement & Tender Compliance** (Country Tender Rule, Local Partner, Bid Governance).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `167.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `167.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `167.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `167.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D167-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-167-01` — Subject Charter & Policy Approval Template (`D167-A`).
- `TPL-167-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-167-03` — Control Testing & Audit Evidence Sampling Checklist (`D167-F`).
- `TPL-167-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D167-J`).
- `TPL-167-05` — Data Entry & Review Record Form for *International Government Procurement & Tender Compliance Master Register*.
- `TPL-167-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-167-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-167-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-167-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-167-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D167-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 56) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D167-C`) and maker-checker dry-run test verified (`D167-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D167-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-167`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_167 -->
<!-- DOC-BLOCK-END: DOC_167 -->

---

<!-- DOC-BLOCK-START: DOC_168 -->
## Document 168 — Country Risk, Geopolitical Risk & Sanctions Governance (`GOVSHIELD-DOC-168`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-168` (`DOC-168`, Deliverables: `D168-A`–`D168-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,579`–`101,655` |
| **Upstream Cross-References** | Documents 56, 46 |
| **Subject Scope** | Country Risk Score, Export Control, Restricted Party |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Country Risk, Geopolitical Risk & Sanctions Governance** covering: *Country Risk Score, Export Control, Restricted Party*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-168-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-168-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-168-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_168 -->
## Source Specification Reconciliation Addendum — Document 168 (`DOC-168`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,579`–`101,655`). Internal specification title: *DOCUMENT 168 — Country Risk, Geopolitical Risk & Sanctions Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D168-ADD.1 Complete Sub-Deliverable Register (10 Items: `D168-A`–`D168-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D168-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Country Risk, Geopolitical Risk & Sanctions Governance** (Country Risk Score, Export Control, Restricted Party); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 56, 46) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-C`** | Master Register | Authoritative inventory schema for Country Risk, Geopolitical Risk & Sanctions Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `168.1`–`168.3`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-F`** | Controls & Evidence | Preventive/detective/corrective controls for Country Risk Score, Export Control, Restricted Party; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |
| **`D168-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-168` baseline |

### D168-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-168-01` — **Country Risk, Geopolitical Risk & Sanctions Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-168-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D168-ADD.3 SOP, Playbook & Procedure Coverage Checklist (8 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Country Risk, Geopolitical Risk & Sanctions Governance** (Country Risk Score, Export Control, Restricted Party).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `168.1` operating procedure: Scope definition, accountable ownership, lifecycle and decision authority.
- [ ] Chapter `168.2` operating procedure: Control design, evidence requirements, exception handling and independent validation.
- [ ] Chapter `168.3` operating procedure: Risk exposure, operational dependencies, reporting and continuous improvement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D168-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-168-01` — Subject Charter & Policy Approval Template (`D168-A`).
- `TPL-168-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-168-03` — Control Testing & Audit Evidence Sampling Checklist (`D168-F`).
- `TPL-168-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D168-J`).
- `TPL-168-05` — Data Entry & Review Record Form for *Country Risk, Geopolitical Risk & Sanctions Governance Master Register*.
- `TPL-168-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-168-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-168-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-168-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-168-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D168-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 56, 46) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D168-C`) and maker-checker dry-run test verified (`D168-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D168-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-168`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_168 -->
<!-- DOC-BLOCK-END: DOC_168 -->

---

<!-- DOC-BLOCK-START: DOC_169 -->
## Document 169 — Government Exit, Technology Transition & Vendor Replacement (`GOVSHIELD-DOC-169`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-169` (`DOC-169`, Deliverables: `D169-A`–`D169-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,656`–`101,742` |
| **Upstream Cross-References** | Documents 11, 43 |
| **Subject Scope** | Exit Plan, Data ও Source Portability, Transition Assistance |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_CLUSTER`):** Part of Exit/Continuity cluster (`DOC 146`, `DOC 162`, `DOC 169`, `DOC 178`). Focuses on public-sector sovereign handover.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Exit, Technology Transition & Vendor Replacement** covering: *Exit Plan, Data ও Source Portability, Transition Assistance*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-169-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-169-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-169-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_169 -->
## Source Specification Reconciliation Addendum — Document 169 (`DOC-169`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,656`–`101,742`). Internal specification title: *DOCUMENT 169 — Government Exit, Technology Transition & Vendor Replacement*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D169-ADD.1 Complete Sub-Deliverable Register (10 Items: `D169-A`–`D169-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D169-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Exit, Technology Transition & Vendor Replacement** (Exit Plan, Data ও Source Portability, Transition Assistance); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 11, 43) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-C`** | Master Register | Authoritative inventory schema for Government Exit, Technology Transition & Vendor Replacement Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `169.1`–`169.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-F`** | Controls & Evidence | Preventive/detective/corrective controls for Exit Plan, Data ও Source Portability, Transition Assistance; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |
| **`D169-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-169` baseline |

### D169-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-169-01` — **Government Exit, Technology Transition & Vendor Replacement Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-169-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D169-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Exit, Technology Transition & Vendor Replacement** (Exit Plan, Data ও Source Portability, Transition Assistance).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `169.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `169.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `169.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `169.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `169.5` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `169.6` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `169.7` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `169.8` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D169-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-169-01` — Subject Charter & Policy Approval Template (`D169-A`).
- `TPL-169-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-169-03` — Control Testing & Audit Evidence Sampling Checklist (`D169-F`).
- `TPL-169-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D169-J`).
- `TPL-169-05` — Data Entry & Review Record Form for *Government Exit, Technology Transition & Vendor Replacement Master Register*.
- `TPL-169-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-169-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-169-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-169-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-169-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D169-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 11, 43) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D169-C`) and maker-checker dry-run test verified (`D169-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D169-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-169`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_169 -->
<!-- DOC-BLOCK-END: DOC_169 -->

---

<!-- DOC-BLOCK-START: DOC_170 -->
## Document 170 — National Cybersecurity Platform Independent Assurance (`GOVSHIELD-DOC-170`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-170` (`DOC-170`, Deliverables: `D170-A`–`D170-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,743`–`101,821` |
| **Upstream Cross-References** | Documents 19, 40 |
| **Subject Scope** | Third-Party Assurance, Audit Right, Government Report |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **National Cybersecurity Platform Independent Assurance** covering: *Third-Party Assurance, Audit Right, Government Report*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-170-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-170-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-170-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_170 -->
## Source Specification Reconciliation Addendum — Document 170 (`DOC-170`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,743`–`101,821`). Internal specification title: *DOCUMENT 170 — National Cybersecurity Platform Independent Assurance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D170-ADD.1 Complete Sub-Deliverable Register (10 Items: `D170-A`–`D170-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D170-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **National Cybersecurity Platform Independent Assurance** (Third-Party Assurance, Audit Right, Government Report); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 19, 40) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-C`** | Master Register | Authoritative inventory schema for National Cybersecurity Platform Independent Assurance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `170.1`–`170.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-F`** | Controls & Evidence | Preventive/detective/corrective controls for Third-Party Assurance, Audit Right, Government Report; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |
| **`D170-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-170` baseline |

### D170-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-170-01` — **National Cybersecurity Platform Independent Assurance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-170-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D170-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **National Cybersecurity Platform Independent Assurance** (Third-Party Assurance, Audit Right, Government Report).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `170.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `170.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `170.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `170.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D170-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-170-01` — Subject Charter & Policy Approval Template (`D170-A`).
- `TPL-170-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-170-03` — Control Testing & Audit Evidence Sampling Checklist (`D170-F`).
- `TPL-170-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D170-J`).
- `TPL-170-05` — Data Entry & Review Record Form for *National Cybersecurity Platform Independent Assurance Master Register*.
- `TPL-170-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-170-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-170-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-170-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-170-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D170-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 19, 40) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D170-C`) and maker-checker dry-run test verified (`D170-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D170-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-170`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_170 -->
<!-- DOC-BLOCK-END: DOC_170 -->

---
