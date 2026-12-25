import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { appendAuditEvent } from '../../lib/foundationStore';
import { sanitizeFirestoreId } from '../../lib/registryStore';
import { createScoredVulnerability } from '../../lib/threatVulnStore';
import {
  SYNTHETIC_CVE_PLACEHOLDER_REGEX,
  VULNERABILITY_ADVISORY_ID_REGEX,
} from '../../shared/threatVulnSchema';
import {
  LiveConsoleModuleProps,
  SbomScanFinding,
  SbomScanResult,
  scanSbomLive,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  ErrorState,
  MetricTile,
  SeverityBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

function mapOsvSeverity(raw: string): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO' {
  const upper = raw.toUpperCase();
  if (upper.includes('CRIT')) return 'CRITICAL';
  if (upper.includes('HIGH')) return 'HIGH';
  if (upper.includes('MED')) return 'MEDIUM';
  if (upper.includes('LOW')) return 'LOW';
  return 'INFO';
}

export const SupplyChainSbomView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [scanMode, setScanMode] = useState<'SELF_PLATFORM' | 'CUSTOM_MANIFEST'>('SELF_PLATFORM');
  const [customJson, setCustomJson] = useState(
    JSON.stringify(
      {
        name: 'sample-service',
        dependencies: {
          lodash: '4.17.20',
          express: '4.18.2',
          axios: '0.21.1',
        },
      },
      null,
      2,
    ),
  );
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<SbomScanResult | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const handleRunSbomScan = async () => {
    setScanning(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await scanSbomLive({
        mode: scanMode,
        manifestJson: scanMode === 'CUSTOM_MANIFEST' ? customJson : undefined,
      });
      setResult(res);
      if (tenantId) {
        await appendAuditEvent({
          tenantId,
          actorRole,
          action: 'supply_chain.sbom_osv_scanned',
          targetType: 'sbom_manifest',
          targetId: res.projectName,
          decision: 'ALLOW',
          summary: `Scanned ${res.componentCount} components (${res.formatDetected}) via OSV.dev [${res.osvStatus}]: ${res.vulnerabilityCount} advisory findings, sha256=${res.sbomDigestSha256.slice(0, 14)}`,
          correlationId: res.correlationId,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SBOM OSV.dev scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleDownloadCycloneDx = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result.cyclonedxBom, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.projectName}-cyclonedx-1.5.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePersistVuln = async (finding: SbomScanFinding) => {
    if (!tenantId) return;
    setSavingId(finding.osvId);
    setErrorMsg(null);
    try {
      const candidateIds = [finding.cveId, finding.osvId]
        .map((id) => (id || '').trim().toUpperCase())
        .filter(Boolean);
      const validAdvisoryId = candidateIds.find(
        (id) => VULNERABILITY_ADVISORY_ID_REGEX.test(id) && !SYNTHETIC_CVE_PLACEHOLDER_REGEX.test(id),
      );
      if (!validAdvisoryId) {
        setErrorMsg(
          `Cannot persist finding for ${finding.packageName}: no valid CVE/GHSA/OSV/PYSEC/RUSTSEC/GO/CWE identifier found (got CVE="${finding.cveId || 'none'}", OSV="${finding.osvId || 'none'}"). Synthetic CVE placeholders are prohibited.`,
        );
        return;
      }
      await createScoredVulnerability({
        tenantId,
        cveId: validAdvisoryId,
        titleEn: `[${finding.packageName}@${finding.installedVersion}] ${finding.summary}`,
        affectedProduct: `${finding.packageName} ${finding.installedVersion} (${finding.ecosystem})`,
        assetId: sanitizeFirestoreId(result?.projectName || 'runtime', 'sbom'),
        assetIdentifier: `${result?.projectName || 'platform'} (${finding.packageName})`,
        assetCriticality: 'HIGH',
        cvssTenths: finding.cvssTenths,
        epssPercentile: 40,
        kevListed: false,
        internetExposed: true,
        discoverySource: 'SBOM_CORRELATION',
        authorizationGrantId: '',
        remediationNotes: `OSV ID ${finding.osvId} — Upgrade ${finding.packageName} to fixed version: ${finding.fixedVersion}`,
        actorRole,
      });
      setActionMsg(`Persisted ${validAdvisoryId} (OSV ${finding.osvId}) into Phase 6 vulnerabilities SLA queue.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save vulnerability.');
    } finally {
      setSavingId(null);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Supply Chain SBOM & OSV.dev Scanner"
        titleBn="SBOM ও OSV.dev স্ক্যানারের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'লাইভ সাপ্লাই চেইন SBOM ও OSV.dev দুর্বলতা স্ক্যানার' : 'Live Supply Chain CycloneDX SBOM & OSV.dev Scanner'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'প্রকৃত package.json বা কাস্টম CycloneDX/SPDX ম্যানিফেস্ট থেকে CycloneDX 1.5 SBOM তৈরি এবং api.osv.dev-এর সাথে CVE যাচাই।'
              : 'Generates real CycloneDX 1.5 SBOM from runtime package.json or pasted manifests and queries live OSV.dev advisories.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {result && (
            <button
              type="button"
              onClick={handleDownloadCycloneDx}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? 'CycloneDX 1.5 এক্সপোর্ট' : 'Export CycloneDX 1.5'}</span>
            </button>
          )}
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'সাপ্লাই চেইন ও SBOM অডিট প্রক্রিয়া' : 'CycloneDX 1.5 & OSV.dev Verification Flow'}
        description={
          bn
            ? 'রানটাইম নির্ভরতা অথবা কাস্টম ম্যানিফেস্ট স্ক্যান করে SHA-256 প্রমাণিত SBOM তৈরি করুন এবং শনাক্তকৃত CVE সরাসরি দুর্বলতা SLA কিউতে সংরক্ষণ করুন।'
            : 'Scan live runtime dependencies or custom CycloneDX/SPDX manifests against OSV.dev, then persist matched advisories into the SLA remediation queue.'
        }
        steps={
          bn
            ? ['ম্যানিফেস্ট নির্বাচন', 'OSV.dev স্ক্যান চালান', 'CVE লেজারে সংরক্ষণ']
            : ['Choose Manifest Mode', 'Run OSV.dev Query', 'Save Advisories to SLA']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'SBOM স্ক্যান ত্রুটি' : 'SBOM Scanner Error'}
          message={errorMsg}
        />
      )}
      {actionMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)] font-medium"
        >
          {actionMsg}
        </div>
      )}

      {/* Scanner Controls */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setScanMode('SELF_PLATFORM')}
              className={`min-h-[36px] px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                scanMode === 'SELF_PLATFORM'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? 'লাইভ রানটাইম package.json স্ক্যান' : 'Scan Live Runtime package.json'}
            </button>
            <button
              type="button"
              onClick={() => setScanMode('CUSTOM_MANIFEST')}
              className={`min-h-[36px] px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                scanMode === 'CUSTOM_MANIFEST'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? 'কাস্টম package.json / CycloneDX পেস্ট' : 'Paste package.json / CycloneDX / SPDX'}
            </button>
          </div>

          <button
            type="button"
            disabled={scanning}
            onClick={() => void handleRunSbomScan()}
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {scanning
                ? bn ? 'OSV.dev যাচাই চলছে...' : 'Querying OSV.dev...'
                : bn ? 'লাইভ OSV.dev SBOM স্ক্যান চালান' : 'Run Live OSV.dev SBOM Scan'}
            </span>
          </button>
        </div>

        {scanMode === 'CUSTOM_MANIFEST' && (
          <div className="space-y-1.5">
            <label htmlFor="sbom-custom-json" className="block text-xs font-medium text-[var(--text-secondary)]">
              {bn ? 'কাস্টম ম্যানিফেস্ট JSON' : 'Custom Manifest JSON'}
            </label>
            <textarea
              id="sbom-custom-json"
              rows={6}
              value={customJson}
              onChange={(e) => setCustomJson(e.target.value)}
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 font-mono text-[11px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile
              label={bn ? 'ইনভেন্টরিকৃত কম্পোনেন্ট' : 'Components Inventoried'}
              value={result.componentCount}
              sourceLabel={result.formatDetected}
              tone="info"
            />
            <MetricTile
              label={bn ? 'OSV.dev ফাইন্ডিংস' : 'OSV.dev Findings'}
              value={result.vulnerabilityCount}
              sourceLabel="api.osv.dev"
              tone={result.vulnerabilityCount > 0 ? 'warning' : 'nominal'}
            />
            <MetricTile
              label={bn ? 'OSV আপস্ট্রিম অবস্থা' : 'OSV Upstream Status'}
              value={result.osvStatus}
              sourceLabel="Live HTTP Check"
              tone={result.osvStatus === 'CONNECTED' ? 'nominal' : 'warning'}
            />
            <MetricTile
              label="SBOM SHA-256"
              value={`${result.sbomDigestSha256.slice(0, 14)}…`}
              sourceLabel="CycloneDX 1.5"
              tone="neutral"
            />
          </div>

          {result.osvError && (
            <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning)]">
              Upstream OSV Note: {result.osvError}
            </div>
          )}

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {bn
                ? `শনাক্তকৃত দুর্বলতা অ্যাডভাইজরি (${result.findings.length})`
                : `Matched Vulnerability Advisories (${result.findings.length})`}
            </h3>
            {result.findings.length === 0 ? (
              <div className="p-4 rounded-lg bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-xs text-[var(--status-success)] flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {bn
                    ? 'পরীক্ষিত ডিপেন্ডেন্সি ভার্সনে কোনো পরিচিত OSV অ্যাডভাইজরি পাওয়া যায়নি।'
                    : 'Zero known OSV advisories matched the inspected dependency versions.'}
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {result.findings.map((f) => (
                  <div
                    key={`${f.osvId}-${f.packageName}`}
                    className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <ShieldAlert className="w-3.5 h-3.5 text-[var(--status-danger)]" aria-hidden="true" />
                        <span className="font-mono font-bold text-[var(--status-danger)]">
                          {f.osvId} ({f.cveId})
                        </span>
                        <SeverityBadge level={mapOsvSeverity(f.severity)} bn={bn} />
                      </div>
                      <div className="text-[var(--text-primary)]">
                        {f.packageName}@{f.installedVersion} → Fix:{' '}
                        <code className="font-mono text-[var(--status-success)] font-semibold">{f.fixedVersion}</code>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">{f.summary}</div>
                    </div>
                    <button
                      type="button"
                      disabled={savingId === f.osvId}
                      onClick={() => void handlePersistVuln(f)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors shrink-0"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {savingId === f.osvId
                          ? bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'
                          : bn ? 'দুর্বলতা লেজারে সেভ' : 'Save to Vuln Ledger'}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

