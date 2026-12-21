# GovShield AI — Controlled Government-Hosted Pilot Readiness Package

- **Document ID:** `GS-GOV-PILOT-READINESS-v2.0`
- **Last Updated:** 2026-12-21
- **Current Program Status (Section 17 Taxonomy):** **`BLOCKED` / `NOT_EXECUTED` pending External CI (`G-03`), Live PostgreSQL 16 RLS (`G-04`), Signed Supply Chain (`G-05`), Live Keycloak 26 MFA (`G-06`), DR Drill (`G-07`), Staging Endurance (`G-08`), and Independent Third-Party VAPT (`G-09`)**
- **Governance Boundary:** GovShield AI is an evaluated sovereign cybersecurity platform designed to integrate with and assist authorized agency SOC teams under formal government governance. It does **not** replace existing national authorities, statutory CERT/CIRT mandates, or legal oversight bodies.

---

## 1. Approved Pilot Scope (2,500-Endpoint Controlled Cohort)

- **Target Cohort:** 2–3 volunteer government agencies / critical infrastructure entities (up to **2,500 managed endpoints** combined across Linux servers and Windows workstations).
- **Pilot Duration:** 30 calendar days after all pre-pilot entry gates (`G-01`–`G-09`) achieve `LIVE_VERIFIED` / `EXTERNALLY_AUDITED`.
- **Operational Posture:**
  - **Passive telemetry by default** on Linux (`eBPF` CO-RE + FIM via `govshield-agent.service`) and Windows (Event Log / Sysmon passive XML collector via GPO/MSI).
  - **OT/SCADA strictly passive** — zero automated industrial control mutations permitted.
  - **Human four-eyes approval mandatory** for any SOAR containment action, production Sigma rule publication, or AI Kill-Switch reactivation.
  - **AI advisory only** — deterministic SOC, SIEM, and forensic workflows remain fully operational even with Global AI Kill Switch active.

---

## 2. Agency Authorization & Legal Sign-Off Prerequisites

Pilot onboarding MUST NOT begin until each participating agency executes:
1. Written **Authority to Operate (ATO) — Pilot Scope** signed by the Agency CISO / Head of IT Security and sponsoring Ministry Directorate.
2. Signed **Rules of Engagement (RoE)** defining permitted host subnets, non-production vs production asset tiers, and prohibited active-response boundaries.
3. Designated **Agency Security Liaison** and **Primary/Backup Dual-Control Approvers** mapped to verified organizational identities.

---

## 3. 2,500-Endpoint Onboarding Plan (Phased Wave Rollout)

| Wave | Window | Endpoint Volume | Target Assets | Entry / Promotion Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **Wave 0 — Lab Canary** | Days 1–3 | 25 endpoints | Non-production Linux & Windows test VMs | mTLS cert-to-tenant binding verified; `0` agent crashes; CPU `< 3%`, RAM `< 120 MiB` |
| **Wave 1 — Internal IT** | Days 4–10 | 250 endpoints | IT operations servers & SOC analyst workstations | `< 0.1%` ingest error rate; NATS backlog drains `< 60s`; zero false-positive containment |
| **Wave 2 — Agency Pilot Tier** | Days 11–20 | 1,000 endpoints | Selected ministry application & file servers | PgBouncer pool utilization `< 70%`; TimescaleDB chunk compression verified; alert routing validated |
| **Wave 3 — Full Pilot Scale** | Days 21–30 | 2,500 endpoints | Full approved agency cohort (with ClickHouse cold-tier optional) | 24-hour soak stability; verified RTO/RPO DR drill; weekly WORM chain audit `0` broken links |

Onboarding automation: `infrastructure/pilots/onboard-pilot-tenant.sh` (non-destructive dry-run supported via `DRY_RUN=1`).

---

## 4. Identity, MFA & Agency Tenant Mapping

- **Identity Provider:** Sovereign on-premises **Keycloak 26** (`infrastructure/keycloak/govshield-realm.json`) federated to agency Active Directory / LDAP (read-only) where authorized.
- **MFA Enforcement:** Mandatory FIDO2/WebAuthn or TOTP (`AAL2`/`AAL3`) for all `soc_analyst`, `incident_commander`, `forensic_investigator`, `agency_admin`, and `platform_superadmin` roles.
- **Tenant Isolation Mapping:** Every Keycloak user claim (`tenant_id`, `tenant_key`, `roles`) binds server-side to PostgreSQL `SET LOCAL` session GUCs (`soc.set_request_tenant_context_v2`) under non-superuser `NOBYPASSRLS` roles (`govshield_app`, `govshield_runtime`). Client-supplied tenant headers are never trusted.

---

## 5. Data Classification, Data Residency & Retention Policy

| Data Class | Examples | Residency Requirement | Storage Tier & Protection | Default Retention |
| :--- | :--- | :--- | :--- | :--- |
| **RESTRICTED / OFFICIAL-SENSITIVE** | Forensic artifacts, WORM audit ledger, incident dossiers | 100% sovereign on-premises data center (zero external cloud egress) | PostgreSQL 16 (`FORCE RLS`, WORM triggers) + MinIO WORM Object Lock (`COMPLIANCE` mode) | 7 years (configurable per agency mandate) |
| **INTERNAL OPERATIONAL** | Raw endpoint telemetry, SIEM events, alert triage history | Sovereign on-premises cluster (`values-airgapped.yaml` / `values-production.yaml`) | TimescaleDB hot tier (compressed after 7d) + optional ClickHouse cold tier | 365 days hot/warm; agency-defined cold archive |
| **PUBLIC** | Corporate web & sanitized product documentation | Isolated DMZ / public edge (`Z0`) with zero link to SOC control plane | Stateless Next.js / static bundle | Version-controlled |

