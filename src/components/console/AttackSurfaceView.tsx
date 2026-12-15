import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { DigitalAssetRecord, listDigitalAssets, sanitizeFirestoreId } from '../../lib/registryStore';
import {
  createScoredVulnerability,
  listVulnerabilityFindings,
  updateVulnerabilityWorkflow,
  VulnerabilityFindingRecord,
} from '../../lib/threatVulnStore';
import {
  inspectTargetSurfaceLive,
  LiveConsoleModuleProps,
  SurfaceInspectionResult,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const AttackSurfaceView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [vulns, setVulns] = useState<VulnerabilityFindingRecord[]>([]);
  const [targetDomain, setTargetDomain] = useState('google.com');
  const [probeResult, setProbeResult] = useState<SurfaceInspectionResult | null>(null);
  const [probing, setProbing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savingFinding, setSavingFinding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadAsmData = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    try {
      const [assetList, vulnList] = await Promise.all([
        listDigitalAssets(tid),
        listVulnerabilityFindings(tid),
      ]);
      setAssets(assetList);
      setVulns(vulnList);
      if (assetList.length > 0 && targetDomain === 'google.com') {
        const domainCandidate = assetList[0].canonicalIdentifier;
        if (domainCandidate.includes('.')) {
          setTargetDomain(domainCandidate);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load ASM inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAsmData(tenantId);
  }, [tenantId]);

  const handleRunLiveProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    setProbing(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await inspectTargetSurfaceLive({
        target: targetDomain,
        checkType: 'TLS_CERT',
      });
      setProbeResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live TLS/HTTP surface scan failed.');
    } finally {
      setProbing(false);
    }
  };

  const handlePersistProbeFinding = async (titleEn: string, cveId: string, cvssTenths: number) => {
    if (!tenantId || !probeResult) return;
    setSavingFinding(true);
    setErrorMsg(null);
    try {
      const matchedAsset = assets.find((a) =>
        a.canonicalIdentifier.toLowerCase().includes(probeResult.hostname.toLowerCase()),
      );
      const res = await createScoredVulnerability({
        tenantId,
        cveId,
        titleEn,
        affectedProduct: `${probeResult.tls.protocol} / ${probeResult.http?.contentType || 'Edge TLS'}`,
        assetId: matchedAsset?.id || sanitizeFirestoreId(probeResult.hostname, 'asm'),
        assetIdentifier: probeResult.hostname,
        assetCriticality: 'HIGH',
        cvssTenths,
        epssPercentile: 25,
        kevListed: false,
        internetExposed: true,
        discoverySource: 'PASSIVE_ADVISORY',
        authorizationGrantId: '',
        remediationNotes: `Detected live by ASM Probe (${probeResult.checkedAt}) · TLS=${probeResult.tls.protocol} · Cipher=${probeResult.tls.cipherName}`,
        actorRole,
      });
      await loadAsmData(tenantId);
      setActionMsg(`Persisted ${cveId} (${res.priorityTier}) to Firestore vulnerabilities ledger.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record vulnerability finding.');
    } finally {
      setSavingFinding(false);
    }
  };

  const handleMarkRemediated = async (vuln: VulnerabilityFindingRecord) => {
    if (!tenantId) return;
    try {
      await updateVulnerabilityWorkflow({
        tenantId,
        vuln,
        nextStatus: 'PATCH_VERIFIED',
        remediationNotes: 'Verified hardened in ASM Surface Workbench',
        actorRole,
      });
      await loadAsmData(tenantId);
      setActionMsg(`Marked ${vuln.cveId} as PATCH_VERIFIED.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update vulnerability.');
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Live Attack Surface Management"
        titleBn="লাইভ অ্যাটাক সারফেস স্ক্যানারের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  const filteredVulns = vulns.filter(
    (v) =>
      v.cveId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.assetIdentifier.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.titleEn.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'লাইভ অ্যাটাক সারফেস (TLS/HTTP হেডার ও CVE স্ক্যানার)' : 'Live Attack Surface Scanner (DNS · TLS · Security Headers)'}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'SSRF-সুরক্ষিত লাইভ TLS সার্টিফিকেট, HTTP সিকিউরিটি হেডার প্রোব এবং ফায়ারস্টোর vulnerabilities ট্র্যাকার।'
              : 'SSRF-guarded live TLS certificate inspection, HTTP security header posture check, and persistent Firestore CVE/SLA ledger.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAsmData(tenantId)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">{actionMsg}</div>
      )}

      {/* Live Surface Probe Form */}
      <form onSubmit={(e) => void handleRunLiveProbe(e)} className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={targetDomain}
            onChange={(e) => setTargetDomain(e.target.value)}
            placeholder="e.g. google.com or portal.gov.bd"
            className="flex-1 rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-xs font-mono text-slate-100"
          />
          {assets.length > 0 && (
            <select
              onChange={(e) => e.target.value && setTargetDomain(e.target.value)}
              defaultValue=""
              className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-xs text-slate-200"
            >
              <option value="">Pick Registered Asset...</option>
              {assets.map((a) => (
                <option key={a.id} value={a.canonicalIdentifier}>
                  {a.canonicalIdentifier}
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            disabled={probing}
            className="rounded bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-50"
          >
            {probing ? 'Probing Live Target...' : bn ? 'লাইভ TLS ও হেডার স্ক্যান' : 'Run Live TLS & Header Probe'}
          </button>
        </div>

        {probeResult && (
          <div className="rounded border border-cyan-500/30 bg-[#0A0F1E] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="font-mono text-cyan-300 font-bold">
                {probeResult.hostname} · IPs: {probeResult.dns.ipv4.join(', ') || probeResult.dns.ipv6.join(', ')}
              </div>
              <span className="font-mono text-slate-400">
                TLS: {probeResult.tls.protocol} ({probeResult.tls.cipherName}) · HTTP {probeResult.http?.statusCode ?? 'N/A'} ({probeResult.http?.latencyMs ?? 0}ms)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="text-slate-400 font-semibold">X.509 Certificate Posture</div>
                <div>Issuer: <span className="text-slate-200">{probeResult.tls.issuerCn}</span></div>
                <div>
                  Valid Remaining:{' '}
                  <span className={probeResult.tls.daysRemaining !== null && probeResult.tls.daysRemaining < 14 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                    {probeResult.tls.daysRemaining ?? 'N/A'} days
                  </span>{' '}
                  · Trusted: {String(probeResult.tls.authorized)}
                </div>
                <div className="font-mono text-[10px] text-slate-500">FP256: {probeResult.tls.fingerprint256.slice(0, 32)}...</div>
              </div>

              {probeResult.http && (
                <div className="space-y-1">
                  <div className="text-slate-400 font-semibold">HTTP Security Headers</div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {Object.entries(probeResult.http.securityHeaders).map(([hdr, ok]) => (
                      <span
                        key={hdr}
                        className={`px-2 py-0.5 rounded border ${
                          ok ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                        }`}
                      >
                        {hdr}: {ok ? 'SET' : 'MISSING'}
                      </span>
                    ))}
                  </div>
                  {(!probeResult.http.securityHeaders.hsts || !probeResult.http.securityHeaders.csp) && (
                    <button
                      type="button"
                      disabled={savingFinding}
                      onClick={() =>
                        void handlePersistProbeFinding(
                          `Missing HTTP Security Headers (HSTS=${probeResult.http?.securityHeaders.hsts}, CSP=${probeResult.http?.securityHeaders.csp}) on ${probeResult.hostname}`,
                          'CVE-2026-ASM-HDR',
                          64,
                        )
                      }
                      className="mt-2 inline-flex items-center gap-1 rounded bg-amber-600/80 hover:bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Log Finding to Vulnerability SLA Ledger</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </form>

      {/* Persisted Tenant Vulnerabilities */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              {bn ? `নথিভুক্ত দুর্বলতা লেজার (${filteredVulns.length})` : `Tenant Vulnerability Ledger (${filteredVulns.length})`}
            </h3>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter CVE or Asset..."
              className="rounded border border-slate-700 bg-[#0A0F1E] pl-8 pr-3 py-1 text-xs text-slate-200"
            />
          </div>
        </div>

        {filteredVulns.length === 0 ? (
          <div className="p-4 text-xs text-slate-400 border border-dashed border-slate-800 rounded">
            No vulnerabilities persisted yet. Run a live surface probe above or add CVEs via Phase 6 / Supply Chain SBOM scanner.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredVulns.map((v) => (
              <div key={v.id} className="p-3.5 rounded bg-[#0A0F1E] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-cyan-300">{v.cveId}</span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-[10px]">
                      Risk {v.riskScore}/100 ({v.priorityTier})
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{v.status}</span>
                  </div>
                  <div className="font-semibold text-slate-200 mt-1">{v.titleEn}</div>
                  <div className="text-[11px] text-slate-400">
                    Target: {v.assetIdentifier} · Product: {v.affectedProduct}
                  </div>
                </div>

                {v.status === 'OPEN' || v.status === 'TRIAGED' || v.status === 'IN_REMEDIATION' ? (
                  <button
                    type="button"
                    onClick={() => void handleMarkRemediated(v)}
                    className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Mark Remediated
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
                    <Lock className="w-3.5 h-3.5" />
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {v.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
