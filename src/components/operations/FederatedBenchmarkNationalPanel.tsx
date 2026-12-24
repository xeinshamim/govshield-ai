import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  MetricKey,
  NationalAggregateResponse,
  SectorScope,
  fetchNationalAggregateBenchmark,
} from '../../lib/federatedBenchmarkClient';
import { LoadingSkeleton, StatusBadge } from '../ui/PlatformPrimitives';

export interface FederatedBenchmarkNationalPanelProps {
  bn: boolean;
}

const SECTOR_SCOPES: { id: SectorScope; labelEn: string; labelBn: string }[] = [
  { id: 'ALL_SECTORS', labelEn: 'All Sectors (National)', labelBn: 'সকল সেক্টর (জাতীয়)' },
  { id: 'PUBLIC_ADMIN', labelEn: 'Public Administration', labelBn: 'জনপ্রশাসন' },
  { id: 'BANKING_FINANCE', labelEn: 'Banking & Finance', labelBn: 'ব্যাংকিং ও অর্থ' },
  { id: 'TELECOM_DIGITAL', labelEn: 'Telecom & Digital', labelBn: 'টেলিকম ও ডিজিটাল' },
  { id: 'ENERGY_POWER', labelEn: 'Energy & Power Grid', labelBn: 'জ্বালানি ও বিদ্যুৎ' },
  { id: 'HEALTHCARE', labelEn: 'Healthcare & Bio', labelBn: 'স্বাস্থ্যসেবা' },
  { id: 'CRITICAL_INFRA', labelEn: 'Critical Information Infra', labelBn: 'গুরুত্বপূর্ণ তথ্য অবকাঠামো' },
];

const METRIC_LABELS: Record<MetricKey, { en: string; bn: string }> = {
  criticalPatchSlaPct: { en: 'VAPT / Patch SLA Readiness', bn: 'VAPT / প্যাচ SLA প্রস্তুতি' },
  mfaEnforcedPct: { en: 'MFA & Least-Privilege Coverage', bn: 'MFA ও সীমিত অ্যাক্সেস কভারেজ' },
  detectionMitreCoveragePct: { en: 'Detection & MITRE Coverage', bn: 'ডিটেকশন ও MITRE কভারেজ' },
  backupDrillReadinessPct: { en: 'Backup & Restore Drill Readiness', bn: 'ব্যাকআপ ও DR ড্রিল প্রস্তুতি' },
  alertTriageVelocityScore: { en: 'SIEM Alert Triage Completion', bn: 'SIEM অ্যালার্ট ট্রায়াজ হার' },
  assuranceControlReadinessPct: { en: 'Assurance Controls Ready', bn: 'অ্যাসিউরেন্স কন্ট্রোল প্রস্তুতি' },
};

