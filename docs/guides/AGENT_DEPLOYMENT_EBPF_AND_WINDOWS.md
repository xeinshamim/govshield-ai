# GovShield AI — Endpoint Agent Deployment Guide (Linux eBPF & Windows Passive Collector)

> **Classification:** Infrastructure & Endpoint Engineering Guide (Z3-Ingest)  
> **Target Audience:** Infrastructure Engineers, Linux/Windows System Administrators, SOC Engineers  
> **Source Modules:** `agents/linux-ebpf/` (Go + CO-RE eBPF) and `agents/windows-passive/` (Go Passive Event Log / Sysmon Collector)

---

## 1. Design Philosophy & Resource Budgets

GovShield AI endpoint collectors are engineered for **high-assurance government servers, banking core nodes, and regulated workstations** where stability and minimal resource footprint are mandatory.

| Property | Linux eBPF Agent (`agents/linux-ebpf`) | Windows Passive Collector (`agents/windows-passive`) |
| :--- | :--- | :--- |
| **Runtime Language** | Go (static binary) + CO-RE eBPF (C/BPF) | Go (native Windows service) |
| **Collection Mode** | Kernel tracepoints (`execve`, `openat`, `connect`, FIM) | Passive Event Log & Sysmon XML subscription (Read-Only) |
| **Remote Command Execution** | **Disabled by design** (telemetry-only boundary) | **Disabled by design** (telemetry-only boundary) |
| **Transport Security** | Mutual TLS (mTLS 1.3) + per-agent X.509 certificate | Mutual TLS (mTLS 1.3) + per-agent X.509 certificate |
| **Disconnect Resilience** | Bounded local disk ring-buffer (store-and-forward) | Bounded local disk ring-buffer (store-and-forward) |
| **Target CPU Overhead** | `< 2%` sustained on reference server profile | `< 2%` sustained on reference Windows server profile |
| **Target RAM Footprint** | `< 100 MB` RSS (bounded ring buffer) | `< 100 MB` RSS (bounded ring buffer) |

> **Engineering Note:** The CPU/RAM figures above are formal engineering design targets validated per staging hardware profile prior to production rollout.

---

## 2. Linux eBPF Agent Deployment (`Ubuntu 22.04+/24.04`, `RHEL 8/9`)

### Prerequisites

- Linux kernel `5.8+` with `CONFIG_DEBUG_INFO_BTF=y` (required for CO-RE portable eBPF bytecode).
- Verify BTF availability before installation:

```bash
ls -la /sys/kernel/btf/vmlinux
uname -r
```

- Network egress permitted **only** to the internal Z3 Ingest Gateway (`TCP/8443`, mTLS).

### Step 1: Verify Signed Binary & Checksum

```bash
# Verify SHA-256 checksum from offline release bundle
sha256sum -c govshield-agent-linux-amd64.sha256

# Verify Cosign signature using institutional public key (works air-gapped)
cosign verify-blob \
  --key /etc/govshield/release-signing.pub \
  --signature govshield-agent-linux-amd64.sig \
  govshield-agent-linux-amd64
```

### Step 2: Provision Configuration & mTLS Material

Place the agent configuration in `/etc/govshield/agent.yaml` with `0600` permissions owned by `govshield-agent`:

```yaml
agent:
  tenant_id: "agency-finance-01"
  environment: "production"
  hostname_override: ""

ingest:
  endpoint: "https://ingest-z3.agency.gov.bd:8443/v1/events/batch"
  mtls:
    ca_cert_path: "/etc/govshield/certs/ca.crt"
    client_cert_path: "/etc/govshield/certs/agent.crt"
    client_key_path: "/etc/govshield/certs/agent.key"
  flush_interval_ms: 1000
  max_batch_size: 256

buffer:
  directory: "/var/lib/govshield/ringbuffer"
  max_disk_mb: 256
  drop_policy: "oldest"

collectors:
  ebpf_process_exec: true
  ebpf_network_connect: true
  fim_watched_paths:
    - "/etc/passwd"
    - "/etc/shadow"
    - "/etc/ssh/sshd_config"
    - "/etc/sudoers"
    - "/var/www/html"
```

### Step 3: Systemd Hardened Service Unit

Install `/etc/systemd/system/govshield-agent.service` with strict Linux capability scoping (only `CAP_BPF`, `CAP_PERFMON`, and `CAP_DAC_READ_SEARCH` for FIM — never unconstrained root shell):

