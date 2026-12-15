import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  AiSigmaDraftApiResponse,
  approveDetectionRule,
  createDraftDetectionRule,
  deploySignedDetectionRule,
  DetectionRuleRecord,
  executeAndPersistRuleTestRun,
  generateAiSigmaDraftLive,
  listDetectionRules,
  submitRuleForApproval,
  validateAndPromoteDraft,
} from '../../lib/detectionStore';
import { DetectionTestCase } from '../../shared/detectionSchema';
import { SiemSeverity } from '../../shared/siemSchema';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const AiRuleBuilderView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [threatDescription, setThreatDescription] = useState(
    'Detect interactive /dev/tcp reverse shell or encoded PowerShell/bash sockets spawned inside web service containers targeting external ports 4444 or 9001',
  );
  const [targetLogSource, setTargetLogSource] = useState('linux / process_creation');
  const [desiredSeverity, setDesiredSeverity] = useState<SiemSeverity>('CRITICAL');

  const [aiDraft, setAiDraft] = useState<AiSigmaDraftApiResponse | null>(null);
  const [rules, setRules] = useState<DetectionRuleRecord[]>([]);
  const [loadingRules, setLoadingRules] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadRules = async (tid: string) => {
    if (!tid) return;
    setLoadingRules(true);
    try {
      const list = await listDetectionRules(tid);
      setRules(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load rules.');
    } finally {
      setLoadingRules(false);
    }
  };

  useEffect(() => {
    void loadRules(tenantId);
  }, [tenantId]);

  const handleGenerateAiRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || threatDescription.trim().length < 15) return;
    setBusy(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const draft = await generateAiSigmaDraftLive({
        threatDescription: threatDescription.trim(),
        targetLogSource,
        desiredSeverity,
        declaredClassification: 'OFFICIAL',
      });
      setAiDraft(draft);
      setActionMsg(
        `Gemini generated governed experimental Sigma draft ${draft.ruleCode} (SHA256=${draft.validation.ruleDigestSha256.slice(0, 12)}).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI Sigma draft generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraftToFirestore = async () => {
    if (!tenantId || !aiDraft) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const { ruleId } = await createDraftDetectionRule({
        tenantId,
        ruleCode: aiDraft.ruleCode,
        version: '1.0.0',
        titleEn: aiDraft.titleEn,
        titleBn: aiDraft.titleBn,
        engineType: 'SIGMA_OCSF_PIPELINE',
        severity: aiDraft.severity,
        confidence: 88,
        mitreTactic: aiDraft.mitreTactic,
        mitreTechniques: aiDraft.mitreTechniques,
        sigmaYaml: aiDraft.sigmaYaml,
        suppressionNotes: aiDraft.suppressionNotes,
        aiAssisted: true,
        aiInvocationSha256: aiDraft.aiGovernance.outputSha256,
        provenance: 'REAL',
        actorRole,
      });
      await loadRules(tenantId);
      setActionMsg(`Saved draft ${ruleId} to Firestore. Never auto-deployed — validate & test before approval.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to persist draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceRuleStage = async (rule: DetectionRuleRecord) => {
    if (!tenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      if (rule.status === 'DRAFT') {
        await validateAndPromoteDraft({
          tenantId,
          rule,
          sigmaYaml: rule.sigmaYaml,
          suppressionNotes: rule.suppressionNotes,
          actorRole,
        });
        setActionMsg(`Validated ${rule.ruleCode} -> VALIDATED.`);
      } else if (rule.status === 'VALIDATED') {
        const testCases: DetectionTestCase[] =
          aiDraft && aiDraft.ruleCode === rule.ruleCode && aiDraft.suggestedTestCases.length >= 2
            ? aiDraft.suggestedTestCases
            : [
                {
                  id: 'pos-1',
                  label: 'Positive telemetry matching primary indicators',
                  expectedMatch: true,
                  event: {
                    category: 'PROCESS_ACTIVITY',
                    sourceHost: 'web-node-01',
                    targetAsset: 'portal.gov.bd',
                    actorLabel: 'www-data',
                    action: 'exec.shell',
                    outcome: 'SUCCESS',
                    summary: `${rule.titleEn} /dev/tcp powershell bash suspicious process`,
                  },
                },
                {
                  id: 'neg-1',
                  label: 'Benign healthcheck probe',
                  expectedMatch: false,
                  event: {
                    category: 'PROCESS_ACTIVITY',
                    sourceHost: 'web-node-01',
                    targetAsset: 'portal.gov.bd',
                    actorLabel: 'systemd',
                    action: 'healthcheck',
                    outcome: 'SUCCESS',
                    summary: 'systemd[1]: healthcheck ok status=200 normal',
                  },
                },
              ];
        const report = await executeAndPersistRuleTestRun({
          tenantId,
          rule,
          testCases,
          actorRole,
        });
        setActionMsg(`Test run completed: ${report.summary} (passed=${report.passed}).`);
      } else if (rule.status === 'TESTED') {
        await submitRuleForApproval({ tenantId, rule, actorRole });
        setActionMsg(`Submitted ${rule.ruleCode} for dual-control approval.`);
      } else if (rule.status === 'PENDING_APPROVAL') {
        await approveDetectionRule({ tenantId, rule, actorRole });
        setActionMsg(`Approved ${rule.ruleCode} -> READY FOR SIGNED RELEASE.`);
      } else if (rule.status === 'APPROVED') {
        const sig = await deploySignedDetectionRule({ tenantId, rule, actorRole });
        setActionMsg(`Deployed signed rule ${rule.ruleCode} [sig=${sig.slice(0, 14)}].`);
      }
      await loadRules(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rule stage transition failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Governed AI Rule Builder"
        titleBn="AI সিগমা রুল বিল্ডারের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'গভর্নড AI সিগমা রুল বিল্ডার (লাইভ)' : 'Governed Sovereign AI Sigma Rule Builder (Live)'}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'Gemini দিয়ে সিগমা রুল ড্রাফট তৈরি → ReDoS/eBPF বিচ্ছিন্নতা যাচাই → পজিটিভ/নেগেটিভ টেস্ট → ডুয়াল-কন্ট্রোল সাইনড রিলিজ।'
              : 'Live Gemini Sigma drafting with ReDoS & kernel-eBPF separation checks, automated test runs, and 4-eyes signed deployment.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRules(tenantId)}
          disabled={loadingRules}
          className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingRules ? 'animate-spin' : ''}`} />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">{actionMsg}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={(e) => void handleGenerateAiRule(e)} className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 uppercase">
            <Sparkles className="w-4 h-4" />
            <span>{bn ? 'হুমকির বিবরণ লিখুন' : 'Synthesize Sigma Rule via Gemini'}</span>
          </div>
          <textarea
            rows={4}
            value={threatDescription}
            onChange={(e) => setThreatDescription(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0A0F1E] p-3 text-xs text-slate-100"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={targetLogSource}
              onChange={(e) => setTargetLogSource(e.target.value)}
              className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-1.5 text-xs text-slate-200"
            />
            <select
              value={desiredSeverity}
              onChange={(e) => setDesiredSeverity(e.target.value as SiemSeverity)}
              className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-1.5 text-xs text-slate-200"
            >
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded bg-cyan-500 hover:bg-cyan-400 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Calling Sovereign AI Gateway...' : bn ? 'Gemini দিয়ে সিগমা ড্রাফট তৈরি করুন' : 'Generate Governed Sigma Draft'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
          {aiDraft ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div>
                  <div className="font-mono text-xs font-bold text-cyan-400">{aiDraft.ruleCode}</div>
                  <div className="text-sm font-semibold text-slate-100">{bn ? aiDraft.titleBn : aiDraft.titleEn}</div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveDraftToFirestore()}
                  className="rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Save DRAFT to Firestore
                </button>
              </div>
              <pre className="rounded bg-[#0A0F1E] border border-slate-800 p-3 text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-64">
                {aiDraft.sigmaYaml}
              </pre>
              <div className="text-[11px] text-slate-400 font-mono">
                Validation: valid={String(aiDraft.validation.valid)} · eBPF Separated={String(aiDraft.validation.ebpfSeparated)} · Model={aiDraft.aiGovernance.modelId}
              </div>
            </>
          ) : (
            <div className="h-full min-h-[220px] flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-800 rounded">
              Generate a governed AI Sigma draft on the left to inspect its YAML, eBPF-separation proof, and test fixtures.
            </div>
          )}
        </div>
      </div>

      {/* Persisted Rule Lifecycle Table */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Tenant Detection Rules Pipeline ({rules.length})
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('detection_workbench')}
            className="text-xs text-cyan-400 hover:underline cursor-pointer"
          >
            Full Phase 4 Workbench →
          </button>
        </div>

        <div className="space-y-2">
          {rules.map((r) => (
            <div key={r.id} className="p-3 rounded bg-[#0A0F1E] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-mono font-bold text-cyan-300">
                  {r.ruleCode} v{r.version} · [{r.status}]
                </div>
                <div className="text-slate-300">{r.titleEn}</div>
              </div>
              {['DRAFT', 'VALIDATED', 'TESTED', 'PENDING_APPROVAL', 'APPROVED'].includes(r.status) ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAdvanceRuleStage(r)}
                  className="inline-flex items-center gap-1.5 rounded bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>
                    {r.status === 'DRAFT'
                      ? 'Validate'
                      : r.status === 'VALIDATED'
                        ? 'Run Tests'
                        : r.status === 'TESTED'
                          ? 'Submit Approval'
                          : r.status === 'PENDING_APPROVAL'
                            ? 'Approve'
                            : 'Sign & Deploy'}
                  </span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {r.status}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
