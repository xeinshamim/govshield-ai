import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, XCircle, ShieldCheck } from 'lucide-react';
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
  MetricTile,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export const LivePilotReadinessView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  bn,
  onNavigateTab,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attestation, setAttestation] = useState<LiveAttestationResult | null>(null);
  const [rawStats, setRawStats] = useState<{
    totalAlerts: number;
    triageRatePct: number;
    untriagedCritical: number;
    aiCount: number;
    reviewedAi: number;
    wormValid: boolean;
    wormCount: number;
  } | null>(null);

  const evaluateLive = async (tid: string) => {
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
      const triagedAlerts = alerts.filter((a) => a.status !== 'OPEN').length;
      const untriagedCritical = alerts.filter(
        (a) => a.severity === 'CRITICAL' && a.status === 'OPEN',
      ).length;
      const verifiedAssets = assets.filter((a) => a.verificationStatus === 'VERIFIED').length;
      const deployedRules = rules.filter((r) => r.status === 'DEPLOYED').length;
      const reviewedAi = aiList.filter((i) => i.reviewStatus !== 'PENDING_REVIEW').length;
      const verifiedProfiles = profiles.filter((p) => p.status === 'VERIFIED').length;
      const pqcReady = pqcList.filter((p) => p.quantumVulnerability === 'PQC_READY').length;
      const executedPlaybooks = execs.filter((e) => e.status === 'EXECUTED').length;

      setRawStats({
        totalAlerts: alerts.length,
        triageRatePct: alerts.length > 0 ? Math.round((triagedAlerts / alerts.length) * 100) : 100,
        untriagedCritical,
        aiCount: aiList.length,
        reviewedAi,
        wormValid: auditVerify.status === 'VERIFIED',
        wormCount: auditList.length,
      });

      const res = await evaluateLiveComplianceAttestation({
        tenantId: tid,
        metrics: {
          verifiedAssets,
          totalAssets: assets.length,
          triagedAlerts,
          totalAlerts: alerts.length,
          untriagedCriticalAlerts: untriagedCritical,
          deployedRules,
          totalRules: rules.length,
          reviewedAiCount: reviewedAi,
          totalAiCount: aiList.length,
          wormChainValid: auditVerify.status === 'VERIFIED',
          wormEventCount: auditList.length,
          verifiedComplianceProfiles: verifiedProfiles,
          pqcReadyAssets: pqcReady,
          otPassiveObservations: otList.length,
          executedPlaybooks,
        },
      });
      setAttestation(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to compute live Gate G6 readiness.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void evaluateLive(tenantId);
  }, [tenantId]);

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant to Run Live Gate G6 Verification"
        titleBn="লাইভ Gate G6 যাচাই চালাতে টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h1 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
              {bn ? 'পাইলট রেডিনেস ও Gate G6 যাচাই (লাইভ)' : 'Pilot Readiness & Gate G6 Verification (Live)'}
            </h1>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'সমস্ত ফায়ারস্টোর সংগ্রহ ও WORM অডিট চেইন থেকে রিয়েল-টাইম Gate G6 হিসাব ও HMAC-SHA256 স্বাক্ষর।'
              : 'Measured directly from live Firestore collections, server WORM SHA-256 verification, and HMAC-signed gate evaluation.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void evaluateLive(tenantId)}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'পুনরায় যাচাই করুন' : 'Re-verify Live Gate G6'}</span>
        </button>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'পাইলট গো-লাইভ গেট G6 মানদণ্ড' : 'Live Pilot Go-Live Gate G6 Criteria'}
        description={
          bn
            ? 'অ্যালার্ট ট্রিয়াজ হার, শূন্য অমীমাংসিত ক্রিটিক্যাল অ্যালার্ট, মানব-পর্যালোচিত AI এবং অখণ্ড WORM চেইন যাচাই করে রিয়েল-টাইম রেডিনেস নিশ্চিত করুন।'
            : 'Verifies alert triage rates, untriaged critical backlog, human-reviewed AI invocations, and WORM SHA-256 chain integrity against Gate G6 exit criteria.'
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'Gate G6 মূল্যায়ন ত্রুটি' : 'Gate G6 Verification Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় চেষ্টা' : 'Retry'}
          onRetry={() => void evaluateLive(tenantId)}
        />
      )}

      {loading && !rawStats ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <>
          {rawStats && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
              <MetricTile
                label="Total Alerts"
                value={rawStats.totalAlerts}
                sourceLabel="Live SIEM"
                tone="neutral"
              />
              <MetricTile
                label="Triage Rate"
                value={`${rawStats.triageRatePct}%`}
                sourceLabel="Target ≥ 90%"
                tone={rawStats.triageRatePct >= 90 ? 'nominal' : 'critical'}
              />
              <MetricTile
                label="Untriaged Critical"
                value={rawStats.untriagedCritical}
                sourceLabel="Target = 0"
                tone={rawStats.untriagedCritical === 0 ? 'nominal' : 'critical'}
              />
              <MetricTile
                label="AI Analyses"
                value={rawStats.aiCount}
                sourceLabel="AI Audit Log"
                tone="neutral"
              />
              <MetricTile
                label="AI Reviewed"
                value={`${rawStats.reviewedAi}/${rawStats.aiCount}`}
                sourceLabel="Human-in-Loop"
                tone={rawStats.aiCount === 0 || rawStats.reviewedAi > 0 ? 'nominal' : 'warning'}
              />
              <MetricTile
                label="WORM Audit Chain"
                value={rawStats.wormValid ? `VALID (${rawStats.wormCount})` : 'BROKEN'}
                sourceLabel="SHA-256 Ledger"
                tone={rawStats.wormValid && rawStats.wormCount > 0 ? 'nominal' : 'critical'}
              />
            </div>
          )}

          {attestation && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {bn ? 'সার্ভার-যাচাইকৃত Gate G6 ফলাফল' : 'Server-Verified Gate G6 Criteria'}
                  </h3>
                </div>
                <StatusBadge
                  label={`${attestation.passedGates}/${attestation.totalGates} PASSED (${attestation.overallReadinessPct}%)`}
                  tone={attestation.g6Ready ? 'nominal' : 'warning'}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {attestation.gates.map((gate) => (
                  <div
                    key={gate.id}
                    className="flex items-start justify-between gap-2 p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)]"
                  >
                    <div className="flex items-start gap-2.5">
                      {gate.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[var(--status-danger)] shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div>
                        <div className="text-[var(--text-primary)] font-semibold">{gate.title}</div>
                        <div className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">{gate.actual}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="text-[11px] font-mono text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)] break-all">
                HMAC-SHA256 Attestation Signature: {attestation.hmacSha256Signature}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
