import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, CheckCircle2, ArrowUpRight, AlertTriangle } from 'lucide-react';
import {
  DetectionRuleRecord,
  listDetectionRules,
  SigmaValidationApiResponse,
  validateSigmaRuleLive,
} from '../../lib/detectionStore';
import { BASELINE_CORRELATION_RULES } from '../../shared/siemSchema';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  SeverityBadge,
  StatusBadge,
} from '../ui/PlatformPrimitives';

const RULE_STATUS_TONE: Record<string, 'nominal' | 'warning' | 'critical' | 'info' | 'neutral'> = {
  DRAFT: 'neutral',
  VALIDATED: 'info',
  TESTED: 'info',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'nominal',
  DEPLOYED: 'nominal',
  REJECTED: 'critical',
};

export const LiveSigmaRulesView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  bn,
  onNavigateTab,
}) => {
  const [rules, setRules] = useState<DetectionRuleRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [validationMap, setValidationMap] = useState<Record<string, SigmaValidationApiResponse>>({});
  const [validatingId, setValidatingId] = useState<string | null>(null);

  const loadRules = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listDetectionRules(tid);
      setRules(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load detection rules.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRules(tenantId);
  }, [tenantId]);

  const handleValidateLive = async (rule: DetectionRuleRecord) => {
    setValidatingId(rule.id);
    setErrorMsg(null);
    try {
      const res = await validateSigmaRuleLive(rule.sigmaYaml, rule.engineType);
      setValidationMap((prev) => ({ ...prev, [rule.id]: res }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live Sigma validation failed.');
    } finally {
      setValidatingId(null);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant to Inspect Live Detection Rules"
        titleBn="লাইভ ডিটেকশন রুল দেখতে টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {bn ? 'সক্রিয় সিগমা রুল ও কোরিলেশন ক্যাটালগ (লাইভ)' : 'Active Sovereign Sigma Rules & SIEM Correlators (Live)'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {bn
              ? 'ফায়ারস্টোর detectionRules এবং কোর OCSF-1.1 বেসলাইন কোরিলেশন রুলসমূহ।'
              : 'Live Firestore detectionRules with SHA-256 integrity validation plus active OCSF-1.1 baseline correlation rules.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('detection_workbench')}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer transition-colors"
          >
            <span>{bn ? 'ডিটেকশন ওয়ার্কবেঞ্চ' : 'Open Detection Workbench'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void loadRules(tenantId)}
            disabled={loading}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'ডিটেকশন রুল ত্রুটি' : 'Detection Rules Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় চেষ্টা' : 'Retry'}
          onRetry={() => void loadRules(tenantId)}
        />
      )}

      {/* Custom Tenant Detection Rules */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
          {bn ? `টেন্যান্ট সিগমা রুলস (${rules.length})` : `Tenant Sigma Rules (${rules.length})`}
        </h2>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : rules.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো কাস্টম সিগমা রুল সংরক্ষিত হয়নি' : 'No Tenant Detection Rules Yet'}
            description={
              bn
                ? 'Detection Workbench বা AI Rule Builder থেকে নতুন সিগমা রুল তৈরি ও যাচাই করুন।'
                : 'Create or AI-draft a Sigma rule in the Detection Workbench or AI Rule Builder.'
            }
            actionLabel={bn ? 'AI রুল বিল্ডার খুলুন' : 'Open AI Rule Builder'}
            onAction={() => onNavigateTab('ai_rule_builder')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => {
              const liveCheck = validationMap[rule.id];
              return (
                <div
                  key={rule.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">
                      {rule.ruleCode} v{rule.version}
                    </span>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={rule.status} tone={RULE_STATUS_TONE[rule.status] || 'neutral'} />
                      <SeverityBadge level={rule.severity} bn={bn} />
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {bn && rule.titleBn ? rule.titleBn : rule.titleEn}
                  </h3>

                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    Digest: {rule.ruleDigestSha256.slice(0, 20)}... · eBPF Separated: YES
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-[11px]">
                    <span className="font-mono text-[var(--accent-primary)]">
                      {rule.mitreTechniques.join(', ') || rule.mitreTactic}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleValidateLive(rule)}
                      disabled={validatingId === rule.id}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] hover:border-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <ShieldCheck className="w-3 h-3 text-[var(--status-success)]" aria-hidden="true" />
                      <span>
                        {validatingId === rule.id
                          ? bn ? 'যাচাই হচ্ছে...' : 'Checking...'
                          : bn ? 'সার্ভার ডাইজেস্ট যাচাই' : 'Verify Server Digest'}
                      </span>
                    </button>
                  </div>

                  {liveCheck && (
                    <div
                      className={`p-2.5 rounded-md text-[11px] border ${
                        liveCheck.valid
                          ? 'bg-[var(--status-success-bg)] border-[var(--status-success-border)] text-[var(--status-success)]'
                          : 'bg-[var(--status-danger-bg)] border-[var(--status-danger-border)] text-[var(--status-danger)]'
                      }`}
                    >
                      {liveCheck.valid ? (
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Verified SHA-256 ({liveCheck.ruleDigestSha256.slice(0, 12)}) · ReDoS Safe: {String(liveCheck.redosSafe)}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {liveCheck.errors.join('; ')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Engine Baseline Correlators */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--status-success)]">
          {bn
            ? `সক্রিয় OCSF-1.1 বেসলাইন কোরিলেশন রুলস (${BASELINE_CORRELATION_RULES.length})`
            : `Active Server-Enforced OCSF-1.1 Baseline Rules (${BASELINE_CORRELATION_RULES.length})`}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BASELINE_CORRELATION_RULES.map((rule) => (
            <div
              key={rule.ruleId}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[var(--status-success)]">{rule.ruleId}</span>
                <SeverityBadge level={rule.severity} bn={bn} />
              </div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? rule.titleBn : rule.titleEn}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">{rule.description}</p>
              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono text-[var(--accent-primary)]">
                <span>
                  {rule.mitreTechnique} ({rule.tactic})
                </span>
                <span className="text-[var(--text-muted)]">Threshold: ≥{rule.thresholdCount}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
