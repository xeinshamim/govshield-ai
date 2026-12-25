import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { DigitalAssetRecord, listDigitalAssets, sanitizeFirestoreId } from '../../lib/registryStore';
import {
  createScoredVulnerability,
  hasAuthoritativePatchEvidence,
  listVulnerabilityFindings,
  PatchVerificationMethod,
  sha256HexBrowser,
  updateVulnerabilityWorkflow,
  validatePatchVerificationEvidence,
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
  ModalDialog,
  StatusBadge,
} from '../ui/PlatformPrimitives';

function normalizeHost(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase();
}

export const AttackSurfaceView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [vulns, setVulns] = useState<VulnerabilityFindingRecord[]>([]);
  const [targetDomain, setTargetDomain] = useState('');
  const [externalTargetAuthorized, setExternalTargetAuthorized] = useState(false);
  const [probeResult, setProbeResult] = useState<SurfaceInspectionResult | null>(null);
  const [probing, setProbing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savingFinding, setSavingFinding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Authoritative Patch Verification Modal state (UI-SEC-01)
  const [verifyingVuln, setVerifyingVuln] = useState<VulnerabilityFindingRecord | null>(null);
  const [verifyMethod, setVerifyMethod] = useState<PatchVerificationMethod>('LIVE_RESCAN');
  const [verifyRef, setVerifyRef] = useState('');
  const [verifyDigest, setVerifyDigest] = useState('');
  const [verifyNotes, setVerifyNotes] = useState('');
  const [verifySubmitting, setVerifySubmitting] = useState(false);

  const loadAsmData = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [assetList, vulnList] = await Promise.all([
        listDigitalAssets(tid),
        listVulnerabilityFindings(tid),
      ]);
      setAssets(assetList);
      setVulns(vulnList);
      if (assetList.length > 0 && !targetDomain.trim()) {
        const verifiedDomain =
          assetList.find((a) => a.verificationStatus === 'VERIFIED' && a.canonicalIdentifier.includes('.')) ||
          assetList.find((a) => a.canonicalIdentifier.includes('.'));
        if (verifiedDomain) {
          setTargetDomain(verifiedDomain.canonicalIdentifier);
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

  const normalizedInputHost = normalizeHost(targetDomain);
  const matchedRegisteredAsset = assets.find(
    (a) => normalizeHost(a.canonicalIdentifier) === normalizedInputHost,
  );
  const isUnregisteredTarget = Boolean(normalizedInputHost) && !matchedRegisteredAsset;

  const handleRunLiveProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizedInputHost) {
      setErrorMsg(
        bn
          ? 'স্ক্যান করার জন্য একটি নিবন্ধিত অ্যাসেট ডোমেইন নির্বাচন বা প্রবেশ করুন।'
          : 'Select or enter a registered tenant domain before running a live TLS/HTTP probe.',
      );
      return;
    }
    if (isUnregisteredTarget && !externalTargetAuthorized) {
      setErrorMsg(
        bn
          ? 'অনিবন্ধিত বাহ্যিক ডোমেইন প্রোব করার আগে লিখিত অনুমোদনের নিশ্চয়তা টিক দিন।'
          : 'Unregistered external host blocked: confirm written passive inspection authorization or select a registered tenant digital asset.',
      );
      return;
    }

    setProbing(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await inspectTargetSurfaceLive({
        target: targetDomain.trim(),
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
      const matchedAsset = assets.find(
        (a) => normalizeHost(a.canonicalIdentifier) === normalizeHost(probeResult.hostname),
      );
      const safeHostname = (probeResult.hostname || targetDomain || 'edge-target').trim();
      const res = await createScoredVulnerability({
        tenantId,
        cveId,
        titleEn: titleEn.trim().slice(0, 200),
        affectedProduct: `${probeResult.tls.protocol || 'TLS'} / ${probeResult.http?.contentType || 'Edge TLS'}`.slice(0, 160),
        assetId: matchedAsset?.id || sanitizeFirestoreId(safeHostname, 'asm'),
        assetIdentifier: safeHostname.slice(0, 255),
        assetCriticality: matchedAsset?.criticality ?? 'HIGH',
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

  const handleStartRemediation = async (vuln: VulnerabilityFindingRecord) => {
    if (!tenantId) return;
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await updateVulnerabilityWorkflow({
        tenantId,
        vuln,
        nextStatus: 'IN_REMEDIATION',
        remediationNotes: `Remediation work started in ASM Surface Workbench (${new Date().toISOString()}). Awaiting authoritative re-scan evidence before PATCH_VERIFIED.`,
        actorRole,
      });
      await loadAsmData(tenantId);
      setActionMsg(`Moved ${vuln.cveId} to IN_REMEDIATION. Provide authoritative verification evidence to mark PATCH_VERIFIED.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update vulnerability status.');
    }
  };

  const openVerifyModal = (vuln: VulnerabilityFindingRecord) => {
    setVerifyingVuln(vuln);
    setVerifyMethod('LIVE_RESCAN');
    setVerifyRef('');
    setVerifyDigest('');
    setVerifyNotes('');
    setErrorMsg(null);
  };

  const canBindMatchingLiveProbe = Boolean(
    verifyingVuln &&
      probeResult &&
      normalizeHost(probeResult.hostname) === normalizeHost(verifyingVuln.assetIdentifier),
  );

  const handleBindLiveProbeEvidence = async () => {
    if (!verifyingVuln || !probeResult) return;
    const rawProof = JSON.stringify({
      cveId: verifyingVuln.cveId,
      hostname: probeResult.hostname,
      checkedAt: probeResult.checkedAt,
      tlsProtocol: probeResult.tls.protocol,
      tlsAuthorized: probeResult.tls.authorized,
      tlsFingerprint256: probeResult.tls.fingerprint256,
      httpStatus: probeResult.http?.statusCode ?? null,
      securityHeaders: probeResult.http?.securityHeaders ?? null,
      bodySha256: probeResult.http?.bodySha256 ?? null,
    });
    const digest = await sha256HexBrowser(rawProof);
    setVerifyMethod('LIVE_RESCAN');
    setVerifyRef(`ASM-RESCAN-${probeResult.checkedAt.replace(/[^0-9]/g, '').slice(0, 14)}`);
    setVerifyDigest(digest);
    setVerifyNotes(
      `Live TLS/HTTP re-scan verified on ${probeResult.hostname} (TLS=${probeResult.tls.protocol}, HTTP=${probeResult.http?.statusCode ?? 'N/A'})`,
    );
  };

  const handleConfirmPatchVerified = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || !verifyingVuln) return;

    const evidence = {
      verificationMethod: verifyMethod,
      evidenceRef: verifyRef.trim(),
      evidenceDigestSha256: verifyDigest.trim().toLowerCase(),
      verifiedAtIso: new Date().toISOString(),
      summaryNotes: verifyNotes.trim(),
    };
    const check = validatePatchVerificationEvidence(evidence);
    if (!check.valid) {
      setErrorMsg(check.reason || 'Authoritative verification evidence is required.');
      return;
    }

    setVerifySubmitting(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await updateVulnerabilityWorkflow({
        tenantId,
        vuln: verifyingVuln,
        nextStatus: 'PATCH_VERIFIED',
        remediationNotes: verifyNotes.trim(),
        patchVerificationEvidence: evidence,
        actorRole,
      });
      setVerifyingVuln(null);
      await loadAsmData(tenantId);
      setActionMsg(
        `Verified ${verifyingVuln.cveId} as PATCH_VERIFIED with cryptographic proof (${evidence.verificationMethod} · ${evidence.evidenceDigestSha256.slice(0, 14)}…).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to verify patch.');
    } finally {
      setVerifySubmitting(false);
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
              ? 'SSRF-সুরক্ষিত প্যাসিভ TLS/HTTP হেডার প্রোব, অনুমোদিত টেন্যান্ট অ্যাসেট স্কোপিং এবং প্রমাণ-নির্ভর PATCH_VERIFIED ট্র্যাকার।'
              : 'SSRF-guarded passive TLS/HTTP header inspection scoped to registered tenant assets, with cryptographic evidence enforcement for PATCH_VERIFIED.'}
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
            onChange={(e) => {
              setTargetDomain(e.target.value);
              setExternalTargetAuthorized(false);
            }}
            placeholder={bn ? 'নিবন্ধিত অ্যাসেট নির্বাচন করুন (যেমন portal.gov.bd)' : 'Select registered asset (e.g. portal.gov.bd)'}
            className="flex-1 min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {assets.length > 0 && (
            <select
              aria-label={bn ? 'নিবন্ধিত অ্যাসেট নির্বাচন' : 'Pick registered asset'}
              onChange={(e) => {
                if (e.target.value) {
                  setTargetDomain(e.target.value);
                  setExternalTargetAuthorized(false);
                }
              }}
              value={matchedRegisteredAsset ? matchedRegisteredAsset.canonicalIdentifier : ''}
              className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="">{bn ? 'নিবন্ধিত অ্যাসেট নির্বাচন...' : 'Pick Registered Asset...'}</option>
              {assets.map((a) => (
                <option key={a.id} value={a.canonicalIdentifier}>
                  {a.canonicalIdentifier} ({a.verificationStatus})
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            disabled={probing || !normalizedInputHost || (isUnregisteredTarget && !externalTargetAuthorized)}
            className="min-h-[44px] sm:min-h-[38px] rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            {probing ? 'Probing Live Target...' : bn ? 'প্যাসিভ TLS ও হেডার স্ক্যান' : 'Run Passive TLS & Header Probe'}
          </button>
        </div>

        {isUnregisteredTarget && (
          <div className="rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs space-y-2">
            <div className="flex items-start gap-2 text-[var(--status-warning)] font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {bn
                  ? `"${normalizedInputHost}" এই টেন্যান্টের ন্যাশনাল অ্যাসেট রেজিস্ট্রিতে নিবন্ধিত নয়।`
                  : `"${normalizedInputHost}" is not registered in this tenant's authorized Asset Registry.`}
              </span>
            </div>
            <label className="flex items-start gap-2 text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={externalTargetAuthorized}
                onChange={(e) => setExternalTargetAuthorized(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>
                {bn
                  ? 'আমি নিশ্চিত করছি যে এই বাহ্যিক ডোমেইনে প্যাসিভ TLS/HTTP হেডার পরিদর্শনের লিখিত অনুমোদন রয়েছে।'
                  : 'I confirm explicit written authorization to run a passive, non-intrusive TLS/HTTP header check on this unlisted domain.'}
              </span>
            </label>
          </div>
        )}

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
                  FP256: {probeResult.tls.fingerprint256 ? `${probeResult.tls.fingerprint256.slice(0, 32)}...` : 'N/A'}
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
                          'CWE-693',
                          64,
                        )
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[var(--status-warning)] hover:opacity-90 px-2.5 py-1 text-[11px] font-semibold text-[var(--status-warning-fg)] cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>Log CWE-693 Finding to Vulnerability SLA Ledger</span>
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
            {filteredVulns.map((v) => {
              const verifiedWithEvidence =
                v.status === 'PATCH_VERIFIED' && hasAuthoritativePatchEvidence(v.remediationNotes);
              const badgeLabel =
                v.status === 'PATCH_VERIFIED'
                  ? verifiedWithEvidence
                    ? 'PATCH_VERIFIED (EVIDENCE)'
                    : 'VERIFICATION PENDING (UNATTESTED)'
                  : v.status;
              const badgeTone =
                v.status === 'PATCH_VERIFIED'
                  ? verifiedWithEvidence
                    ? 'nominal'
                    : 'warning'
                  : 'neutral';

              return (
                <div
                  key={v.id}
                  className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[var(--accent-primary)]">{v.cveId}</span>
                      <StatusBadge
                        label={`Risk ${v.riskScore}/100 (${v.priorityTier})`}
                        tone={v.riskScore >= 70 ? 'critical' : 'warning'}
                      />
                      <StatusBadge label={badgeLabel} tone={badgeTone} />
                    </div>
                    <div className="font-semibold text-[var(--text-primary)]">{v.titleEn}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Target: {v.assetIdentifier} · Product: {v.affectedProduct}
                    </div>
                  </div>

                  {v.status === 'OPEN' || v.status === 'TRIAGED' || v.status === 'IN_REMEDIATION' || (v.status === 'PATCH_VERIFIED' && !verifiedWithEvidence) ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {(v.status === 'OPEN' || v.status === 'TRIAGED') && (
                        <button
                          type="button"
                          onClick={() => void handleStartRemediation(v)}
                          className="min-h-[34px] px-3 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent-primary)] text-[var(--text-primary)] text-[11px] font-semibold cursor-pointer transition-colors"
                        >
                          {bn ? 'সংশোধন শুরু করুন' : 'Start Remediation'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openVerifyModal(v)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{bn ? 'প্রমাণসহ যাচাই করুন' : 'Verify Patch (Evidence)'}</span>
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-mono text-[11px] font-semibold">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {verifiedWithEvidence ? 'PATCH_VERIFIED' : v.status}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Authoritative Patch Verification Evidence Modal (UI-SEC-01) */}
      <ModalDialog
        open={Boolean(verifyingVuln)}
        onClose={() => setVerifyingVuln(null)}
        title={
          bn
            ? 'প্রামাণিক প্যাচ যাচাইকরণ (PATCH_VERIFIED গেট)'
            : 'Authoritative Patch Verification Gate (PATCH_VERIFIED)'
        }
        subtitle={
          verifyingVuln
            ? `${verifyingVuln.cveId} · ${verifyingVuln.assetIdentifier}`
            : undefined
        }
      >
        <form onSubmit={(e) => void handleConfirmPatchVerified(e)} className="space-y-4 text-xs">
          <div className="rounded-md border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3 text-[var(--status-info)] leading-relaxed">
            {bn
              ? 'কোনো দুর্বলতাকে PATCH_VERIFIED হিসেবে চিহ্নিত করতে প্রামাণিক রি-স্ক্যান বা স্বাধীন যাচাইকরণের রেফারেন্স ও ৬৪-অক্ষরের SHA-256 হ্যাশ বাধ্যতামূলক।'
              : 'PATCH_VERIFIED requires authoritative re-scan or independent verification evidence (method, reference ID, and 64-hex SHA-256 evidence digest). Free-text closure is prohibited.'}
          </div>

          {canBindMatchingLiveProbe && (
            <div className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--status-success)] font-medium">
                {bn
                  ? `ম্যাচিং লাইভ প্রোব পাওয়া গেছে (${probeResult?.hostname})`
                  : `Matching live probe available for ${probeResult?.hostname}`}
              </span>
              <button
                type="button"
                onClick={() => void handleBindLiveProbeEvidence()}
                className="min-h-[34px] px-3 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold hover:bg-[var(--accent-primary-hover)] cursor-pointer"
              >
                {bn ? 'লাইভ রি-স্ক্যান প্রমাণ যুক্ত করুন' : 'Bind Live Re-Scan SHA-256 Proof'}
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="asm-verify-method" className="block font-semibold text-[var(--text-primary)]">
              {bn ? 'যাচাইকরণ পদ্ধতি' : 'Verification Method'}
            </label>
            <select
              id="asm-verify-method"
              value={verifyMethod}
              onChange={(e) => setVerifyMethod(e.target.value as PatchVerificationMethod)}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="LIVE_RESCAN">LIVE_RESCAN — Authoritative TLS/HTTP or Vulnerability Re-Scan</option>
              <option value="PACKAGE_ADVISORY_RETEST">PACKAGE_ADVISORY_RETEST — CycloneDX SBOM / OSV Re-Test</option>
              <option value="INDEPENDENT_QA_ATTESTATION">INDEPENDENT_QA_ATTESTATION — Independent VAPT / QA Retest</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="asm-verify-ref" className="block font-semibold text-[var(--text-primary)]">
              {bn ? 'প্রমাণ রেফারেন্স আইডি (ন্যূনতম ৬ অক্ষর)' : 'Authoritative Evidence Reference (min 6 chars)'}
            </label>
            <input
              id="asm-verify-ref"
              type="text"
              required
              minLength={6}
              maxLength={80}
              value={verifyRef}
              onChange={(e) => setVerifyRef(e.target.value)}
              placeholder="e.g. ASM-RESCAN-20261222-01 or VAPT-RETEST-402"
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="asm-verify-digest" className="block font-semibold text-[var(--text-primary)]">
              {bn ? 'প্রমাণের SHA-256 ডাইজেস্ট (৬৪ হেক্স অক্ষর)' : 'Evidence Artifact SHA-256 Digest (64 hex chars)'}
            </label>
            <input
              id="asm-verify-digest"
              type="text"
              required
              pattern="[0-9a-fA-F]{64}"
              maxLength={64}
              value={verifyDigest}
              onChange={(e) => setVerifyDigest(e.target.value)}
              placeholder="64-character lowercase SHA-256 hex digest of scan/retest report"
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="asm-verify-notes" className="block font-semibold text-[var(--text-primary)]">
              {bn ? 'সংক্ষিপ্ত যাচাইকরণ নোট (ঐচ্ছিক)' : 'Verification Summary Notes (optional)'}
            </label>
            <textarea
              id="asm-verify-notes"
              rows={2}
              maxLength={220}
              value={verifyNotes}
              onChange={(e) => setVerifyNotes(e.target.value)}
              placeholder="Observed HSTS & CSP headers active after Nginx reload"
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVerifyingVuln(null)}
              className="min-h-[38px] px-4 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] font-medium cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={verifySubmitting}
              className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] font-semibold cursor-pointer disabled:opacity-50"
            >
              {verifySubmitting
                ? bn ? 'সংরক্ষণ হচ্ছে...' : 'Recording Proof...'
                : bn ? 'PATCH_VERIFIED নিশ্চিত করুন' : 'Confirm PATCH_VERIFIED'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
