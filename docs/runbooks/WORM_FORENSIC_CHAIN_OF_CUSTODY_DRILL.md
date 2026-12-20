# GovShield AI — WORM Digital Forensics & Chain-of-Custody Verification Drill (Phase 11)

- **Classification:** L5 Highly Restricted — Digital Forensics & Legal Evidence Unit
- **Owner:** Lead Digital Forensics Investigator
- **Cadence:** Monthly Integrity Verification Drill + Pre-Release Gate

## 1. Evidence Preservation Invariants
1. Raw forensic artifacts (memory dumps, disk images, PCAPs, host logs) MUST NEVER be stored in PostgreSQL transactional columns; they reside exclusively in MinIO S3 Object Lock (`COMPLIANCE` / `GOVERNANCE` WORM retention) via `src/server/storage/wormObjectStore.ts`.
2. Every evidence acquisition computes a SHA-256 content digest at ingest time and appends an immutable entry to the custody hash chain (`evidence_vault_records` / `audit_logs` protected by `trg_audit_logs_immutable`).
3. Every custody handover (acquire, verify, analyze, export court dossier) logs actor UID, role, timestamp, previous hash, and computed entry hash.

## 2. Monthly Verification Drill Procedure
1. **Select Sample Case:** Pick 1 active L4/L5 case and 1 archived legal-hold case from the Forensic Dossier view.
2. **Verify Object Lock & Digest:**
   - Retrieve stored object metadata (`sha256_hash`, `object_storage_ref`, `legal_hold`).
   - Re-stream artifact bytes from MinIO WORM storage and confirm `sha256(bytes) === sha256_hash`.
   - Attempt a non-privileged overwrite/delete on a test WORM object and verify MinIO rejects it (`AccessDenied` / Object Lock active).
3. **Verify Database Immutability Trigger:**
   - Confirm `verify_audit_worm_chain()` returns 0 invalid rows in PostgreSQL.
   - Confirm `govshield_runtime` cannot execute `UPDATE` or `DELETE` on `audit_logs` or `soc.ai_kill_switch_audit` (SQLSTATE `42501`).
4. **Export Sealed Dossier:**
   - Generate a signed forensic export package and verify manifest SHA-256 signature.
   - Record drill outcome (`PASS` / `FAIL`), measured duration, and operator sign-off in the Compliance Evidence Ledger.

## 3. Tamper Detection Escalation
If ANY SHA-256 mismatch or chain discontinuity is detected:
- Declare **SEV-1 Integrity Incident** immediately.
- Freeze evidence exports and snapshot affected MinIO bucket and PostgreSQL WAL segments for offline forensic review.
- Notify National CISO and Independent Legal Oversight within 15 minutes.