export const FederatedBenchmarkNationalPanel: React.FC<FederatedBenchmarkNationalPanelProps> = ({ bn }) => {
  const [sectorScope, setSectorScope] = useState<SectorScope>('ALL_SECTORS');
  const [minK, setMinK] = useState<number>(5);
  const [useDp, setUseDp] = useState<boolean>(true);
  const [data, setData] = useState<NationalAggregateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadNational = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchNationalAggregateBenchmark({
        sectorScope,
        minCohortThreshold: minK,
        applyDifferentialPrivacy: useDp,
      });
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load national aggregate benchmark.');
    } finally {
      setLoading(false);
    }
  }, [sectorScope, minK, useDp]);

  useEffect(() => {
    void loadNational();
  }, [loadNational]);

  return (
    <section className="rounded-xl border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[var(--gs-text-primary)]">
              {bn
                ? 'জাতীয় ফেডারেটেড ঝুঁকি ও প্রস্তুতি বেঞ্চমার্ক (নন-পিউনিটিভ)'
                : 'National Federated Risk & Readiness Benchmarks (Non-Punitive Aggregate)'}
            </h3>
            {data && (
              <StatusBadge
                label={data.cohortMet ? 'COHORT_VERIFIED' : 'PRIVACY_SUPPRESSED'}
                tone={data.cohortMet ? 'nominal' : 'warning'}
              />
            )}
          </div>
          <p className="text-xs text-[var(--gs-text-secondary)]">
            {data?.nonPunitiveNotice ||
              'Aggregate percentile distributions (p25 / median / p75) computed without exposing individual agency records or punitive league tables.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label={bn ? 'সেক্টর কোহর্ট ফিল্টার' : 'Sector Cohort Filter'}
            value={sectorScope}
            onChange={(e) => setSectorScope(e.target.value as SectorScope)}
            className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-2.5 py-1.5 text-[var(--gs-text-primary)]"
          >
            {SECTOR_SCOPES.map((s) => (
              <option key={s.id} value={s.id}>
                {bn ? s.labelBn : s.labelEn}
              </option>
            ))}
          </select>

          <select
            aria-label={bn ? 'কোহর্ট ন্যূনতম থ্রেশহোল্ড' : 'Cohort Minimum Threshold'}
            value={minK}
            onChange={(e) => setMinK(Number(e.target.value))}
            className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-2.5 py-1.5 font-mono text-[var(--gs-text-primary)]"
          >
            <option value={5}>k ≥ 5 (Default)</option>
            <option value={3}>k ≥ 3 (Floor)</option>
            <option value={8}>k ≥ 8 (Strict)</option>
          </select>

          <label className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 rounded border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-2.5 py-1.5 cursor-pointer text-[var(--gs-text-primary)]">
            <input type="checkbox" checked={useDp} onChange={(e) => setUseDp(e.target.checked)} />
            <span className="font-mono">Laplace DP</span>
          </label>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadNational()}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-3 py-1.5 font-medium text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--gs-text-primary)] flex items-center gap-2"
        >
          <ShieldAlert className="h-4 w-4 text-[var(--status-danger)] shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && !data ? (
        <LoadingSkeleton rows={3} />
      ) : (
        data && (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[var(--gs-text-muted)]">
              <span>Epoch {data.epochQuarter}</span>
              <span>·</span>
              <span>Peers: {data.participatingPeersDisplay}</span>
              <span>·</span>
              <span>
                DP Budget: {data.dpBudget.epsilonSpent.toFixed(2)}/{data.dpBudget.epsilonCap.toFixed(2)} ε
              </span>
              <span>·</span>
              <span className={data.auditChain.valid ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}>
                {data.auditChain.valid
                  ? `Audit Chain Verified (${data.auditChain.totalEvents} events)`
                  : 'Audit Chain Alert'}
              </span>
            </div>

            {data.suppressed ? (
              <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-4 flex items-start gap-3 text-xs text-[var(--gs-text-secondary)]">
                <Lock className="h-4 w-4 text-[var(--status-warning)] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-[var(--gs-text-primary)]">
                    {bn
                      ? `গোপনীয়তা সুরক্ষার কারণে কোহর্ট স্থগিত (${data.suppressionReason})`
                      : `Cohort Distribution Suppressed (${data.suppressionReason})`}
                  </div>
                  <p className="mt-1">{data.suppressionDetail}</p>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-[var(--gs-border)] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] text-[var(--gs-text-muted)]">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'মেট্রিক' : 'National Readiness Dimension'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">p25</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">Median (p50)</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">p75</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">{bn ? 'সামগ্রিক গড়' : 'Aggregate Mean'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--gs-border)] font-mono tabular-nums">
                    {data.percentiles.map((band) => (
                      <tr key={band.metric}>
                        <td className="px-4 py-2.5 font-sans font-medium text-[var(--gs-text-primary)]">
                          {bn ? METRIC_LABELS[band.metric].bn : METRIC_LABELS[band.metric].en}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[var(--gs-text-secondary)]">{band.p25.toFixed(1)}%</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[var(--status-success)]">{band.p50.toFixed(1)}%</td>
                        <td className="px-4 py-2.5 text-right text-[var(--gs-text-secondary)]">{band.p75.toFixed(1)}%</td>
                        <td className="px-4 py-2.5 text-right text-[var(--accent-primary)]">{band.mean.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )
      )}
    </section>
  );
};
