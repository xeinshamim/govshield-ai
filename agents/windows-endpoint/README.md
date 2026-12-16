# GovShield AI — Windows Endpoint Telemetry Collector (`ADR-009` Phase 2B)

Strictly passive, read-only Windows endpoint collector written in zero-dependency Go (`windows/amd64` and `windows/arm64`) shipping canonical **OCSF `EventV0` (`0.1.0`)** telemetry batches over TLS 1.3 mutual-TLS (`services/ingest` `:8081`).

## Operational Safety Boundary

- **Passive Read-Only Monitoring Only:** Normalizes Windows Event Log XML (`Microsoft-Windows-Sysmon/Operational`, `Security`, `System`, `Microsoft-Windows-PowerShell/Operational`) and File Integrity Monitoring (SHA-256 baseline) without any autonomous host isolation, process termination, or registry modification primitives.
- **Sovereign Transport:** Enforces `https://` with TLS 1.3 minimum and hot-reloaded client X.509 certificates bound to tenant SANs (`urn:govshield:tenant:<tenant_id>`), backed by a bounded ring buffer and `10 MiB` JSONL disk spool.

## Configuration Environment Variables

- `GOVSHIELD_TENANT_ID`: Target tenant UUID
- `GOVSHIELD_AGENT_ID`: Registered agent identifier (`4-128` `[a-zA-Z0-9._-]`)
- `GOVSHIELD_INGEST_URL`: `https://<ingest-host>:8081/v0/ingest`
- `GOVSHIELD_MTLS_CERT`, `GOVSHIELD_MTLS_KEY`, `GOVSHIELD_MTLS_CA`, `GOVSHIELD_MTLS_SERVER_NAME`
- `GOVSHIELD_FIM_ROOTS`: Comma-separated watch paths (defaults on Windows to `C:\Windows\System32\drivers\etc,C:\inetpub\wwwroot`; set `none` to disable)
- `GOVSHIELD_WIN_CHANNELS`: Comma-separated Windows Event Log channels
- `GOVSHIELD_SPOOL_DIR`: Offline spool path (defaults on Windows to `C:\ProgramData\GovShield\Spool`)

## Build & Test

```bash
make test
make provenance
```

## Enterprise MSI Packaging & GPO Deployment (`deploy/`)

The `deploy/` directory provides enterprise-ready passive deployment templates:

- `deploy/sysmon-passive-config.xml` — Passive Sysmon 4.90 configuration collecting Event IDs `1`, `3`, `11`, and `22` aligned with `services/api/rules/gs-win-*.json`.
- `deploy/govshield-windows-agent.wxs` — WiX Toolset v4 MSI package installing the binary under `NT AUTHORITY\LocalService` (no `SYSTEM` privilege escalation).
- `deploy/install-govshield-windows-agent.ps1` — GPO/SCCM/Intune PowerShell installer enforcing UUID validation, strict `https://` mTLS ingestion URL, ACL-locked `C:\ProgramData\GovShield`, and `-Uninstall` rollback.

On a Windows build host (with WiX v4 and sovereign Authenticode signing credentials):

```powershell
# 1. Build reproducible Windows amd64 binary (via WSL/Go) and package MSI
wix build deploy\govshield-windows-agent.wxs -arch x64 -o govshield-windows-agent-amd64.msi
# 2. Sign binary & MSI with sovereign Authenticode certificate before distribution
signtool.exe sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 govshield-windows-agent-amd64.msi
# 3. Silent GPO/SCCM deployment & service registration
powershell.exe -ExecutionPolicy Bypass -File deploy\install-govshield-windows-agent.ps1 `
  -TenantId "<tenant-uuid>" `
  -AgentId "win-dc01.gov.bd" `
  -IngestUrl "https://ingest.govshield.local:8081/v0/ingest"
```

