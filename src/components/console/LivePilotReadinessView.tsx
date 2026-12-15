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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            {bn ? 'পাইলট রেডিনেস ও Gate G6 যাচাই (লাইভ)' : 'Pilot Readiness & Gate G6 Verification (Live)'}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {bn
              ? 'সমস্ত ফায়ারস্টোর সংগ্রহ ও WORM অডিট চেইন থেকে রিয়েল-টাইম Gate G6 হিসাব ও HMAC-SHA256 স্বাক্ষর।'
              : 'Measured directly from live Firestore collections, server WORM SHA-256 verification, and HMAC-signed gate evaluation.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void evaluateLive(tenantId)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded bg-cyan-600 hover:bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{bn ? 'পুনরায় যাচাই করুন' : 'Re-verify Live Gate G6'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {rawStats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Alerts', value: String(rawStats.totalAlerts) },
            {
              label: 'Triage Rate',
              value: `${rawStats.triageRatePct}%`,
              good: rawStats.triageRatePct >= 90,
            },
            {
              label: 'Untriaged Critical',
              value: String(rawStats.untriagedCritical),
              good: rawStats.untriagedCritical === 0,
            },
            { label: 'AI Analyses', value: String(rawStats.aiCount) },
            {
              label: 'AI Reviewed',
              value: `${rawStats.reviewedAi}/${rawStats.aiCount}`,
              good: rawStats.aiCount === 0 || rawStats.reviewedAi > 0,
            },
            {
              label: 'WORM Audit Chain',
              value: rawStats.wormValid ? `VALID (${rawStats.wormCount})` : 'BROKEN',
              good: rawStats.wormValid && rawStats.wormCount > 0,
            },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-lg border border-slate-800 bg-[#111827] p-3 text-center">
              <div className="text-[10px] text-slate-400 uppercase tracking-wider">{kpi.label}</div>
              <div
                className={`text-base font-bold font-mono mt-1 ${
                  kpi.good === undefined
                    ? 'text-slate-100'
                    : kpi.good
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                }`}
              >
                {kpi.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {attestation && (
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                {bn ? 'সার্ভার-যাচাইকৃত Gate G6 ফলাফল' : 'Server-Verified Gate G6 Criteria'}
              </h3>
            </div>
            <span
              className={`px-2.5 py-1 rounded text-xs font-mono font-bold ${
                attestation.g6Ready
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}
            >
              {attestation.passedGates}/{attestation.totalGates} PASSED ({attestation.overallReadinessPct}%)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {attestation.gates.map((gate) => (
              <div
                key={gate.id}
                className="flex items-start justify-between gap-2 p-3 rounded bg-[#0A0F1E] border border-slate-800"
              >
                <div className="flex items-start gap-2">
                  {gate.passed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-slate-200 font-medium">{gate.title}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">{gate.actual}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="text-[11px] font-mono text-slate-400 pt-2 border-t border-slate-800 break-all">
            HMAC-SHA256 Attestation Signature: {attestation.hmacSha256Signature}
          </div>
        </div>
      )}
    </div>
  );
};
