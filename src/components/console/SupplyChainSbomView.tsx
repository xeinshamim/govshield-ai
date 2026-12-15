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
  LiveConsoleModuleProps,
  SbomScanFinding,
  SbomScanResult,
  scanSbomLive,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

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
      await createScoredVulnerability({
        tenantId,
        cveId: finding.cveId.startsWith('CVE-') ? finding.cveId : 'CVE-2026-0000',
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
      setActionMsg(`Persisted ${finding.osvId} (${finding.cveId}) into Phase 6 vulnerabilities SLA queue.`);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'লাইভ সাপ্লাই চেইন SBOM ও OSV.dev দুর্বলতা স্ক্যানার' : 'Live Supply Chain CycloneDX SBOM & OSV.dev Scanner'}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'প্রকৃত package.json বা কাস্টম CycloneDX/SPDX ম্যানিফেস্ট থেকে CycloneDX 1.5 SBOM তৈরি এবং api.osv.dev-এর সাথে CVE যাচাই।'
              : 'Generates real CycloneDX 1.5 SBOM from runtime package.json or pasted manifests and queries live OSV.dev advisories.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {result && (
            <button
              type="button"
              onClick={handleDownloadCycloneDx}
              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CycloneDX 1.5</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">{actionMsg}</div>
      )}

      {/* Scanner Controls */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setScanMode('SELF_PLATFORM')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                scanMode === 'SELF_PLATFORM' ? 'bg-cyan-600 text-white' : 'bg-[#0A0F1E] text-slate-300 border border-slate-700'
              }`}
            >
              Scan Live Runtime package.json
            </button>
            <button
              type="button"
              onClick={() => setScanMode('CUSTOM_MANIFEST')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                scanMode === 'CUSTOM_MANIFEST' ? 'bg-cyan-600 text-white' : 'bg-[#0A0F1E] text-slate-300 border border-slate-700'
              }`}
            >
              Paste package.json / CycloneDX / SPDX
            </button>
          </div>

          <button
            type="button"
            disabled={scanning}
            onClick={() => void handleRunSbomScan()}
            className="inline-flex items-center gap-1.5 rounded bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Querying OSV.dev...' : 'Run Live OSV.dev SBOM Scan'}</span>
          </button>
        </div>

        {scanMode === 'CUSTOM_MANIFEST' && (
          <textarea
            rows={6}
            value={customJson}
            onChange={(e) => setCustomJson(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0A0F1E] p-3 font-mono text-[11px] text-slate-200"
          />
        )}
      </div>

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
              <div className="text-slate-400">Components Inventoried</div>
              <div className="text-xl font-mono font-bold text-cyan-300 mt-1">{result.componentCount}</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
              <div className="text-slate-400">OSV.dev Findings</div>
              <div className="text-xl font-mono font-bold text-amber-300 mt-1">{result.vulnerabilityCount}</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
              <div className="text-slate-400">OSV Upstream Status</div>
              <div className="text-xl font-mono font-bold text-emerald-400 mt-1">{result.osvStatus}</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
              <div className="text-slate-400">SBOM SHA-256</div>
              <div className="text-xs font-mono text-slate-200 mt-2">{result.sbomDigestSha256.slice(0, 22)}...</div>
            </div>
          </div>

          {result.osvError && (
            <div className="rounded border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
              Upstream OSV Note: {result.osvError}
            </div>
          )}

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Matched Vulnerability Advisories ({result.findings.length})
            </h3>
            {result.findings.length === 0 ? (
              <div className="p-4 rounded bg-emerald-950/20 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Zero known OSV advisories matched the inspected dependency versions.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {result.findings.map((f) => (
                  <div key={`${f.osvId}-${f.packageName}`} className="p-3 rounded bg-[#0A0F1E] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                        <span className="font-mono font-bold text-rose-300">{f.osvId} ({f.cveId})</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[10px] text-amber-300">{f.severity}</span>
                      </div>
                      <div className="text-slate-200 mt-1">{f.packageName}@{f.installedVersion} → Fix: <code className="text-emerald-300">{f.fixedVersion}</code></div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{f.summary}</div>
                    </div>
                    <button
                      type="button"
                      disabled={savingId === f.osvId}
                      onClick={() => void handlePersistVuln(f)}
                      className="inline-flex items-center gap-1 rounded bg-cyan-600 hover:bg-cyan-500 px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{savingId === f.osvId ? 'Saving...' : 'Save to Vuln Ledger'}</span>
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
