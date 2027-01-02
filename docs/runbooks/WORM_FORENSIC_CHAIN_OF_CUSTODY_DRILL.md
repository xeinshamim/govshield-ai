# GovShield AI — WORM Digital Forensics & Chain-of-Custody Verification Drill (Phase 11)

- **Classification:** L5 Highly Restricted — Digital Forensics & Legal Evidence Unit
- **Owner:** Lead Digital Forensics Investigator & National SOC CISO
- **Cadence:** Monthly Integrity Verification Drill + Mandatory Pre-Release Gate
- **Companion References:** `docs/guides/FORENSICS_AND_CUSTODY_GUIDE.md`, `docs/operations/INCIDENT_RESPONSE_PLAYBOOKS.md` (Playbook `IR-04`), `src/server/storage/wormObjectStore.ts`

---

## 1. Non-Negotiable Evidence Preservation Invariants

GovShield AI is built to produce forensic dossiers suitable for sovereign regulatory inquiry, administrative tribunals, and criminal prosecution under applicable national digital evidence frameworks:

1. **Strict Separation of Binary Artifacts and Relational Metadata:**
   - Raw forensic artifacts (RAM/memory dumps, disk images, full PCAP captures, endpoint triage archives, Windows EVTX bundles) **MUST NEVER** be stored in PostgreSQL transactional columns.
   - All binary artifacts reside exclusively in sovereign **MinIO S3 Object Lock** buckets configured with `COMPLIANCE` or `GOVERNANCE` WORM retention modes via `src/server/storage/wormObjectStore.ts` and Track A object storage clients.
2. **Cryptographic Digest-at-Ingest & Hash-Chained Custody Ledger:**
   - Every artifact acquisition computes an authoritative `SHA-256` digest at ingest time, validates safe object key boundaries (rejecting path traversal or cross-tenant prefixes), and appends an immutable entry to `evidence_vault_records` / `audit_logs` protected by database trigger `trg_audit_logs_immutable`.
3. **Complete Chain-of-Custody Provenance:**
   - Every custody transition (`ACQUIRED`, `VERIFIED`, `ANALYZED`, `LEGAL_HOLD_APPLIED`, `EXPORTED_COURT_DOSSIER`) records `actor_sub`, `actor_role`, `tenant_id`, UTC timestamp, `previous_hash`, and computed `entry_hash`.
4. **Least-Privilege Database Enforcement:**
   - Application runtime database roles (`govshield_runtime`, `govshield_app`) hold zero `UPDATE` or `DELETE` privileges on `audit_logs`, `soc.ai_kill_switch_audit`, or sealed custody rows, backed by PostgreSQL triggers that fail closed even for elevated sessions.

---

## 2. Pre-Drill Preparation

Before starting the monthly verification drill:
- Assign two independent participants: **Primary Forensic Investigator** (executes checks) and **Compliance Witness** (countersigns drill evidence).
- Confirm target environment (`staging` for destructive negative tests; `production` for non-destructive read/re-hash + dedicated canary object lock test).
- Open an auditable drill ticket (`DRILL-WORM-YYYY-MM`) in the Compliance Evidence Ledger.

---

## 3. Monthly Verification Drill Procedure (Step-by-Step)

### Step 1 — Sample Case & Artifact Selection
1. Select **1 active L4/L5 incident case** acquired within the past 30 days.
2. Select **1 archived legal-hold case** older than 90 days (if available) to verify long-term retention integrity.
3. Record `case_id`, `tenant_id`, `evidence_id`, `object_storage_ref`, `sha256_hash`, and `legal_hold` status from the Forensic Dossier view.

### Step 2 — Object Lock & Bit-Level Digest Verification
1. Retrieve stored metadata from the Control Plane API (`GET /api/v1/cases/{case_id}/evidence`).
2. Re-stream raw artifact bytes from sovereign MinIO WORM storage and compute an independent SHA-256 hash:
   ```bash
   mc cat sovereign-minio/govshield-evidence/<tenant_id>/<object_key> | sha256sum
   ```
3. Confirm bit-for-bit equality: `computed_sha256 === recorded_sha256_hash`.
4. Inspect S3 Object Lock retention metadata:
   ```bash
   mc stat sovereign-minio/govshield-evidence/<tenant_id>/<object_key>
   mc legalhold info sovereign-minio/govshield-evidence/<tenant_id>/<object_key>
   ```
5. **Negative Immutability Test (Dedicated Drill Canary Object):**
   - Upload a synthetic canary file (`drill-canary-<date>.txt`) with Object Lock retention active.
   - Attempt an overwrite and a delete using the runtime storage credential and confirm MinIO rejects both with `AccessDenied` / Object Lock protection error.

### Step 3 — Database WORM Trigger & Hash-Chain Verification
1. Execute the PostgreSQL WORM chain verification function:
   ```sql
   SELECT * FROM verify_audit_worm_chain();
   ```
   **Acceptance Criterion:** Returns **0** invalid or discontinuous rows.
2. Verify runtime role write restriction (`govshield_runtime` negative test inside a rolled-back verification check):
   - Attempt `UPDATE audit_logs SET action = 'tamper' WHERE id = ...;` and `DELETE FROM soc.ai_kill_switch_audit WHERE id = ...;`.
   - **Acceptance Criterion:** Both statements fail closed with PostgreSQL `SQLSTATE 42501` (`insufficient_privilege`) or immutability trigger exception.

### Step 4 — Sealed Forensic Dossier Export & Manifest Verification
1. Generate a signed forensic dossier package from the Console Forensic Dossier view.
2. Verify the exported bundle manifest (`manifest.json` + `manifest.sha256` + signature) using offline verification tooling.
3. Confirm that the export action itself appended a new `EXPORTED_COURT_DOSSIER` custody entry referencing the investigator's `actor_sub`.

### Step 5 — Record Drill Sign-Off
Log the completed drill record in the Compliance Evidence Ledger including:
- Drill ID, UTC start/end timestamps, measured duration.
- Tested Case IDs and canary object key.
- Raw `PASS` / `FAIL` status for each of the 4 steps.
- Digital sign-off by Primary Forensic Investigator and Compliance Witness.

---

## 4. Tamper Detection & Integrity Breach Escalation

If **ANY** SHA-256 digest mismatch, missing object, bypassed Object Lock check, or `verify_audit_worm_chain()` discontinuity is detected:

1. **Immediate SEV-1 Declaration:** Declare a **SEV-1 Integrity Incident** (`Playbook IR-04`) immediately — do not retry or overwrite affected artifacts.
2. **Evidence Preservation Freeze:** Suspend automated retention expirations and evidence exports; capture offline read-only snapshots of MinIO bucket state, PostgreSQL WAL segments, and Kubernetes/host access logs.
3. **Executive & Legal Notification:** Notify the **National CISO**, **Platform Security Lead**, and **Independent Legal Oversight** within **15 minutes**.
4. **Forensic Root-Cause Reconstruction:** Restore the latest verified pre-incident backup into an air-gapped forensic sandbox (`infrastructure/dr/restore-sovereign-state.sh`) to pinpoint the exact tamper vector and compromised credential.
