import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import {
  MetricKey,
  SectorCategory,
  TenantFederatedOverviewResponse,
  fetchTenantBenchmarkOverview,
  submitTenantLocalMetricsApi,
  updateFederatedConsentApi,
} from '../../lib/federatedBenchmarkClient';
import { ErrorState, LoadingSkeleton, StatusBadge } from '../ui/PlatformPrimitives';
import { ReauthenticationDialog } from '../ui/SecurityDialogs';

export interface FederatedBenchmarkTenantPanelProps {
  tenantId: string;
  tenantName?: string;
  bn: boolean;
  operatorEmail?: string;
}

const SECTORS: { id: SectorCategory; labelEn: string; labelBn: string }[] = [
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

export const FederatedBenchmarkTenantPanel: React.FC<FederatedBenchmarkTenantPanelProps> = ({
  tenantId,
  tenantName,
  bn,
  operatorEmail = '',
}) => {
  const [data, setData] = useState<TenantFederatedOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [sectorCategory, setSectorCategory] = useState<SectorCategory>('PUBLIC_ADMIN');
  const [purposeScope, setPurposeScope] = useState(
    'Authorized quarterly national resilience readiness benchmarking without raw tenant exposure.',
  );
  const [allowDp, setAllowDp] = useState(true);

  const [reauth, setReauth] = useState<{
    open: boolean;
    label: string;
    onVerified: (assertion: string) => void;
  }>({ open: false, label: '', onVerified: () => {} });

  const loadOverview = useCallback(async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchTenantBenchmarkOverview({ tenantId: tid });
      setData(res);
      if (res.consent) {
        setSectorCategory(res.consent.sectorCategory);
        setPurposeScope(res.consent.purposeScope);
        setAllowDp(res.consent.allowDifferentialPrivacy);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load federated benchmark posture.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(tenantId);
  }, [tenantId, loadOverview]);

  const handleToggleConsent = (nextStatus: 'OPTED_IN' | 'OPTED_OUT') => {
    setReauth({
      open: true,
      label:
        nextStatus === 'OPTED_IN'
          ? bn
            ? 'ফেডারেটেড ঝুঁকি বেঞ্চমার্কিংয়ে অংশগ্রহণ সম্মতি (Opt-In)'
            : 'Approve Federated Risk Benchmarking Opt-In'
          : bn
            ? 'ফেডারেটেড বেঞ্চমার্কিং সম্মতি প্রত্যাহার (Opt-Out)'
            : 'Revoke Federated Risk Benchmarking Consent',
      onVerified: (assertion) => {
        void (async () => {
          setBusy('consent');
          setErrorMsg(null);
          setNoticeMsg(null);
          try {
            await updateFederatedConsentApi({
              tenantId,
              sectorCategory,
              optInStatus: nextStatus,
              purposeScope,
              allowDifferentialPrivacy: allowDp,
              mfaAssertion: assertion,
            });
            setNoticeMsg(
              nextStatus === 'OPTED_IN'
                ? bn
                  ? 'MFA যাচাইসহ ফেডারেশন সম্মতি সক্রিয় হয়েছে।'
                  : 'Federation participation consent approved with MFA verification.'
                : bn
                  ? 'অংশগ্রহণ সম্মতি প্রত্যাহার করা হয়েছে।'
                  : 'Federation consent revoked. Tenant excluded from future cohorts.',
            );
            await loadOverview(tenantId);
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to update federation consent.');
          } finally {
            setBusy(null);
          }
        })();
      },
    });
  };

  const handleSubmitLocalPreview = async () => {
    if (!data) return;
    setBusy('submit');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const snap = await submitTenantLocalMetricsApi({
        tenantId,
        epochQuarter: data.epochQuarter,
        metrics: data.localPreview.metrics,
      });
      setNoticeMsg(
        bn
          ? `শুধুমাত্র স্কেলার ভেক্টর (${data.epochQuarter}) ফেডারেশনে জমা হয়েছে (${snap.sourceDigestSha256.slice(0, 14)}…)।`
          : `Scalar-only readiness vector submitted for ${data.epochQuarter} (digest ${snap.sourceDigestSha256.slice(0, 14)}…).`,
      );
      await loadOverview(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit scalar risk vector.');
    } finally {
      setBusy(null);
    }
  };

  const isOptedIn = data?.consent?.optInStatus === 'OPTED_IN';
  const bandByMetric = new Map((data?.cohortComparison.percentiles || []).map((p) => [p.metric, p]));

  return (
    <div className="space-y-5">
      {/* Privacy Architecture Boundary Notice */}
      <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 flex items-start gap-3">
        <Lock className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">
            {bn ? 'গোপনীয়তা-সুরক্ষিত ফেডারেশন গ্যারান্টি: ' : 'Local-Compute Privacy Guarantee: '}
          </span>
          {bn
            ? 'কোনো কাঁচা লগ, IP ঠিকানা, ইনসিডেন্ট বিবরণ বা হোস্টনেম টেন্যান্টের বাইরে পাঠানো হয় না। শুধুমাত্র ০–১০০ স্কেলার অনুপাত ও অনুমোদিত কোহর্ট পার্সেন্টাইল আদান-প্রদান হয়।'
            : 'Raw logs, incidents, IPs, hostnames, and vulnerabilities remain strictly inside tenant isolation. Only approved 0–100 scalar ratios are shared when opted in.'}
        </div>
      </div>

      {/* Consent & Controls Header */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'ক্রস-এজেন্সি ফেডারেটেড ঝুঁকি বেঞ্চমার্কিং' : 'Cross-Agency Federated Risk Benchmarking'}
              </h2>
              {tenantName && <span className="text-xs font-mono text-[var(--text-muted)]">· {tenantName}</span>}
              {data && (
                <StatusBadge
                  label={isOptedIn ? 'OPTED_IN' : 'OPTED_OUT'}
                  tone={isOptedIn ? 'nominal' : 'neutral'}
                />
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'টেন্যান্ট-ভিত্তিক স্কেলার ঝুঁকি প্রিভিউ, MFA সম্মতি নিয়ন্ত্রণ এবং ন্যূনতম কোহর্ট থ্রেশহোল্ডসহ পিয়ার তুলনা।'
                : 'Preview your agency’s locally computed readiness vector prior to submission and compare against privacy-gated peer cohorts.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadOverview(tenantId)}
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
            {isOptedIn && data && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleSubmitLocalPreview()}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'স্কেলার ভেক্টর জমা দিন' : 'Submit Scalar Snapshot'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Governance Consent Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs items-end">
          <label className="md:col-span-3 space-y-1 block">
            <span className="text-[var(--text-secondary)]">{bn ? 'সেক্টর ক্যাটাগরি' : 'Sector Cohort'}</span>
            <select
              value={sectorCategory}
              onChange={(e) => setSectorCategory(e.target.value as SectorCategory)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            >
              {SECTORS.map((s) => (
                <option key={s.id} value={s.id}>
                  {bn ? s.labelBn : s.labelEn}
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-5 space-y-1 block">
            <span className="text-[var(--text-secondary)]">{bn ? 'তথ্য বিনিময়ের উদ্দেশ্য' : 'Purpose Limitation Scope'}</span>
            <input
              value={purposeScope}
              onChange={(e) => setPurposeScope(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
          <label className="md:col-span-2 inline-flex items-center gap-2 py-2 cursor-pointer text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={allowDp}
              onChange={(e) => setAllowDp(e.target.checked)}
            />
            <span className="font-mono text-[11px]">Laplace DP</span>
          </label>
          <div className="md:col-span-2 flex justify-end">
            {isOptedIn ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => handleToggleConsent('OPTED_OUT')}
                className="w-full min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--status-danger-border)] px-3 py-2 text-xs font-medium text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer disabled:opacity-50"
              >
                <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'সম্মতি প্রত্যাহার' : 'Revoke Opt-In'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy !== null || purposeScope.trim().length < 12}
                onClick={() => handleToggleConsent('OPTED_IN')}
                className="w-full min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--status-success)] hover:opacity-90 px-3 py-2 text-xs font-semibold text-[var(--status-success-fg)] cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'অংশগ্রহণ অনুমোদন (MFA)' : 'Approve Opt-In (MFA)'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'বেঞ্চমার্ক ত্রুটি' : 'Benchmark Error'}
          message={errorMsg}
          retryLabel={bn ? 'রিফ্রেশ' : 'Refresh'}
          onRetry={() => void loadOverview(tenantId)}
        />
      )}
      {noticeMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 flex items-center gap-2 text-xs text-[var(--text-primary)]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)] shrink-0" aria-hidden="true" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {loading && !data ? (
        <LoadingSkeleton rows={4} />
      ) : (
        data && (
          <>
            {/* Epoch, Digest & DP Budget Meta Line */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[var(--text-muted)] px-1">
              <span>Epoch {data.epochQuarter}</span>
              <span>·</span>
              <span>Preview SHA-256: {data.localPreview.sourceDigestSha256.slice(0, 14)}…</span>
              <span>·</span>
              <span>
                DP Budget: {data.cohortComparison.dpBudget.epsilonSpent.toFixed(2)}/
                {data.cohortComparison.dpBudget.epsilonCap.toFixed(2)} ε spent
              </span>
              <span>·</span>
              <span>
                Cohort Threshold: k ≥ {data.cohortComparison.minCohortThreshold} (floor {data.cohortComparison.hardFloor})
              </span>
            </div>

            {/* Cohort Privacy Suppression Banner */}
            {data.cohortComparison.suppressed && (
              <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {data.cohortComparison.suppressionReason}:{' '}
                </span>
                {data.cohortComparison.suppressionDetail}
              </div>
            )}

            {/* Pre-Submission Local Preview + Anonymized Peer Band Comparison Table */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'মেট্রিক ডোমেইন' : 'Readiness Metric (0–100%)'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">{bn ? 'স্থানীয় প্রিভিউ' : 'Tenant Local Preview'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">{bn ? 'জমা দেওয়া মান' : 'Submitted'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">Peer p25</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">Peer Median (p50)</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">Peer p75</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                    {(Object.keys(METRIC_LABELS) as MetricKey[]).map((key) => {
                      const localVal = data.localPreview.metrics[key];
                      const subVal = data.submittedSnapshot?.metrics[key];
                      const band = bandByMetric.get(key);
                      return (
                        <tr key={key} className="hover:bg-[var(--surface-secondary)]/50">
                          <td className="px-4 py-2.5 font-sans font-medium text-[var(--text-primary)]">
                            {bn ? METRIC_LABELS[key].bn : METRIC_LABELS[key].en}
                          </td>
                          <td className="px-4 py-2.5 text-right text-[var(--accent-primary)] font-semibold">
                            {localVal.toFixed(1)}%
                          </td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-secondary)]">
                            {subVal !== undefined ? `${subVal.toFixed(1)}%` : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-secondary)]">
                            {band ? `${band.p25.toFixed(1)}%` : 'Suppressed'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-[var(--status-success)]">
                            {band ? `${band.p50.toFixed(1)}%` : 'Suppressed'}
                          </td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-secondary)]">
                            {band ? `${band.p75.toFixed(1)}%` : 'Suppressed'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      )}

      <ReauthenticationDialog
        open={reauth.open}
        actionLabel={reauth.label}
        actionScope="PRIVILEGED"
        operatorEmail={operatorEmail}
        bn={bn}
        onClose={() => setReauth((prev) => ({ ...prev, open: false }))}
        onVerified={(assertion) => {
          const fn = reauth.onVerified;
          setReauth((prev) => ({ ...prev, open: false }));
          fn(assertion);
        }}
      />
    </div>
  );
};
