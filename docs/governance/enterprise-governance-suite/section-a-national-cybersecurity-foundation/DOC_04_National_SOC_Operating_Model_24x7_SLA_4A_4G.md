# Document 4 — National SOC Operating Model, 24/7 Operations, Staffing, Incident Response, SLA & Operational Governance
## Sub-Deliverables 4A through 4G

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-04` (Sub-docs: `4A`–`4G`) |
| **Specification Reference** | `Stranex Core.pdf` pp. 133–150 |
| **Status** | `PROPOSED` (All numeric SLA targets & headcount budgets marked `TBC` pending `TBC-13` / `TBC-14`) |
| **Core Principle** | **Vendor MUST NEVER act as Government National Command Authority (`G-02` / `AUTH-06`).** |

---

## Deliverable 4A — National & Agency Federated SOC Operating Model
- **Tier 1 — National Cyber Command & Oversight (`G-01`, `G-02`):** Strategic policy, SEV-1 crisis declaration (`AUTH-06`), inter-agency coordination directives. Strictly Government-held.
- **Tier 2 — National SOC (`N-01`–`N-10`):** 24/7 cross-sector threat hunting, national CTI correlation, detection engineering (`rules`), escalated SEV-1/multi-agency response coordination.
- **Tier 3 — Agency SOC (`A-05`–`A-10`):** Tenant-scoped L1/L2 monitoring, local SEV-2–4 containment (`AUTH-07`), forensic evidence preservation inside isolated tenant RLS boundary.
- **Tier 4 — Vendor Technical Surge (Optional Transitional Model, `V-07`):** Ticket-linked JIT support & surge engineering ONLY; zero standing `platform_superadmin`, zero sovereign command rights.

---

## Deliverable 4B — 24/7 Shift Management & Staffing Calculation Framework
Standard 24/7/365 coverage formula (per single continuous seat, accounting for leave, training, sickness & handover overlap):
> `Required FTE per 24/7 Seat = (8,760 hrs/yr ÷ Effective Productive Hrs/FTE/yr [typ. 1,680–1,760]) ≈ 5.0–5.2 FTE`

| SOC Function / Role | Governance Role ID | Shift Pattern | Minimum FTE Formula (Per Shift Seat) | Staffing Model Options (`TBC-13`) |
| :--- | :--- | :--- | :--- | :--- |
| **SOC Director** | `RL-S01` (`N-01`) | Business Hrs + On-Call | 1.0 FTE + Deputy (`TBC`) | Model 1 Gov / Model 3 Joint |
| **SOC Manager (Shift Lead)** | `RL-S02` (`N-02`) | 24/7 Rotating (3×8 or 4×12) | 1 seat × ~5.0 FTE (`TBC`) | Model 1 / 2 / 3 |
| **L1 Alert Triage Analysts** | `RL-S03` (`N-03`) | 24/7 Rotating | N seats × ~5.0 FTE (sized by daily alert volume) | Model 1 / 2 / 3 |
| **L2 Investigation Analysts** | `RL-S04` (`N-04`) | 24/7 Rotating | M seats × ~5.0 FTE (`TBC`) | Model 1 / 2 / 3 |
| **L3 Threat Hunters / Forensics** | `RL-S05` (`N-05`) | Extended Hrs + On-Call | `TBC` (target >= 2.0–4.0 FTE) | Model 1 / 2 / 3 |
| **Threat Intel & CTI Lead** | `RL-S06` (`N-06`) | Business Hrs + Crisis Surge | `TBC` | Model 1 / 3 |
| **Detection Engineering Lead** | `RL-S09` (`N-09`) | Business Hrs + On-Call | `TBC` (4-eyes reviewer) | Model 1 / 2 / 3 |
| **Platform SRE / On-Call Ops** | `RL-S10` / `RL-N08` | 24/7 On-Call Rotation | `TBC` | Gov DC + Vendor L3 |

---

## Deliverable 4C — Incident Response & Escalation Plan (Aligned with `CCR-06`)
| Severity | Scope | Declaration Authority | Command Tier | Notification Window (`TBC`) |
| :--- | :--- | :--- | :--- | :--- |
| **`SEV-1`** | National / Multi-Agency / CII Crisis | **NCA Commander ONLY (`RL-N02` / `AUTH-06`, MFA + `SECRET`)** | `NATIONAL_CRISIS_COMMAND` | Immediate (`TBC` min) |
| **`SEV-2`** | Major Single-Agency / High Impact | Agency IC (`RL-A08` / `AUTH-07`) or NSOC Director escalation | `AGENCY_COMMAND` | `TBC` min |
| **`SEV-3`** | Moderate Agency Security Event | Agency SOC Manager / IC (`RL-A05`/`RL-A08`) | `AGENCY_COMMAND` | `TBC` hrs |
| **`SEV-4`** | Low / Informational / Hygiene | Agency L1/L2 Analyst | `AGENCY_OPERATIONS` | Next business day (`TBC`) |

*Code Evidence:* Enforced in `services/api/app/handlers/incidents.py` (`ATEST-06`, `ATEST-07`). Cross-agency telemetry access during escalation requires an active 4-eyes warrant/crisis grant (`023_cross_agency_grants.sql`, `CCR-03`).

---

## Deliverable 4D — SLA, KPI & KRI Framework (Targets `TBC-14`)

| SLA ID | Category | Measurement Definition | Target Value | Governance Owner |
| :--- | :--- | :--- | :--- | :--- |
| `SLA-01` | Platform Availability (Zone Z2) | Monthly uptime excluding approved CAB windows | `TBC` (e.g., 99.9%+) | `G-03` / `G-08` |
| `SLA-02` | Telemetry Ingest Latency | p95 endpoint-to-SIEM indexing time | `TBC` | `G-04` / `G-08` |
| `SLA-03` | Detection Rule Promotion Cycle | Staging fixture test + 4-eyes approval turnaround | `TBC` | `N-02` / `N-09` |
| `SLA-04` | Alert Triage MTTA (`SEV-1`–`4`) | Mean Time to Acknowledge by severity | `TBC` | `N-01` |
| `SLA-05` | Incident Containment MTTR | Mean Time to Contain approved actions | `TBC` | `G-02` / `A-08` |
| `SLA-06` | False Positive Rate (FPR) | % closed false-positive alerts per rule family | `TBC` | `N-09` |
| `SLA-07` | Critical/High Vuln Patch SLA | Discovery to verified patch + retest (`DOC_24`) | `TBC` | `G-05` |
| `SLA-08` | Recovery Time Objective (RTO) | Measured timed DR restore duration | `TBC` (per BIA `TBC-12`) | `G-10` |
| `SLA-09` | Recovery Point Objective (RPO) | Maximum acceptable data loss window | `TBC` (per BIA `TBC-12`) | `G-10` |
| `SLA-10` | WORM Audit Chain Integrity | `verify_audit_worm_chain()` verification pass rate | **100% (non-negotiable)** | `G-09` |
| `SLA-11` | Cross-Tenant Isolation Failures | Unauthorized cross-agency data disclosures | **0 (zero tolerance)** | `G-05` / `G-06` |
| `SLA-12` | AI Egress Policy Compliance | Unapproved external AI provider payloads | **0 (zero tolerance)** | `G-06` |
| `SLA-13` | Privileged JIT Expiry Compliance | Expired vendor JIT sessions auto-revoked | **100%** | `G-05` |
| `SLA-14` | Governance Reporting Timeliness | Monthly/Quarterly NCGB posture briefs | `TBC` | `G-03` / `N-01` |

---

## Deliverable 4E — Operational Runbooks Inventory
- `docs/guides/SOC_ANALYST_MANUAL.md` (`VERIFIED`)
- `docs/operations/INCIDENT_RESPONSE_PLAYBOOKS.md` (`VERIFIED`)
- `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md` (`VERIFIED`)
- `docs/runbooks/WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md` (`VERIFIED`)
- `docs/runbooks/SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md` (`VERIFIED`)
- `docs/guides/OT_SCADA_AND_PQC_READINESS_GUIDE.md` (`VERIFIED`)

---

## Deliverable 4F — Operational RACI Summary
Authoritative 153-row RACI matrix lives in `../national-operating-model/01A_GovShield_Detailed_RACI_Matrix.md` (Worksheets `D`, `E`, `F`, `G`, `H`, `I`, `L`, `M`). Accountable (`A`) owners for SEV-1 declaration (`G-02`), detection approval (`N-02`/`G-05`), forensic custody (`A-10`), and AI kill switch (`G-05`/`G-01`) remain strictly Government/NSOC.

---

## Deliverable 4G — Operational Risk & Continuity Plan
- **Single-Point-of-Failure Mitigations:** Multi-replica HA Helm deployment, NATS JetStream cluster, PostgreSQL streaming replication, Redis HA, offline deterministic AI fallback when GPU/vLLM unavailable, and alternate SOC command workspace procedures (`DOC_15`, `DOC_41`).
- **Burnout & Insider Risk Controls:** Rotating shift caps, mandatory peer review on high-impact SOAR actions, session recording for privileged access, and access recertification (`DOC_25`, `DOC_44`).

---

<!-- SOURCE-ADDENDUM-START: DOC_04 -->
## Source Specification Reconciliation Addendum — Document 4 (`DOC-04`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT FOUR` (lines `3,867`–`4,366`, `500` source lines). Internal specification title: *DOCUMENT 4 — MASTER PROMPT*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D04-ADD.1 Complete Sub-Deliverable Register (7 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `4A` | National SOC Operating Model | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-04` baseline |
| `4B` | Staffing and 24/7 Shift Plan | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-04` baseline |
| `4C` | Incident Response and Escalation Plan | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-04` baseline |
| `4D` | SLA and KPI Framework | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-04` baseline |
| `4E` | Operational Runbooks | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-04` baseline |
| `4F` | Operational RACI and Responsibility Matrix | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-04` baseline |
| `4G` | Operational Risk and Continuity Plan | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-04` baseline |

### D04-ADD.2 Mandatory Governance Registers, Inventories & Matrices (1 Captured)

- Operational RACI and Responsibility Matrix

### D04-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Governance KPIs
- [ ] Access review.
- [ ] Audit completeness.
- [ ] Change approval.
- [ ] Risk treatment.
- [ ] Policy compliance.
- [ ] Daily operations, monitoring, change, backup, recovery and support.
- [ ] Document 4F — Operational RACI and Responsibility Matrix
- [ ] Government, agency, vendor and independent party responsibilities.
- [ ] Document 4G — Operational Risk and Continuity Plan
- [ ] Operational risks, business continuity and disaster recovery.

### D04-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- Service Level Agreements.
- Performance.
- Reporting line.
- 7. 24/7 SHIFT AND STAFFING PLAN
- 4. National planning — 50,000+ endpoints.
- Reporting Reporting records TBC TBC
- Reporting.
- CPU and memory.
- Database performance.

> **Non-Claim Safeguard (`DOC-04`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_04 -->