```ini
[Unit]
Description=GovShield AI Sovereign Linux eBPF Telemetry Agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=govshield-agent
Group=govshield-agent
ExecStart=/usr/local/bin/govshield-agent --config /etc/govshield/agent.yaml
Restart=on-failure
RestartSec=5s
AmbientCapabilities=CAP_BPF CAP_PERFMON CAP_DAC_READ_SEARCH
CapabilityBoundingSet=CAP_BPF CAP_PERFMON CAP_DAC_READ_SEARCH
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/govshield/ringbuffer
MemoryMax=128M
CPUQuota=10%

[Install]
WantedBy=multi-user.target
```

Enable and verify:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now govshield-agent
sudo systemctl status govshield-agent --no-pager
sudo journalctl -u govshield-agent -n 50 --no-pager
```

---

## 3. Windows Passive Collector Deployment (`Windows Server 2019/2022`, `Windows 11`)

The Windows collector subscribes passively to **Microsoft-Windows-Sysmon/Operational**, **Security**, and **PowerShell/Operational** event channels, parses XML securely (hardened via native Go fuzz suites in `agents/windows-passive/`), normalizes records into OCSF 1.1, and ships batches over mTLS.

### Step 1: Verify Sysmon Installation

```powershell
# Confirm Sysmon64 service is running
Get-Service -Name Sysmon64

# Verify Sysmon operational channel is active
wevtutil gl Microsoft-Windows-Sysmon/Operational
```

### Step 2: Install & Register Service (PowerShell Administrator)

```powershell
# 1. Verify binary SHA-256 hash against signed manifest
Get-FileHash -Algorithm SHA256 C:\Temp\govshield-windows-agent.exe

# 2. Create restricted service directory
New-Item -ItemType Directory -Force -Path "C:\ProgramData\GovShield\certs"
New-Item -ItemType Directory -Force -Path "C:\ProgramData\GovShield\buffer"
Copy-Item C:\Temp\govshield-windows-agent.exe "C:\Program Files\GovShield\govshield-agent.exe"

# 3. Restrict ACLs on private key directory (SYSTEM and Administrators only)
icacls "C:\ProgramData\GovShield\certs" /inheritance:r /grant:r "SYSTEM:(OI)(CI)F" "Administrators:(OI)(CI)F"

# 4. Register and start Windows service
sc.exe create GovShieldAgent binPath= "`"C:\Program Files\GovShield\govshield-agent.exe`" --config C:\ProgramData\GovShield\agent.yaml" start= auto
sc.exe failure GovShieldAgent reset= 86400 actions= restart/5000/restart/15000/restart/30000
Start-Service GovShieldAgent
Get-Service GovShieldAgent
```

---

## 4. Certificate Rotation & Revocation

1. **Automated Renewal Window:** Rotate agent mTLS certificates at 70% of certificate lifetime (recommended leaf TTL: 30–90 days) via internal PKI / HashiCorp Vault PKI engine.
2. **Compromised Host Revocation:** Immediately revoke the host certificate in the Device Registry (`/api/v1/devices/:id/revoke`) and push CRL/OCSP updates to the Z3 Ingest Gateway. Revoked agents receive `TLS alert: bad_certificate` and cannot submit further telemetry.
3. **Quarantine Verification:** Schema-invalid or malformed events fail closed into the Z3 quarantine counter and never enter downstream SOC alert pipelines.

---

## 5. Troubleshooting Common Agent Issues

| Symptom | Likely Cause | Diagnostic Command & Resolution |
| :--- | :--- | :--- |
| `BTF load failed: no such file` | Older Linux kernel without BTF enabled | Upgrade kernel to `5.8+` with `CONFIG_DEBUG_INFO_BTF=y` |
| `x509: certificate signed by unknown authority` | Missing internal root/intermediate CA bundle | Verify `ca_cert_path` contains full PEM chain |
| Ring buffer growing on disk | Z3 Ingest Gateway unreachable or firewall blocking `TCP/8443` | Test TLS handshake with `openssl s_client -connect ingest-z3:8443 -cert agent.crt -key agent.key -CAfile ca.crt` |
| Windows Sysmon events missing | Sysmon channel disabled or service account lacks `Event Log Readers` group | Add service account to local `Event Log Readers` group and restart service |
