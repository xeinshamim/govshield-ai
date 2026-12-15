# GovShield AI — Operational Runbooks

Standard operating procedures (SOPs) for SOC operators, incident responders, and system administrators running GovShield AI in national security and CII environments.

---

## Runbook 1: Critical Ransomware / Data Exfiltration Triage (Severity 1)

### Trigger
Alert flagged by Sigma Correlator: `RANSOMWARE_SUSPECTED_CANARY_TOUCHED` or `EXFILTRATION_ANOMALOUS_OUTBOUND`.

### Procedure
1. **Acknowledge Alert:**
   - In Enterprise SOC Console (`/console`), open the Alert Workbench and claim the incident.
2. **Review High-Fidelity Telemetry:**
   - Inspect raw process lineage, parent PID, executed command arguments, and network sockets.
3. **Execute 4-Eyes Containment:**
   - Select playbook: `AIRGAP_ISOLATE_ENDPOINT`.
   - Submit request: requires secondary approval from authorized SOC Lead or CISO in Dual-Control Approvals View.
   - Once approved, Linux Sentinel drops all non-management egress traffic via eBPF packet filter.
4. **Export Legal Forensic Dossier:**
   - Generate tamper-proof WORM dossier for Bangladesh Cyber Security Agency and Law Enforcement:
     ```bash
     govshield forensic export-dossier --case-number BCT-CSA-2026-0041 --format pdf,pcap
     ```

---

## Runbook 2: Four-Eyes Dual-Control Authorization

### Trigger
Any operator initiating high-impact disruptive operations (e.g. host network isolation, memory dump, firewall block rule deployment, or PQC key rotation).

### Procedure
1. Operator initiates request in Console or CLI:
   ```bash
   govshield soar execute --action "ISOLATE_HOST" --target "10.14.2.11" --reason "Active Cobalt Strike Beacon"
   ```
2. System registers state as `PENDING_APPROVAL` and computes SHA-256 action hash.
3. Notification dispatched to second authorized keyholder.
4. Approver reviews rationale in `/console` (Dual-Control View) and signs approval token.
5. Action executes; cryptographic receipt committed to `worm_audit_ledger`.

---

## Runbook 3: Emergency Key Rotation

### Trigger
Suspected compromise of service account credentials, JWT signing keys, or OIDC secrets.

### Procedure
1. Generate new sovereign keypair:
   ```bash
   govshield crypto rotate-keys --algorithm ML-DSA-65 --realm sovereign
   ```
2. Distribute public verification key to API gateway and ingress proxies.
3. Revoke previous session tokens in Redis cache:
   ```bash
   govshield session revoke-all --older-than "2026-12-13T12:00:00Z"
   ```
4. Verify all services rejoin with new key credentials.
