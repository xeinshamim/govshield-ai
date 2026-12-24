import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, XCircle, ShieldCheck } from 'lucide-react';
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

  const evaluateLive = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      // Request authoritative server-verified Gate G6 evaluation so top KPI cards
      // and the Gate G6 criteria checklist read from the exact same server truth.
      const res = await evaluateLiveComplianceAttestation({
        tenantId: tid,
        metrics: {
          verifiedAssets: 0,
          totalAssets: 0,
          triagedAlerts: 0,
          totalAlerts: 0,
          untriagedCriticalAlerts: 0,
          deployedRules: 0,
          totalRules: 0,
          reviewedAiCount: 0,
          totalAiCount: 0,
          wormChainValid: false,
          wormEventCount: 0,
          verifiedComplianceProfiles: 0,
          pqcReadyAssets: 0,
          otPassiveObservations: 0,
          executedPlaybooks: 0,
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

  const m = attestation?.metrics;
  const totalAlerts = m?.totalAlerts ?? 0;
  const triagedAlerts = m?.triagedAlerts ?? 0;
  const triageRatePct = totalAlerts > 0 ? Math.round((triagedAlerts / totalAlerts) * 100) : null;
  const untriagedCritical = m?.untriagedCriticalAlerts ?? 0;
  const aiCount = m?.totalAiCount ?? 0;
  const reviewedAi = m?.reviewedAiCount ?? 0;
  const wormCount = m?.wormEventCount ?? 0;
  const wormValid = Boolean(m?.wormChainValid) && wormCount >= 1;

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
              ? 'সার্ভার-যাচাইকৃত টেন্যান্ট-স্কোপড স্টোর, WORM SHA-256 অডিট চেইন এবং HMAC-স্বাক্ষরিত Gate G6 মূল্যায়ন থেকে একক উৎস ফলাফল।'
              : 'Single-source server-verified telemetry across tenant-scoped stores, cryptographic WORM SHA-256 chain verification, and HMAC-signed Gate G6 criteria.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void evaluateLive(tenantId)}
          disabled={loading}
          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors shrink-0"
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

      {loading && !attestation ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <>
          {m && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
              <MetricTile
                label="Total Alerts"
                value={totalAlerts}
                sourceLabel="Server SIEM"
                tone="neutral"
              />
              <MetricTile
                label="Triage Rate"
                value={triageRatePct === null ? '—' : `${triageRatePct}%`}
                sourceLabel={triageRatePct === null ? 'No alerts ingested' : 'Target ≥ 90%'}
                tone={triageRatePct === null ? 'neutral' : triageRatePct >= 90 ? 'nominal' : 'critical'}
              />
              <MetricTile
                label="Untriaged Critical"
                value={untriagedCritical}
                sourceLabel="Target = 0"
                tone={untriagedCritical === 0 ? 'nominal' : 'critical'}
              />
              <MetricTile
                label="AI Analyses"
                value={aiCount}
                sourceLabel="AI Audit Log"
                tone="neutral"
              />
              <MetricTile
                label="AI Reviewed"
                value={`${reviewedAi}/${aiCount}`}
                sourceLabel={aiCount === 0 ? 'Not configured (0/0)' : 'Human-in-Loop'}
                tone={aiCount > 0 && reviewedAi > 0 ? 'nominal' : aiCount === 0 ? 'neutral' : 'warning'}
              />
              <MetricTile
                label="WORM Audit Chain"
                value={
                  wormValid
                    ? `VALID (${wormCount})`
                    : wormCount === 0
                      ? 'UNVERIFIED (0)'
                      : `BROKEN (${wormCount})`
                }
                sourceLabel="SHA-256 Ledger"
                tone={wormValid ? 'nominal' : wormCount === 0 ? 'warning' : 'critical'}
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
                  tone={attestation.g6Ready ? 'nominal' : (attestation.failedGates ?? 0) > 0 ? 'critical' : 'warning'}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {attestation.gates.map((gate) => {
                  const status = gate.status ?? (gate.passed ? 'PASSED' : 'UNVERIFIED');
                  return (
                    <div
                      key={gate.id}
                      className="flex items-start justify-between gap-2 p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)]"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {status === 'PASSED' ? (
                          <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
                        ) : status === 'FAILED' ? (
                          <XCircle className="h-4 w-4 text-[var(--status-danger)] shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-[var(--status-warning)] shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[var(--text-primary)] font-semibold">{gate.title}</div>
                          <div className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">{gate.actual}</div>
                        </div>
                      </div>
                      <StatusBadge
                        label={status.replace('_', ' ')}
                        tone={
                          status === 'PASSED'
                            ? 'nominal'
                            : status === 'FAILED'
                              ? 'critical'
                              : status === 'UNVERIFIED'
                                ? 'warning'
                                : 'neutral'
                        }
                      />
                    </div>
                  );
                })}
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
