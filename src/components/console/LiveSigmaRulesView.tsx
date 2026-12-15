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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            {bn ? 'সক্রিয় সিগমা রুল ও কোরিলেশন ক্যাটালগ (লাইভ)' : 'Active Sovereign Sigma Rules & SIEM Correlators (Live)'}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {bn
              ? 'ফায়ারস্টোর detectionRules এবং কোর OCSF-1.1 বেসলাইন কোরিলেশন রুলসমূহ।'
              : 'Live Firestore detectionRules with SHA-256 integrity validation plus active OCSF-1.1 baseline correlation rules.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('detection_workbench')}
            className="inline-flex items-center gap-1.5 rounded bg-cyan-600 hover:bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <span>{bn ? 'ডিটেকশন ওয়ার্কবেঞ্চ' : 'Open Detection Workbench'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void loadRules(tenantId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Custom Tenant Detection Rules */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          {bn ? `টেন্যান্ট সিগমা রুলস (${rules.length})` : `Tenant Sigma Rules (${rules.length})`}
        </h2>

        {rules.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 text-xs text-slate-400">
            {bn
              ? 'কোনো কাস্টম সিগমা রুল এখনও সংরক্ষিত হয়নি। Detection Workbench বা AI Rule Builder থেকে তৈরি করুন।'
              : 'No tenant detection rules created yet. Create or AI-draft a Sigma rule in Detection Workbench or AI Rule Builder.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => {
              const liveCheck = validationMap[rule.id];
              return (
                <div key={rule.id} className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-400">
                      {rule.ruleCode} v{rule.version}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                        {rule.status}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          rule.severity === 'CRITICAL'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {rule.severity}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-100">
                    {bn && rule.titleBn ? rule.titleBn : rule.titleEn}
                  </h3>

                  <div className="text-[11px] font-mono text-slate-400">
                    Digest: {rule.ruleDigestSha256.slice(0, 20)}... · eBPF Separated: YES
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
                    <span className="font-mono text-cyan-300">
                      {rule.mitreTechniques.join(', ') || rule.mitreTactic}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleValidateLive(rule)}
                      disabled={validatingId === rule.id}
                      className="inline-flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-200 cursor-pointer"
                    >
                      <ShieldCheck className="w-3 h-3 text-emerald-400" />
                      <span>{validatingId === rule.id ? 'Checking...' : 'Verify Server Digest'}</span>
                    </button>
                  </div>

                  {liveCheck && (
                    <div
                      className={`p-2 rounded text-[11px] border ${
                        liveCheck.valid
                          ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-950/30 border-rose-500/30 text-rose-300'
                      }`}
                    >
                      {liveCheck.valid ? (
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified SHA-256 ({liveCheck.ruleDigestSha256.slice(0, 12)}) · ReDoS Safe: {String(liveCheck.redosSafe)}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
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
        <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
          {bn ? `সক্রিয় OCSF-1.1 বেসলাইন কোরিলেশন রুলস (${BASELINE_CORRELATION_RULES.length})` : `Active Server-Enforced OCSF-1.1 Baseline Rules (${BASELINE_CORRELATION_RULES.length})`}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BASELINE_CORRELATION_RULES.map((rule) => (
            <div key={rule.ruleId} className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-emerald-400">{rule.ruleId}</span>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                  {rule.severity}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">
                {bn ? rule.titleBn : rule.titleEn}
              </h3>
              <p className="text-xs text-slate-400">{rule.description}</p>
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-cyan-300">
                <span>{rule.mitreTechnique} ({rule.tactic})</span>
                <span className="text-slate-400">Threshold: ≥{rule.thresholdCount}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
