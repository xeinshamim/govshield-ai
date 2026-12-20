import React, { useEffect, useState } from 'react';
import { RefreshCw, Award, Download } from 'lucide-react';
import {
  listAiInvocations,
  listAuditEvents,
  verifyTenantAuditChain,
} from '../../lib/foundationStore';
import { listDigitalAssets } from '../../lib/registryStore';
import { listSecurityAlerts } from '../../lib/siemStore';
import { listDetectionRules } from '../../lib/detectionStore';
import {
  listOtPassiveObservations,
  listPqcCryptoAssets,
  listSectorComplianceProfiles,
} from '../../lib/sectorStore';
import { listPlaybookExecutions } from '../../lib/soarStore';
import {
  evaluateLiveComplianceAttestation,
  LiveAttestationResult,
  LiveConsoleModuleProps,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  ErrorState,
  LoadingSkeleton,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export const LiveComplianceLicenseView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  bn,
  onNavigateTab,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attestation, setAttestation] = useState<LiveAttestationResult | null>(null);

  const loadCompliance = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [assets, alerts, rules, aiList, auditList, profiles, pqcList, otList, execs] =
        await Promise.all([
          listDigitalAssets(tid),
          listSecurityAlerts(tid),
          listDetectionRules(tid),
          listAiInvocations(tid),
          listAuditEvents(tid),
          listSectorComplianceProfiles(tid),
          listPqcCryptoAssets(tid),
          listOtPassiveObservations(tid),
          listPlaybookExecutions(tid),
        ]);

      const auditVerify = await verifyTenantAuditChain(tid, auditList);

      const res = await evaluateLiveComplianceAttestation({
        tenantId: tid,
        metrics: {
          verifiedAssets: assets.filter((a) => a.verificationStatus === 'VERIFIED').length,
          totalAssets: assets.length,
          triagedAlerts: alerts.filter((a) => a.status !== 'OPEN').length,
          totalAlerts: alerts.length,
          untriagedCriticalAlerts: alerts.filter(
            (a) => a.severity === 'CRITICAL' && a.status === 'OPEN',
          ).length,
          deployedRules: rules.filter((r) => r.status === 'DEPLOYED').length,
          totalRules: rules.length,
          reviewedAiCount: aiList.filter((i) => i.reviewStatus !== 'PENDING_REVIEW').length,
          totalAiCount: aiList.length,
          wormChainValid: auditVerify.status === 'VERIFIED',
          wormEventCount: auditList.length,
          verifiedComplianceProfiles: profiles.filter((p) => p.status === 'VERIFIED').length,
          pqcReadyAssets: pqcList.filter((p) => p.quantumVulnerability === 'PQC_READY').length,
          otPassiveObservations: otList.length,
          executedPlaybooks: execs.filter((e) => e.status === 'EXECUTED').length,
        },
      });
      setAttestation(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to compute compliance attestation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCompliance(tenantId);
  }, [tenantId]);

  const handleDownloadAttestation = () => {
    if (!attestation) return;
    const blob = new Blob([JSON.stringify(attestation, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `govshield-iso27001-attestation-${tenantId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant to View Live Compliance Evidence"
        titleBn="লাইভ কমপ্লায়েন্স এভিডেন্স দেখতে টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h1 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
              {bn ? 'ISO/IEC 27001 এভিডেন্স ও ক্রিপ্টোগ্রাফিক অ্যাটাস্টেশন (লাইভ)' : 'ISO/IEC 27001 Evidence & Cryptographic Attestation (Live)'}
            </h1>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'লাইভ ফায়ারস্টোর এভিডেন্স কাউন্ট থেকে গণনাকৃত Annex A স্কোর ও সার্ভার-স্বাক্ষরিত HMAC টোকেন।'
              : 'Live Annex A control verification computed from persisted tenant evidence with server HMAC-SHA256 attestation.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadAttestation}
            disabled={!attestation}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{bn ? 'স্বাক্ষরিত JSON ডাউনলোড' : 'Export Signed Attestation'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadCompliance(tenantId)}
            disabled={loading}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'এভিডেন্স-ভিত্তিক ISO 27001 Annex A মূল্যায়ন' : 'Evidence-Backed ISO/IEC 27001 Verification'}
        description={
          bn
            ? 'কোনো স্থির শতাংশ নয়—প্রতিটি কন্ট্রোল ডোমেইনের স্কোর সরাসরি যাচাইকৃত অ্যাসেট, অ্যালার্ট, WORM চেইন এবং ডিপ্লয়কৃত রুলস থেকে গণনা করা হয়।'
            : 'Every Annex A domain score is dynamically calculated from persisted tenant artifacts, verified WORM audit chains, and signed server attestations.'
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'কমপ্লায়েন্স মূল্যায়ন ত্রুটি' : 'Compliance Evaluation Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় চেষ্টা' : 'Retry'}
          onRetry={() => void loadCompliance(tenantId)}
        />
      )}

      {loading && !attestation ? (
        <LoadingSkeleton rows={4} />
      ) : (
        attestation && (
          <>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[11px] font-mono text-[var(--accent-primary)] uppercase flex items-center gap-1.5 font-semibold">
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Verified Tenant Attestation Receipt ({tenantName || tenantId})</span>
                </span>
                <div className="text-sm font-bold text-[var(--text-primary)] font-mono">
                  SHA256: {attestation.attestationPayloadSha256.slice(0, 32)}...
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Issued: <code className="font-mono text-[var(--accent-primary)]">{attestation.issuedAt}</code> · Readiness:{' '}
                  <span className="text-[var(--status-success)] font-semibold">{attestation.overallReadinessPct}%</span>
                </div>
              </div>
              <div className="md:text-right space-y-1.5">
                <StatusBadge label="HMAC-SHA256 Verified" tone="nominal" />
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  Sig: {attestation.hmacSha256Signature.slice(0, 24)}...
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {bn ? 'লাইভ ISO 27001 / CII কন্ট্রোল ম্যাট্রিক্স' : 'Live Evidence-Backed Control Matrix'}
              </h3>
              <div className="space-y-2.5 text-xs">
                {attestation.isoDomains.map((dom) => (
                  <div
                    key={dom.clause}
                    className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{dom.clause}</span>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-[var(--text-secondary)]">{dom.evidenceCount} live evidence item(s)</span>
                        <span
                          className={`font-bold ${
                            dom.score >= 80
                              ? 'text-[var(--status-success)]'
                              : dom.score >= 50
                                ? 'text-[var(--status-warning)]'
                                : 'text-[var(--status-danger)]'
                          }`}
                        >
                          {dom.score}%
                        </span>
                      </div>
                    </div>
                    <div
                      className="h-2 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden"
                      role="progressbar"
                      aria-valuenow={dom.score}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={dom.clause}
                    >
                      <div
                        className={`h-full rounded-full transition-all ${
                          dom.score >= 80
                            ? 'bg-emerald-500'
                            : dom.score >= 50
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.max(4, dom.score)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
};