---

## 6. SOC Operating Model, Incident Escalation & Support SLA

- **Operating Model:** Agency Tier-1/Tier-2 analysts triage tenant-scoped alerts in `apps/console`; escalations requiring cross-agency visibility or emergency containment route to authorized Incident Commanders via four-eyes approval (`POST /api/v1/approvals`).
- **Incident Escalation Matrix:**
  - **P0 (Tenant isolation anomaly, WORM chain break, auth bypass, active CII compromise):** Immediate halt/rollback + notify Agency CISO & Platform SRE within **15 minutes**.
  - **P1 (Critical alert storm, ingest pipeline outage, IdP outage):** Notify On-Call SRE & SOC Lead within **30 minutes**; execute `docs/operations/INCIDENT_RESPONSE_PLAYBOOKS.md`.
  - **P2 (Single-replica degradation, elevated latency, non-critical connector drop):** Acknowledge within **2 hours**; remediate within **1 business day**.
- **Pilot Support Targets (Proposed — Pending Formal Agency SLA Sign-Off):**
  - P0/P1 response: `<= 15m` / `<= 30m` (24×7 during Wave 2–3).
  - Control-plane availability target: `99.9%` during pilot evaluation window.

---

## 7. Security Assessment, Independent VAPT & DR Acceptance Criteria

| Requirement | Acceptance Threshold | Current Status |
| :--- | :--- | :--- |
| **Automated Supply-Chain & IaC Gates** | `0` Critical/High Trivy CVEs; CycloneDX SBOM signed & verified via Cosign; `0` plaintext `http://` in Helm overlays | `BLOCKED` (awaiting Docker/Trivy/Syft/Cosign CI runner) |
| **PostgreSQL 16 `NOBYPASSRLS` Isolation** | `verify_postgres_rls_isolation.sql` passes across both `public.*` (`govshield_app`) and `soc.domain_state_snapshots` (`govshield_runtime`); `0` cross-tenant leaks | `BLOCKED` (awaiting live PG16 + TimescaleDB) |
| **Independent Third-Party VAPT** | Accredited assessor report + signed re-test verification with **`0` Critical** and **`0` High** open findings (`docs/audit/VAPT_READINESS_PACKAGE.md`) | `NOT_EXECUTED` |
| **Disaster Recovery Acceptance Drill** | Live execution of `backup-sovereign-state.sh` + `restore-sovereign-state.sh`; measured `RTO_SECONDS <= 3600`, `RPO <= 6h`, `verify_audit_worm_chain() == 0` broken links | `BLOCKED` (awaiting live staging stateful cluster) |

---

## 8. Operator Training & Handover Curriculum

Before Wave 1 onboarding, participating operators complete role-specific hands-on drills on staging:
1. **SOC Analysts (4 hours):** Alert triage, MITRE ATT&CK review, Sigma rule lifecycle testing (`OFFLINE_REPLAY` -> `SIGNED_TEMPLATE`), AI advisory verification & uncertainty review.
2. **Forensic Investigators (3 hours):** Evidence vault ingestion, SHA-256 chain-of-custody verification, Merkle proof validation, court-ready dossier export.
3. **Platform / SRE Administrators (6 hours):** Air-gapped Harbor deployment, `cd-release-rollback.yml` Helm rollback drill, PostgreSQL migration & `verify_migration_checksums.sh`, Global AI Kill-Switch drill, encrypted DR backup/restore drill.

---

## 9. Procurement, Ownership & Handover Artifacts

All platform intellectual property, deployment manifests, database schemas, runbooks, and cryptographic verification keys generated inside the customer's sovereign PKI/Vault remain under the host government/agency's operational custody:
- Source & release provenance bundle (`SHA256SUMS.txt`, CycloneDX SBOM, Cosign attestations).
- Operations Handbook (`docs/operations/OPERATIONS_HANDBOOK.md`), Incident Playbooks (`docs/operations/INCIDENT_RESPONSE_PLAYBOOKS.md`), Backup & DR Runbook (`docs/operations/BACKUP_AND_DR_RUNBOOK.md`).
- Release Acceptance Dossier (`docs/release/RELEASE_ACCEPTANCE_DOSSIER.md`) & Staging Evidence Pack (`run-staging-acceptance-pack.sh`).

---

## 10. Pilot Success Criteria & Exit / Rollback Plan

### Pilot Success Criteria (Measured Over 30 Days)
1. Zero cross-tenant isolation incidents and zero WORM audit chain integrity failures (`verify_audit_worm_chain() == 0`).
2. Sustained ingestion stability across 2,500 endpoints with API 5xx rate `< 0.1%` and zero unrecovered NATS JetStream message loss.
3. 100% of high-impact SOAR actions and production detection rule promotions backed by verified human four-eyes approval records.
4. Successful live DR restore drill meeting approved RTO/RPO and signed operator handover acceptance.

### Controlled Exit & Rollback Plan
If any **P0 Automatic Rollback Trigger** occurs or the agency elects not to proceed past the pilot:
1. **Immediate Containment:** Activate Global AI Kill Switch (`POST /api/v1/ai/kill-switch/activate`) and/or execute Helm rollback via `.github/workflows/cd-release-rollback.yml`.
2. **Endpoint Clean Uninstall:** Remove Linux agent via `systemctl disable --now govshield-agent` + package removal; remove Windows agent via GPO MSI uninstall (`msiexec /x`).
3. **Data Custody & Sanitization:** Export final SHA-256-verified forensic/audit archive to agency sovereign custody, then cryptographically purge pilot tenant encryption keys and namespaces per agency data-disposition directive.
