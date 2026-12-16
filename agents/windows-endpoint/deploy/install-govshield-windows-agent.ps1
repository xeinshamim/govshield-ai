<#
.SYNOPSIS
    GovShield AI — GPO/SCCM/Intune Windows Endpoint Agent Deployer (ADR-009 Phase 2B).
.DESCRIPTION
    Configures and registers the strictly passive `GovShieldWinAgent` Windows Service
    with least-privilege `NT AUTHORITY\LocalService`, ACL-hardened mTLS/spool directories,
    and zero plaintext http:// ingestion endpoints. Supports clean `-Uninstall` rollback.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [switch]$Uninstall,

    [Parameter(Mandatory = $false)]
    [string]$TenantId,

    [Parameter(Mandatory = $false)]
    [string]$AgentId,

    [Parameter(Mandatory = $false)]
    [string]$IngestUrl,

    [Parameter(Mandatory = $false)]
    [string]$ClientCertPath = "C:\ProgramData\GovShield\Certs\client.crt",

    [Parameter(Mandatory = $false)]
    [string]$ClientKeyPath = "C:\ProgramData\GovShield\Certs\client.key",

    [Parameter(Mandatory = $false)]
    [string]$CaCertPath = "C:\ProgramData\GovShield\Certs\ca.crt",

    [Parameter(Mandatory = $false)]
    [string]$BinaryPath = "C:\Program Files\GovShield AI\Endpoint Agent\govshield-windows-agent-amd64.exe",

    [Parameter(Mandatory = $false)]
    [string]$FimRoots = "C:\Windows\System32\drivers\etc,C:\inetpub\wwwroot",

    [Parameter(Mandatory = $false)]
    [string]$SpoolDir = "C:\ProgramData\GovShield\Spool"
)

#Requires -RunAsAdministrator
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$ServiceName = "GovShieldWinAgent"
$ServiceDisplayName = "GovShield AI Passive Telemetry Collector"
$EnvRegPath = "HKLM:\SYSTEM\CurrentControlSet\Services\$ServiceName"

if ($Uninstall) {
    $existing = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
    if ($null -ne $existing) {
        if ($existing.Status -ne "Stopped") {
            Stop-Service -Name $ServiceName -Force
            $existing.WaitForStatus("Stopped", [TimeSpan]::FromSeconds(15))
        }
        & sc.exe delete $ServiceName | Out-Null
    }
    Write-Output "GovShieldWinAgent service uninstalled cleanly."
    exit 0
}

$UuidRegex = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$"
if ([string]::IsNullOrWhiteSpace($TenantId) -or $TenantId -notmatch $UuidRegex) {
    throw "Invalid or missing -TenantId: must be a valid RFC-4122 UUID."
}

if ([string]::IsNullOrWhiteSpace($AgentId) -or $AgentId -notmatch "^[a-zA-Z0-9._-]{4,128}$") {
    throw "Invalid or missing -AgentId: must match ^[a-zA-Z0-9._-]{4,128}$."
}

if ([string]::IsNullOrWhiteSpace($IngestUrl) -or $IngestUrl -notmatch "^https://[a-zA-Z0-9.-]+(:[0-9]+)?(/.*)?$") {
    throw "Invalid -IngestUrl: sovereign Windows collector requires strict https:// TLS 1.3 mTLS endpoint (http:// is forbidden)."
}

foreach ($requiredFile in @($BinaryPath, $ClientCertPath, $ClientKeyPath, $CaCertPath)) {
    if (-not (Test-Path -LiteralPath $requiredFile -PathType Leaf)) {
        throw "Required file missing: $requiredFile"
    }
}

New-Item -ItemType Directory -Path $SpoolDir -Force | Out-Null

# Lock down ProgramData spool and certificate directories to Administrators, SYSTEM, and LocalService.
$programDataRoot = Split-Path -Path $SpoolDir -Parent
& icacls.exe $programDataRoot /inheritance:r /grant "SYSTEM:(OI)(CI)F" /grant "Administrators:(OI)(CI)F" /grant "NT AUTHORITY\LocalService:(OI)(CI)M" | Out-Null

$existingSvc = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if ($null -eq $existingSvc) {
    New-Service `
        -Name $ServiceName `
        -BinaryPathName "`"$BinaryPath`"" `
        -DisplayName $ServiceDisplayName `
        -Description "Strictly passive read-only Sysmon/EVTX and SHA-256 FIM telemetry collector." `
        -StartupType Automatic | Out-Null
    & sc.exe config $ServiceName obj= "NT AUTHORITY\LocalService" | Out-Null
}

$serviceEnv = @(
    "GOVSHIELD_TENANT_ID=$TenantId",
    "GOVSHIELD_AGENT_ID=$AgentId",
    "GOVSHIELD_INGEST_URL=$IngestUrl",
    "GOVSHIELD_MTLS_CERT=$ClientCertPath",
    "GOVSHIELD_MTLS_KEY=$ClientKeyPath",
    "GOVSHIELD_MTLS_CA=$CaCertPath",
    "GOVSHIELD_FIM_ROOTS=$FimRoots",
    "GOVSHIELD_SPOOL_DIR=$SpoolDir"
)

if (-not (Test-Path -LiteralPath $EnvRegPath)) {
    throw "Service registry key not found: $EnvRegPath"
}
Set-ItemProperty -Path $EnvRegPath -Name "Environment" -Type MultiString -Value $serviceEnv

Restart-Service -Name $ServiceName -Force
Write-Output "GovShieldWinAgent configured and started for tenant $TenantId over $IngestUrl."
