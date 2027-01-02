# Document 3 — National Cybersecurity Pilot Implementation, Deployment, Testing & Government Acceptance Plan
## Sub-Deliverables 3A through 3G (6-Month Roadmap, WBS, Gantt & Gate G6 Acceptance Matrix)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-03` (Sub-docs: `3A`, `3B`, `3C`, `3D`, `3E`, `3F`, `3G`) |
| **Specification Reference** | `Stranex Core.pdf` pp. 92–132 |
| **Status** | `PROPOSED` (No pilot is declared accepted until live Phase 5 evidence & Government sign-off exist) |
| **Cross-References** | `docs/governance/GOVERNMENT_PILOT_READINESS_PACKAGE.md`, `infrastructure/pilots/`, `DOC_02`, `DOC_04`, `DOC_05`, `DOC_19` |

---

## Deliverable 3A — Six-Month Pilot Implementation Plan (WBS & Gantt)

```mermaid
gantt
    title GovShield AI 6-Month National Pilot Roadmap (PROPOSED)
    dateFormat  YYYY-MM-DD
    section Phase 1: Foundation (M1)
    Governance Sign-off & TBC-01..10        :m1a, 2027-02-01, 21d
    Sovereign DC, Network & PKI Readiness   :m1b, 2027-02-08, 28d
    section Phase 2: Deployment (M2)
    PostgreSQL/RLS/NATS/Keycloak Deploy     :m2a, 2027-03-01, 21d
    Track A API, Console & Ingest Cutover   :m2b, 2027-03-10, 21d
    section Phase 3: Onboarding (M3)
    Pilot Agency 1 & 2 Tenant Provisioning  :m3a, 2027-04-01, 20d
    Endpoint Agents & Passive OT TAP        :m3b, 2027-04-10, 25d
    section Phase 4: Integration (M4)
    SIEM/CTI/ITSM Webhook Integration       :m4a, 2027-05-01, 25d
    Detection Rules & 4-Eyes Playbooks      :m4b, 2027-05-05, 25d
    section Phase 5: Assurance (M5)
    Load Soak, Live RLS & WORM Drills       :m5a, 2027-06-01, 18d
    Independent VAPT & Remediation Retest   :m5b, 2027-06-05, 25d
    section Phase 6: Handover (M6)
    Role-Based Training & DR Failover Drill :m6a, 2027-07-01, 18d
    Gate G6 Government Acceptance Decision  :milestone, m6b, 2027-07-28, 0d
```

### Work Breakdown Structure (WBS)
- **WBS-1.0 Governance & Legal Setup:** Designate `G-01`..`G-10`, execute pilot MoU/contract, finalize classification policy (`TBC-04`).
- **WBS-2.0 Sovereign Infrastructure & Identity:** Deploy Track A Helm stack (`values-pilot.yaml`), Keycloak 41-role realm (`CCR-01`), Vault Transit/HSM, PostgreSQL 16 + TimescaleDB (`001`–`024`).
- **WBS-3.0 Pilot Agency Onboarding:** Provision isolated agency UUID tenants, configure RLS verification, enroll Linux/Windows agents via `infrastructure/pilots/`.
- **WBS-4.0 Detection, AI & ITSM Integration:** Activate local vLLM/Ollama endpoint (`TBC-19`), validate Government ITSM webhook (`CCR-05`), onboard initial Sigma/PySigma detection catalog.
- **WBS-5.0 Testing, VAPT & Performance:** Run automated + live functional, API, RBAC/ABAC (`ATEST-01`–`14`), `NOBYPASSRLS`, MinIO WORM negative-delete, k6 soak, and accredited `I-01` VAPT.
- **WBS-6.0 Training, DR Drill & Gate G6:** Execute operator training, `I-04` witnessed backup/restore DR drill, handover dossier, and formal Go/No-Go decision.

---

## Deliverable 3B — Deployment & Infrastructure Readiness Plan
| Readiness Gate | Technical Verification Criteria | Repo Evidence | Status |
| :--- | :--- | :--- | :--- |
| **INF-R1** | Container image digest pinning (`@sha256:`), Cosign signatures, CycloneDX SBOM | `infrastructure/harbor/`, 7 Dockerfiles | `VERIFIED` (code) |
| **INF-R2** | PSS `restricted`, default-deny NetworkPolicies, zero plaintext `http://` | `infrastructure/helm/govshield-platform/values-pilot.yaml` | `VERIFIED` (manifests) |
| **INF-R3** | PostgreSQL `001`–`024` checksum lock & `govshield_runtime` `NOBYPASSRLS` | `database/verify_migration_checksums.sh` | `VERIFIED` (local) / `UNVERIFIED` (live DB) |
| **INF-R4** | Keycloak MFA (`totp`/`hwk`), PKCE `S256`, refresh token rotation | `infrastructure/keycloak/govshield-realm.json` | `VERIFIED` (config) / `UNVERIFIED` (live IdP) |
| **INF-R5** | Redis distributed revocation & sliding-window rate limiter | `services/api/app/core/rate_limit.py`, Helm templates | `VERIFIED` (code) |
| **INF-R6** | MinIO S3 Object Lock Compliance Mode for forensic WORM vault | `src/server/storage/wormObjectStore.ts` | `UNVERIFIED` (live cluster) |

