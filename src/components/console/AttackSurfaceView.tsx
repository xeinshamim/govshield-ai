import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Lock,
  Plus,
  RefreshCw,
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
import {
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingSkeleton,
  StatusBadge,
} from '../ui/PlatformPrimitives';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'লাইভ অ্যাটাক সারফেস (TLS/HTTP হেডার ও CVE স্ক্যানার)' : 'Live Attack Surface Scanner (DNS · TLS · Security Headers)'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'SSRF-সুরক্ষিত লাইভ TLS সার্টিফিকেট, HTTP সিকিউরিটি হেডার প্রোব এবং ফায়ারস্টোর vulnerabilities ট্র্যাকার।'
              : 'SSRF-guarded live TLS certificate inspection, HTTP security header posture check, and persistent Firestore CVE/SLA ledger.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAsmData(tenantId)}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'ASM স্ক্যান ত্রুটি' : 'Attack Surface Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় চেষ্টা' : 'Retry'}
          onRetry={() => void loadAsmData(tenantId)}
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

      {/* Live Surface Probe Form */}
      <form
        onSubmit={(e) => void handleRunLiveProbe(e)}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            aria-label={bn ? 'টার্গেট ডোমেইন' : 'Target hostname or domain'}
            type="text"
            value={targetDomain}
            onChange={(e) => setTargetDomain(e.target.value)}
            placeholder="e.g. portal.gov.bd"
            className="flex-1 min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {assets.length > 0 && (
            <select
              aria-label={bn ? 'নিবন্ধিত অ্যাসেট নির্বাচন' : 'Pick registered asset'}
              onChange={(e) => e.target.value && setTargetDomain(e.target.value)}
              defaultValue=""
              className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="">{bn ? 'নিবন্ধিত অ্যাসেট নির্বাচন...' : 'Pick Registered Asset...'}</option>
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
            className="min-h-[38px] rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors"
          >
            {probing ? 'Probing Live Target...' : bn ? 'লাইভ TLS ও হেডার স্ক্যান' : 'Run Live TLS & Header Probe'}
          </button>
        </div>

        {probeResult && (
          <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
              <div className="font-mono text-[var(--accent-primary)] font-bold">
                {probeResult.hostname} · IPs: {probeResult.dns.ipv4.join(', ') || probeResult.dns.ipv6.join(', ')}
              </div>
              <span className="font-mono text-[var(--text-muted)]">
                TLS: {probeResult.tls.protocol} ({probeResult.tls.cipherName}) · HTTP {probeResult.http?.statusCode ?? 'N/A'} ({probeResult.http?.latencyMs ?? 0}ms)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="text-[var(--text-secondary)] font-semibold">X.509 Certificate Posture</div>
                <div className="text-[var(--text-primary)]">
                  Issuer: <span className="font-medium">{probeResult.tls.issuerCn}</span>
                </div>
                <div className="text-[var(--text-secondary)]">
                  Valid Remaining:{' '}
                  <span
                    className={
                      probeResult.tls.daysRemaining !== null && probeResult.tls.daysRemaining < 14
                        ? 'text-[var(--status-danger)] font-bold'
                        : 'text-[var(--status-success)] font-bold'
                    }
                  >
                    {probeResult.tls.daysRemaining ?? 'N/A'} days
                  </span>{' '}
                  · Trusted: {String(probeResult.tls.authorized)}
                </div>
                <div className="font-mono text-[10px] text-[var(--text-muted)]">
                  FP256: {probeResult.tls.fingerprint256.slice(0, 32)}...
                </div>
              </div>

              {probeResult.http && (
                <div className="space-y-2">
                  <div className="text-[var(--text-secondary)] font-semibold">HTTP Security Headers</div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {Object.entries(probeResult.http.securityHeaders).map(([hdr, ok]) => (
                      <span
                        key={hdr}
                        className={`px-2 py-0.5 rounded border ${
                          ok
                            ? 'bg-[var(--status-success-bg)] border-[var(--status-success-border)] text-[var(--status-success)]'
                            : 'bg-[var(--status-danger-bg)] border-[var(--status-danger-border)] text-[var(--status-danger)]'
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
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-amber-600 hover:bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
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
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[var(--status-danger)]" aria-hidden="true" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {bn ? `নথিভুক্ত দুর্বলতা লেজার (${filteredVulns.length})` : `Tenant Vulnerability Ledger (${filteredVulns.length})`}
            </h3>
          </div>
          <FilterPanel
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={bn ? 'CVE বা অ্যাসেট খুঁজুন...' : 'Filter CVE or Asset...'}
          />
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : filteredVulns.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো দুর্বলতা নথিভুক্ত নেই' : 'No Vulnerabilities Persisted'}
            description={
              bn
                ? 'উপরের লাইভ প্রোব চালান অথবা ফেজ ৬ / SBOM স্ক্যানার থেকে CVE যুক্ত করুন।'
                : 'No vulnerabilities persisted yet. Run a live surface probe above or add CVEs via Phase 6 / Supply Chain SBOM scanner.'
            }
          />
        ) : (
          <div className="space-y-2.5">
            {filteredVulns.map((v) => (
              <div
                key={v.id}
                className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[var(--accent-primary)]">{v.cveId}</span>
                    <StatusBadge
                      label={`Risk ${v.riskScore}/100 (${v.priorityTier})`}
                      tone={v.riskScore >= 70 ? 'critical' : 'warning'}
                    />
                    <StatusBadge label={v.status} tone={v.status === 'PATCH_VERIFIED' ? 'nominal' : 'neutral'} />
                  </div>
                  <div className="font-semibold text-[var(--text-primary)]">{v.titleEn}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Target: {v.assetIdentifier} · Product: {v.affectedProduct}
                  </div>
                </div>

                {v.status === 'OPEN' || v.status === 'TRIAGED' || v.status === 'IN_REMEDIATION' ? (
                  <button
                    type="button"
                    onClick={() => void handleMarkRemediated(v)}
                    className="min-h-[34px] px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                  >
                    Mark Remediated
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-mono text-[11px] font-semibold">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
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
