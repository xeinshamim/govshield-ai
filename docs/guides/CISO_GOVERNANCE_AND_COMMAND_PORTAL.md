# GovShield AI — Executive CISO & National Command Portal Administration Guide

> **Classification:** Privileged Governance Manual (Z4-Command / Executive)  
> **Target Audience:** Platform Super Admins, CISOs, Agency Security Directors, Compliance Auditors  
> **Portal Routes:** `/command` (National Command Portal) and `/console/executive` (Executive CISO & Governance)

---

## 1. Zone Isolation & Portal Architecture

GovShield AI physically and logically separates **public web traffic (Z1)**, **daily SOC operations (Z2)**, **endpoint ingestion (Z3)**, and **privileged national/executive command governance (Z4)**:

| Portal | Trust Zone | Authorized Roles | Primary Responsibilities |
| :--- | :---: | :--- | :--- |
| **National Command Portal (`/command`)** | `Z4-Command` | `PLATFORM_SUPER_ADMIN`, `ORG_ADMIN`, `AUDITOR` (read-only) | Agency onboarding, time-bounded portal assignments, 5-level AI kill switch, global session revocation, sovereign backups/DR drills, federated benchmarking |
| **Executive CISO & Governance (`/console/executive`)** | `Z2/Z4` | `ORG_ADMIN`, `SOC_MANAGER`, `AUDITOR` | Risk register, ISO/IEC 27001 readiness mapping, compliance attestations, WORM audit ledger verification, executive bilingual reporting |

---

## 2. Time-Bounded Portal Assignments & MFA Step-Up

No operator holds permanent implicit access to privileged portals. Access is granted explicitly through server-enforced **Portal Assignments** (`src/server/portalAccess.ts` & `/api/v1/admin/portal-assignments`):

### Lifecycle Operations

1. **Grant Scoped Assignment:** Specify operator UID, target portal (`soc`, `forensics`, `rules`, `executive`, `command`), tenant scope, explicit expiration timestamp (`expiresAt`), and justification.
2. **Enforce Expiration:** Expired assignments automatically fail closed on the next API request (`HTTP 403`).
3. **MFA-Gated Renewal:** Extending an active or expiring assignment requires fresh MFA step-up verification (`POST /api/v1/admin/portal-assignments/:id/renew`).
4. **Immediate Revocation:** Suspending an operator (`POST /api/v1/admin/portal-assignments/:id/revoke`) combined with **Global Session Revocation** (`POST /api/v1/admin/sessions/revoke-all`) invalidates all active tokens across replicas via Redis revocation ledger.

```bash
# List active portal assignments filtered by status
curl -sS "https://cmd.agency.gov.bd/api/v1/admin/portal-assignments?status=ACTIVE" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}"

# Renew an expiring portal assignment with MFA step-up
curl -sS -X POST "https://cmd.agency.gov.bd/api/v1/admin/portal-assignments/${ASSIGNMENT_ID}/renew" \
  -H "Authorization: Bearer ${ADMIN_MFA_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "extendDays": 90,
    "rationale": "Quarterly IAM access recertification approved under IAM-2026-Q4."
  }'
```

---

## 3. Operating the 5-Level Runtime AI Kill Switch

Command administrators can halt AI inference instantaneously across five granular scopes without restarting platform services (`/api/v1/ai/kill-switch/*`):

| Level | Scope Key | Blast Radius | Typical Emergency Trigger |
| :---: | :--- | :--- | :--- |
| **1** | `GLOBAL` | All AI inference across every tenant & model | Critical model vulnerability, active prompt-injection wave, regulatory freeze |
| **2** | `EXTERNAL_EGRESS` | Blocks all non-local AI provider calls while keeping local vLLM/Ollama active | Data-sovereignty policy enforcement or suspected WAN egress anomaly |
| **3** | `MODEL` | Halts one specific model ID (e.g., `qwen2.5-14b-instruct`) | Hallucination regression or corrupted weights checksum |
| **4** | `FEATURE` | Disables one AI workflow (e.g., `sigma_draft`, `forensic_summary`) | Workflow-specific defect while preserving SOC triage |
| **5** | `AGENCY` | Halts AI for one specific `tenantId` | Tenant-specific incident containment or audit freeze |

> **Fail-Closed Guarantee:** Kill-switch state is persisted in pooled Redis and backed by PostgreSQL. If the kill-switch state store is unreachable in production, AI endpoints **fail closed (`HTTP 503`)** rather than permitting unchecked inference. Every emergency break-glass activation triggers a mandatory post-incident review record.

---

## 4. Consent-Gated Federated Benchmarking

Agencies can benchmark their security posture (MTTR, patch velocity, detection coverage, backup drill cadence) against anonymized national peer percentiles without exposing raw agency telemetry:

1. **Explicit Opt-In Required:** Tenants default to `OPTED_OUT`. Participation requires an `ORG_ADMIN` to record explicit consent via `POST /api/v1/benchmarks/tenant/consent`.
2. **k-Anonymity Threshold:** National aggregate percentiles are suppressed unless a minimum peer cohort threshold (`k >= 5` participating agencies) is met, preventing re-identification of small sectors.
3. **Immutable Audit Trail:** Every consent change, metric submission, and aggregate read is appended to the SHA-256 audit ledger.

---

## 5. Sovereign Backups & Isolated Restore Drills

Backup verification follows a strict three-state integrity ladder (`src/server/operationsVault.ts`):

1. `RECORDED` — Backup manifest created with target scope and encryption metadata.
2. `CHECKSUM_VERIFIED` — Server reads back the encrypted archive from disk and verifies the SHA-256 digest (client-asserted `VERIFIED` flags are rejected with `HTTP 400`).
3. `RESTORE_TESTED` — Server executes an isolated restore drill into a disposable directory/schema, verifying table counts, RLS policies, and WORM hash-chain continuity before marking the backup recovery-proven.

```bash
# Execute an isolated restore verification drill
curl -sS -X POST "https://cmd.agency.gov.bd/api/v1/operations/backups/${BACKUP_ID}/drill" \
  -H "Authorization: Bearer ${ADMIN_MFA_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "drillType": "ISOLATED_RESTORE_VERIFY",
    "operatorNotes": "Monthly scheduled DR verification drill"
  }'
```

---

## 6. Executive Compliance & Governance Review Cadence

- **Daily:** Review open P1 incidents, pending Four-Eyes critical approvals, and WORM audit chain verification status.
- **Weekly:** Audit active break-glass elevations, expiring portal assignments, and VAPT remediation SLAs.
- **Monthly:** Execute timed backup restore drill (`RPO <= 15 min`, `RTO <= 1 hour` design targets), review PQC/HNDL cryptographic inventory drift, and verify external assessor grant expirations.
- **Quarterly:** Full RBAC/ABAC access recertification, offline license validity check, and tabletop cyber range incident response exercise.
