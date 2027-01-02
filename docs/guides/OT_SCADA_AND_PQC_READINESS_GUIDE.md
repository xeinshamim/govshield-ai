# GovShield AI — OT/SCADA Passive Safety & Post-Quantum Cryptography (PQC) Readiness Guide

> **Classification:** Critical National Infrastructure Security Architecture (Z2-SOC / Z3-Ingest)  
> **Target Audience:** Critical Infrastructure Security Engineers, ICS/OT Architects, Cryptographic Governance Leads  
> **Applicable Standards:** IEC 62443, NIST SP 800-82 Rev. 3, NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA)

---

## 1. Passive-Only OT/SCADA Monitoring Architecture

Protecting national power grids, water treatment plants, gas transmission networks, maritime terminals, and telecommunications hubs requires **safety-first monitoring**. An active network scan or malformed write packet on legacy PLCs/RTUs can trigger physical equipment trips or safety shutdowns.

GovShield AI enforces a **Passive-Only Default** across all OT/ICS telemetry modules:

```text
  [ICS / SCADA Network: PLCs, RTUs, HMIs (Modbus TCP / DNP3 / IEC 60870-5-104)]
                                     │
                 ┌───────────────────┴───────────────────┐
                 │  Hardware TAP / Switch SPAN Mirror /  │
                 │      Unidirectional Data Diode        │
                 └───────────────────┬───────────────────┘
                                     │ (Strictly One-Way RX)
                                     ▼
               [GovShield Passive OT Telemetry Sensor (Z3)]
                                     │
                                     ▼
               [GovShield API (Z2) — Passive Observation Store]
                                     │
   [Any Active Write / Isolate / PLC Command Request] ──► SERVER INTERLOCK: HTTP 403
```

### Server-Side HTTP 403 Write Interlock

- Every OT/SCADA route enforces an explicit server-side safety gate (`src/server/routers/ciiSecurityRoutes.ts`).
- Attempts to invoke active PLC writes, coil toggles, setpoint overrides, or automated OT network isolation are rejected immediately with `HTTP 403` (`OT_ACTIVE_CONTROL_BLOCKED`) and logged to the WORM audit ledger as a high-priority safety policy violation.
- Industrial control actions must be performed exclusively by qualified plant control engineers following physical safety interlocks and out-of-band operating procedures.

### Monitored Passive OT Signals

| Protocol | Passive Indicators Monitored | Safety Risk Detected |
| :--- | :--- | :--- |
| **Modbus TCP (502)** | Unauthorized function codes (`0x05`, `0x06`, `0x0F`, `0x10` writes from non-engineering IPs) | Rogue HMI / unauthorized register manipulation |
| **DNP3 (20000)** | Cold/warm restart commands, unsolicited outstation resets, master spoofing | Substation relay disruption attempts |
| **IEC 60870-5-104 (2404)** | Unexpected ASDU control direction commands outside maintenance windows | Grid telecontrol tampering |
| **S7comm / OPC UA** | PLC program block download/upload events, CPU STOP transitions | Firmware or ladder-logic modification |

---

## 2. Post-Quantum Cryptography (PQC) & HNDL Readiness Posture

Government ministries, financial clearing systems, and national defense networks hold classified and citizen records requiring **10–30+ year confidentiality**. Adversaries conducting **Harvest-Now, Decrypt-Later (HNDL)** collection threaten long-lived RSA-2048 and classical ECDH/ECDSA handshakes.

### Honest Implementation Boundary

- **Implemented Today:** Live TLS cipher/certificate inventory scanning, HNDL cryptographic asset risk classification, and migration readiness scoring mapped against **NIST FIPS 203 (ML-KEM)**, **FIPS 204 (ML-DSA)**, and **FIPS 205 (SLH-DSA)**.
- **On the Roadmap:** Automated hybrid ML-KEM + X25519 TLS transport rollout and ML-DSA artifact signing across endpoint agents once upstream OpenSSL/Go/BoringSSL FIPS-validated providers reach agency production approval.

### Cryptographic Inventory Risk Tiers

| Asset Class | Current Classical Primitive | HNDL Exposure | Target PQC Migration Standard |
| :--- | :--- | :---: | :--- |
| **Inter-Zone mTLS (Z2–Z4)** | TLS 1.3 (X25519 + AES-256-GCM) | **HIGH** (long-lived classified streams) | Hybrid `X25519MLKEM768` (FIPS 203) |
| **Forensic Dossier Signatures** | Ed25519 / RSA-4096 | **MEDIUM** (long-term legal validity) | Hybrid `Ed25519 + ML-DSA-65` (FIPS 204) |
| **Offline License & Release Signing** | Ed25519 + Cosign | **MEDIUM** | Dual-signature `Ed25519 + SLH-DSA` (FIPS 205) |
| **Database & WORM Encryption at Rest** | AES-256-GCM + SHA-256 | **LOW** (Grover-resistant 256-bit) | Retain AES-256-GCM & SHA-256/SHA-384 |

---

## 3. Satellite & Maritime Critical Infrastructure Telemetry

The Satellite & Maritime CII module (`src/components/console/SatelliteMaritimeView.tsx`) provides:

- **Geostationary Orbital Look-Angle Geometry:** Deterministic azimuth, elevation, and slant-range calculations for ground station antennas based on verified orbital parameters.
- **Passive AIS / Maritime & Link Health Observation:** Passive correlation of ground-segment cyber telemetry and link availability alerts — making **zero** claims of live satellite RF command-and-control authority.

---

## 4. Operational Readiness Checklist

- [ ] Confirm physical TAP or unidirectional data diode sits between OT switches and Z3 sensors (verify TX fiber disconnected on passive optical TAPs).
- [ ] Run automated test confirming `POST` active OT control attempts return `HTTP 403`.
- [ ] Run quarterly PQC cryptographic inventory scan across all external portals and internal Z2–Z4 TLS endpoints.
- [ ] Prioritize HNDL migration for any endpoint still serving TLS 1.2 RSA key exchange or SHA-1/RSA-2048 certificates.