---

## Deliverable 3C — Testing & Security Assurance Plan
| Test Layer | Scope | Repo Tooling / Suite | Pass Criterion |
| :--- | :--- | :--- | :--- |
| **Unit & Domain Logic** | Python FastAPI handlers, security, OIDC, AI guardrails, ITSM SSRF | `services/api/tests/` (134 tests) | 0 failures |
| **Node / Contract / UI** | Track B routers, taxonomy, OpenAPI parity, token sync, TS security lint | `npm test` (245 tests), `contracts:check`, `lint:security` | 0 failures, 0 violations |
| **RBAC/ABAC & Negative Auth** | `ATEST-01` through `ATEST-14` (vendor superadmin block, 4-eyes, enclave, MFA) | `test_phase4_national_governance_ccr.py` | 100% pass (live + CI) |
| **Live Tenant RLS Isolation** | Cross-tenant SELECT/INSERT/UPDATE/DELETE denied under `NOBYPASSRLS` | Phase 4 PostgreSQL isolation harness | 0 cross-tenant leaks |
| **Performance & Endurance** | Sustained EPS ingestion, p95 API latency, zero audit chain breaks | `infrastructure/benchmarks/` (k6) | Targets met (`TBC-14`) |
| **Independent VAPT & Retest** | Black/grey-box web, API, agent, K8s, IdP testing by accredited `I-01` | External engagement (`DOC_05`, `DOC_19`) | 0 open Critical/High |

---

## Deliverable 3D — Government Acceptance & Go/No-Go Framework (Gate G6)

> **Core Principle:** Deploying software does **not** constitute pilot success. All 8 Gate G6 dimensions below require verifiable evidence and independent Government sign-off (`G-03`, `G-05`, `G-09`).

| Gate ID | Acceptance Dimension | Mandatory Evidence Artifact | Required Sign-Off | Current Status |
| :--- | :--- | :--- | :--- | :--- |
| `G6-01` | Functional Portal & API Acceptance | Automated + UAT test report (60 Track A routes, 5 portals) | `G-03` / Agency UAT | `PARTIALLY VERIFIED` (local only) |
| `G6-02` | Multi-Tenant Data Isolation | Live `psql NOBYPASSRLS` negative test report | `G-05` / `I-02` | `UNVERIFIED` (needs live DB) |
| `G6-03` | Forensic WORM & Legal Hold Integrity | `verify_audit_worm_chain()` + MinIO negative-delete + `409 LEGAL_HOLD_ACTIVE` | `G-06` / `A-10` | `PARTIALLY VERIFIED` |
| `G6-04` | Sovereign AI Safety & Kill Switch | Zero external egress capture + `>=20` eval score + 5-level kill-switch drill | `G-05` / `G-06` | `PARTIALLY VERIFIED` |
| `G6-05` | Performance & Scalability | Live k6 soak test report meeting approved EPS/latency thresholds | `G-04` / `G-08` | `UNVERIFIED` |
| `G6-06` | Independent VAPT Closure | Signed `I-01` VAPT & retest report (0 open Critical/High) | `I-01` / `G-05` | `UNVERIFIED` |
| `G6-07` | Timed DR Backup/Restore Drill | Witnessed `backup/restore-sovereign-state.sh` report meeting BIA RTO/RPO | `I-04` / `G-10` | `UNVERIFIED` |
| `G6-08` | Training & Operational Handover | Attendance records, tabletop exercise report, signed SOP pack | `G-03` / `N-01` | `PROPOSED` |

---

## Deliverable 3E — Pilot Operational Runbook Summary
- Daily shift checks: Prometheus/Alertmanager health (`infrastructure/monitoring/`), `verify_audit_worm_chain()`, Go ingest lag/DLQ, Redis revocation health, disk/WORM quota, and pending 4-eyes approvals (`GET /api/v1/approvals/requests`).
- Detailed playbooks cross-referenced to `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md`, `PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md`, `SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md`, and `WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md`.

---

## Deliverable 3F — Pilot Risk, Issue & Dependency Register

| ID | Risk / Dependency | Likelihood | Impact | Mitigation | Owner |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PR-01` | Delay in sovereign DC rack/network provisioning | Medium | High | Start WBS-2.0 pre-checks in Week 1; maintain staging parity | `G-08` |
| `PR-02` | Delay in official `TBC-01..06` governance designations | High | High | Use interim authorized steering committee memo for pilot only | `G-01` |
| `PR-03` | Legacy agency systems unable to send mTLS syslog/OT span | Medium | Medium | Deploy intermediate hardened collector relay; passive TAP only | `A-03` |
| `PR-04` | Critical/High findings discovered during late VAPT | Medium | High | Run internal SAST/DAST/fuzz continuously in M2–M4 before `I-01` | `G-05` |
| `PR-05` | On-prem GPU procurement lag for local AI | Medium | Medium | Platform operates deterministically without LLM via automatic fallback | `G-03` |

---

## Deliverable 3G — Training & Handover Plan
- **Cohort 1 (National Command & Executive, `G-01`–`G-06`, `A-01`):** 2-day executive briefing, SEV-1 authority, risk acceptance, AI kill-switch governance.
- **Cohort 2 (SOC L1/L2/L3 & IR, `N-01`–`N-10`, `A-05`–`A-08`):** 5-day hands-on triage, Sigma/PySigma, SOAR 4-eyes, Cyber Range exercise.
- **Cohort 3 (Forensics & Legal Custodians, `A-09`–`A-10`):** 3-day WORM evidence vault, SHA-256 chain of custody, legal hold placement/4-eyes lift.
- **Cohort 4 (Platform SRE & SecOps, `G-08`, `G-10`):** 5-day Helm/K8s, Keycloak realm ops, Vault/HSM rotation, backup/restore DR drill.
- **Handover Acceptance:** Requires shadow shift operation (minimum 2 weeks `PROPOSED`) by Government staff prior to steady-state transition.

---

<!-- SOURCE-ADDENDUM-START: DOC_03 -->
## Source Specification Reconciliation Addendum — Document 3 (`DOC-03`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT THREE` (lines `2,649`–`3,866`, `1,218` source lines). Internal specification title: *DOCUMENT 3 — MASTER PROMPT*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D03-ADD.1 Complete Sub-Deliverable Register (7 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `3A` | Pilot Implementation Plan | `G-08 / I-01 / V-04` | `PROPOSED` | Mapped to `DOC-03` baseline |
| `3B` | Deployment and Infrastructure Readiness Plan | `G-08 / I-01 / V-04` | `PROPOSED` | Mapped to `DOC-03` baseline |
| `3C` | Testing and Security Assurance Plan | `G-08 / I-01 / V-04` | `PROPOSED` | Mapped to `DOC-03` baseline |
| `3D` | Government Acceptance and Go/No-Go Framework | `G-08 / I-01 / V-04` | `PROPOSED` | Mapped to `DOC-03` baseline |
| `3E` | Pilot Operational Runbook | `G-08 / I-01 / V-04` | `PROPOSED` | Mapped to `DOC-03` baseline |
| `3F` | Pilot Risk, Issue and Dependency Register | `G-08 / I-01 / V-04` | `PROPOSED` | Mapped to `DOC-03` baseline |
| `3G` | Training and Handover Plan | `G-08 / I-01 / V-04` | `PROPOSED` | Mapped to `DOC-03` baseline |

### D03-ADD.2 Mandatory Governance Registers, Inventories & Matrices (2 Captured)

- Training schedule.
- Handover checklist.

### D03-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] Risk Register.
- [ ] Issue Register.
- [ ] Decision Register.
- [ ] Security Governance Plan.
- [ ] Communication Plan.
- [ ] Escalation Matrix.
- [ ] Align these documents with Document 1.
- [ ] Design a repeatable onboarding process.
- [ ] 1. Government approves participating agency.
- [ ] 2. Agency appoints authorized representatives.
- [ ] 3. Agency completes technical discovery.
- [ ] 4. Agency data classification is established.
- [ ] 5. Agency network connectivity is approved.
- [ ] 6. Agency identity configuration is validated.
- [ ] 7. Tenant or agency workspace is provisioned.
- [ ] 8. Approved endpoints are registered.

### D03-ADD.4 Operational Templates, Forms & Checklists (14 Captured)

- 8. How security and performance testing will be conducted.
- 10. How independent security assessment will be performed.
- Security assessment Independent
- The 2,500 endpoints are the proposed maximum pilot planning capacity, not an assertion that all endpoints are already onboarded.
- Executive reporting.
- Operational Validation Report.
- Detection Test Report.
- Incident Exercise Report.
- Rule Governance Test Report.
- Performance Report.
- Month 5 — Independent Security Assessment
- Independent security assessment.
- Vulnerability assessment.
- Remediation planning.

> **Non-Claim Safeguard (`DOC-03`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_03 -->
