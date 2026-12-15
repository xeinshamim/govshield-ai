import React, { useState } from 'react';
import {
  Sparkles,
  Save,
  Copy,
  Download,
  Trash2,
  AlertCircle,
  FileCode2,
  Clock,
  Check,
} from 'lucide-react';
import {
  ATTACK_SCENARIO_PRESETS,
  DAY30_CHECKLIST,
  KPI_GATES,
  PHASES,
} from '../data/masterPlanData';
import { ForensicReportRecord, useWorkspace } from '../context/WorkspaceContext';
import { authFetch } from '../lib/firebase';
import {
  AiClassificationTier,
  fetchVerifiedSession,
  listAccessibleTenants,
  parseApiError,
  recordAiInvocation,
} from '../lib/foundationStore';

type AnalysisMode = 'forensic_report' | 'stride_assessment' | 'gate_audit';

interface ForensicProvenance {
  classificationTier: AiClassificationTier;
  inputSha256: string;
  outputSha256: string;
  modelIdentifier: string;
  promptVersion: string;
  analystVerificationRequired: true;
  reviewStatus: 'PENDING_REVIEW';
  generatedAt: string;
  redactedEntitiesCount: number;
}

interface GeneratedDraft {
  mode: AnalysisMode;
  scenarioKey: string;
  titleBn: string;
  titleEn: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  summaryBn: string;
  summaryEn: string;
  verifiedFacts?: string[];
  aiHypotheses?: string[];
  alternativeExplanations?: string[];
  unknowns?: string[];
  mitreTechniques: string[];
  containmentStepsBn: string[];
  containmentStepsEn: string[];
  sigmaRuleDraft: string;
  provenance?: ForensicProvenance;
}

export const ForensicStudioView: React.FC = () => {
  const {
    language,
    taskStatuses,
    checklistDone,
    gateStatuses,
    forensicReports,
    saveForensicReport,
    deleteForensicReport,
    notify,
  } = useWorkspace();
  const bn = language === 'bn';

  const [mode, setMode] = useState<AnalysisMode>('forensic_report');
  const [scenarioKey, setScenarioKey] = useState<string>(ATTACK_SCENARIO_PRESETS[0].key);
  const [contextText, setContextText] = useState<string>(ATTACK_SCENARIO_PRESETS[0].promptBn);
  const [declaredClassification, setDeclaredClassification] = useState<AiClassificationTier>('OFFICIAL');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<GeneratedDraft | null>(null);
  const [reportLangView, setReportLangView] = useState<'bilingual' | 'bn' | 'en'>('bilingual');
  const [copiedSigma, setCopiedSigma] = useState(false);
  const [saving, setSaving] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');

  const selectPreset = (presetKey: string) => {
    const found = ATTACK_SCENARIO_PRESETS.find((p) => p.key === presetKey);
    if (!found) return;
    setMode(found.mode);
    setScenarioKey(found.key);
    setContextText(language === 'bn' ? found.promptBn : found.promptEn);
    setErrorMsg(null);
  };

  const buildExecutionSnapshot = () => {
    const allTasks = PHASES.flatMap((p) => p.tasks);
    const doneTasks = allTasks.filter((t) => taskStatuses[t.id] === 'done').length;
    const day30Done = DAY30_CHECKLIST.filter((i) => checklistDone[i.id]).length;
    const clearedGates = KPI_GATES.filter((g) => gateStatuses[g.id] === 'cleared').map((g) => g.code);
    return `Roadmap Tasks Done: ${doneTasks}/${allTasks.length}; Day-30 Checklist: ${day30Done}/${DAY30_CHECKLIST.length}; Cleared Gates: ${clearedGates.length > 0 ? clearedGates.join(', ') : 'None yet'}`;
  };

  const handleGenerate = async () => {
    if (contextText.trim().length < 10) {
      setErrorMsg(
        bn
          ? 'বিশ্লেষণের জন্য কমপক্ষে ১০ অক্ষরের টেলিমেট্রি বা প্রেক্ষাপট লিখুন।'
          : 'Please enter at least 10 characters of telemetry or context.',
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const response = await authFetch('/api/ai/analyze', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          scenarioKey,
          contextText: contextText.trim(),
          executionSnapshot: buildExecutionSnapshot(),
          declaredClassification,
        }),
      });

      if (!response.ok) {
        const problemMsg = await parseApiError(response);
        throw new Error(problemMsg);
      }

      const data = await response.json();
      const draft: GeneratedDraft = {
        mode: data.mode,
        scenarioKey: data.scenarioKey,
        ...data.result,
      };
      setActiveReport(draft);

      // Persist governed AI invocation into active sovereign tenant ledger if initialized
      if (draft.provenance) {
        try {
          const sess = await fetchVerifiedSession();
          const accessible = await listAccessibleTenants(sess.identity.isPlatformAdmin);
          if (accessible.length > 0) {
            await recordAiInvocation({
              tenantId: accessible[0].tenantId,
              mode: draft.mode,
              scenarioKey: draft.scenarioKey,
              classificationTier: draft.provenance.classificationTier,
              redactedCount: draft.provenance.redactedEntitiesCount,
              inputSha256: draft.provenance.inputSha256,
              outputSha256: draft.provenance.outputSha256,
              modelId: draft.provenance.modelIdentifier,
              promptVersion: draft.provenance.promptVersion,
              actorRole: sess.identity.roles[0] || 'SOC_ANALYST',
            });
            notify(
              bn
                ? 'AI ইনভোকেশন SHA-256 প্রোভেন্যান্সসহ অডিট লেজারে নথিভুক্ত হয়েছে।'
                : 'AI invocation logged to WORM audit ledger (PENDING_REVIEW).',
            );
          }
        } catch {
          // Non-fatal if tenant is not bootstrapped yet
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected analysis error';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveArchive = async () => {
    if (!activeReport) return;
    setSaving(true);
    try {
      await saveForensicReport(activeReport);
    } finally {
      setSaving(false);
    }
  };

  const handleCopySigma = async () => {
    if (!activeReport?.sigmaRuleDraft) return;
    await navigator.clipboard.writeText(activeReport.sigmaRuleDraft);
    setCopiedSigma(true);
    notify(bn ? 'YAML রুল ক্লিপবোর্ডে কপি হয়েছে' : 'YAML rule copied to clipboard');
    window.setTimeout(() => setCopiedSigma(false), 1800);
  };

  const handleExportMarkdown = () => {
    if (!activeReport) return;
    const md = [
      `# ${activeReport.titleBn}`,
      `## ${activeReport.titleEn}`,
      ``,
      `- **Mode:** ${activeReport.mode}`,
      `- **Severity:** ${activeReport.severity.toUpperCase()}`,
      `- **Scenario:** ${activeReport.scenarioKey}`,
      ``,
      `### বাংলা বিশ্লেষণ (Bengali Summary)`,
      activeReport.summaryBn,
      ``,
      `### English Technical Summary`,
      activeReport.summaryEn,
      ``,
      `### MITRE ATT&CK / STRIDE Vectors`,
      ...activeReport.mitreTechniques.map((m) => `- ${m}`),
      ``,
      `### প্রতিকার পদক্ষেপ (Containment — BN)`,
      ...activeReport.containmentStepsBn.map((s, i) => `${i + 1}. ${s}`),
      ``,
      `### Containment & Remediation Steps (EN)`,
      ...activeReport.containmentStepsEn.map((s, i) => `${i + 1}. ${s}`),
      ``,
      `### Sigma / Policy YAML Draft`,
      '```yaml',
      activeReport.sigmaRuleDraft,
      '```',
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `govshield-${activeReport.scenarioKey}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openArchivedReport = (rep: ForensicReportRecord) => {
    setActiveReport({
      mode: rep.mode,
      scenarioKey: rep.scenarioKey,
      titleBn: rep.titleBn,
      titleEn: rep.titleEn,
      severity: rep.severity,
      summaryBn: rep.summaryBn,
      summaryEn: rep.summaryEn,
      mitreTechniques: rep.mitreTechniques,
      containmentStepsBn: rep.containmentStepsBn,
      containmentStepsEn: rep.containmentStepsEn,
      sigmaRuleDraft: rep.sigmaRuleDraft,
    });
  };

  const filteredArchive = forensicReports.filter((r) => {
    if (!archiveSearch.trim()) return true;
    const q = archiveSearch.toLowerCase();
    return `${r.titleBn} ${r.titleEn} ${r.scenarioKey} ${r.mode}`.toLowerCase().includes(q);
  });

  const severityStyle = (sev: GeneratedDraft['severity']) => {
    if (sev === 'critical') return 'text-red-400';
    if (sev === 'high') return 'text-amber-400';
    if (sev === 'medium') return 'text-cyan-400';
    return 'text-emerald-400';
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-800">
        <h1 className="text-2xl font-bold text-slate-100">
          {bn
            ? 'লাইভ বাইলিঙ্গুয়াল AI ফরেনসিক ও থ্রেট অ্যানালাইসিস স্টুডিও'
            : 'Live Bilingual AI Forensic & Threat Analysis Studio'}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          {bn
            ? 'ধাপ ৩.৭ ফরেনসিক রিপোর্ট, ধাপ ২ STRIDE থ্রেট মডেল এবং KPI গেট অডিট তৈরি করে ক্লাউড আর্কাইভে সংরক্ষণ করুন।'
            : 'Generate Phase 3.7 bilingual forensic reports, Phase 2 STRIDE assessments, and KPI gate readiness audits.'}
        </p>
      </div>

      {/* Preset Scenario Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        {ATTACK_SCENARIO_PRESETS.map((preset) => {
          const active = scenarioKey === preset.key;
          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => selectPreset(preset.key)}
              className={`min-h-[44px] text-left p-4 rounded-lg border transition-colors cursor-pointer space-y-1.5 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                active
                  ? 'bg-cyan-500/10 border-cyan-500/60'
                  : 'bg-[#111827] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="text-xs font-semibold text-slate-100 leading-snug">
                {preset.label[language]}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {preset.subtitle[language]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Split: Input Workbench + Output Viewer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Input Controls */}
        <section className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              {bn ? 'বিশ্লেষণের ধরন' : 'Analysis Mode'}
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md">
              {(
                [
                  ['forensic_report', bn ? 'ফরেনসিক রিপোর্ট' : 'Forensic'],
                  ['stride_assessment', bn ? 'STRIDE মডেল' : 'STRIDE'],
                  ['gate_audit', bn ? 'গেট অডিট' : 'Gate Audit'],
                ] as const
              ).map(([mKey, mLabel]) => (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => setMode(mKey)}
                  className={`min-h-[36px] py-2 px-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                    mode === mKey
                      ? 'bg-[#162033] text-cyan-300 border border-slate-700'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {mLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="classification-tier" className="block text-xs font-semibold text-slate-300">
              {bn ? 'তথ্যের শ্রেণিবিন্যাস স্তর (Data Classification)' : 'Declared Data Classification Tier'}
            </label>
            <select
              id="classification-tier"
              value={declaredClassification}
              onChange={(e) => setDeclaredClassification(e.target.value as AiClassificationTier)}
              className="w-full min-h-[38px] rounded-md border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none"
            >
              <option value="PUBLIC">PUBLIC — External AI Gateway Permitted</option>
              <option value="OFFICIAL">OFFICIAL — Redacted Gateway Permitted</option>
              <option value="CONFIDENTIAL">CONFIDENTIAL — Strict PII Redaction Enforced</option>
              <option value="RESTRICTED">RESTRICTED — External Egress Blocked (HTTP 403)</option>
              <option value="SECRET">SECRET — External Egress Blocked (HTTP 403)</option>
            </select>
            {(declaredClassification === 'RESTRICTED' || declaredClassification === 'SECRET') && (
              <p className="text-[11px] text-amber-300 leading-relaxed">
                {bn
                  ? 'নীতি সতর্কতা: RESTRICTED এবং SECRET ডেটা বহিরাগত AI গেটওয়েতে পাঠানো ব্লক করা আছে।'
                  : 'Policy notice: RESTRICTED and SECRET payloads are denied external AI egress by server policy (HTTP 403).'}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="forensic-context" className="text-xs font-semibold text-slate-300">
                {bn ? 'টেলিমেট্রি / লগ / থ্রেট প্রেক্ষাপট' : 'Telemetry / Log / Architecture Context'}
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {contextText.length}/4000
              </span>
            </div>
            <textarea
              id="forensic-context"
              rows={8}
              maxLength={4000}
              value={contextText}
              onChange={(e) => setContextText(e.target.value)}
              placeholder={
                bn
                  ? 'সন্দেহজনক eBPF ইভেন্ট, নেটওয়ার্ক লগ বা আর্কিটেকচারের বিবরণ লিখুন...'
                  : 'Paste suspicious eBPF events, network telemetry, or architecture scope...'
              }
              className="w-full p-3 text-sm bg-[#0B1120] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 leading-relaxed"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-500/10 border border-red-500/40 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            <Sparkles className="w-4 h-4" />
            {loading
              ? bn
                ? 'বাইলিঙ্গুয়াল AI বিশ্লেষণ তৈরি হচ্ছে...'
                : 'Generating Bilingual Analysis...'
              : bn
                ? 'বাইলিঙ্গুয়াল ফরেনসিক রিপোর্ট তৈরি করুন'
                : 'Generate Bilingual Report'}
          </button>
        </section>

        {/* Right: Structured Bilingual Report Viewer */}
        <section className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-4 animate-pulse">
              <div className="h-5 w-2/3 bg-slate-800 rounded" />
              <div className="h-3 w-1/3 bg-slate-800 rounded" />
              <div className="space-y-2 pt-3">
                <div className="h-3 w-full bg-slate-800 rounded" />
                <div className="h-3 w-11/12 bg-slate-800 rounded" />
                <div className="h-3 w-4/5 bg-slate-800 rounded" />
              </div>
              <div className="h-32 w-full bg-slate-900 border border-slate-800 rounded mt-4" />
            </div>
          ) : !activeReport ? (
            <div className="p-10 text-center space-y-3">
              <FileCode2 className="w-9 h-9 text-slate-600 mx-auto" />
              <h3 className="text-base font-semibold text-slate-200">
                {bn ? 'রিপোর্ট প্রিভিউ প্রস্তুত' : 'Ready to Generate Report'}
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                {bn
                  ? 'উপরের ৩টি ধাপ-৩ অ্যাটাক সিনারিওর যেকোনো একটি নির্বাচন করুন অথবা নিজস্ব টেলিমেট্রি লিখে লাইভ বাইলিঙ্গুয়াল বিশ্লেষণ চালান।'
                  : 'Select one of the Phase 3 attack scenarios above or enter custom telemetry to run a live bilingual forensic analysis.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {/* Report Header */}
              <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className={`font-semibold uppercase ${severityStyle(activeReport.severity)}`}>
                      {activeReport.severity}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400">{activeReport.mode}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400">{activeReport.scenarioKey}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-100">{activeReport.titleBn}</h2>
                  <p className="text-sm font-medium text-slate-300">{activeReport.titleEn}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveArchive()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? (bn ? 'সেভ হচ্ছে...' : 'Saving...') : bn ? 'আর্কাইভে সেভ' : 'Save to Archive'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Markdown
                  </button>
                </div>
              </div>

              {/* Language View Switcher */}
              <div className="px-5 py-3 bg-[#0F172A]/60 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">
                  {bn ? 'রিপোর্ট প্রদর্শনের ভাষা' : 'Report Display View'}
                </span>
                <div className="flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md">
                  {(
                    [
                      ['bilingual', bn ? 'দ্বিভাষিক (BN+EN)' : 'Bilingual'],
                      ['bn', 'বাংলা'],
                      ['en', 'English'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReportLangView(key)}
                      className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                        reportLangView === key
                          ? 'bg-[#162033] text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Executive & Technical Summaries */}
              <div className="p-5 space-y-5">
                {activeReport.provenance && (
                  <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3.5 text-[11px] font-mono text-slate-300 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-amber-300 font-semibold">
                        {activeReport.provenance.reviewStatus} · ANALYST SIGN-OFF REQUIRED
                      </span>
                      <span className="text-cyan-400">
                        {activeReport.provenance.classificationTier} · Redacted: {activeReport.provenance.redactedEntitiesCount}
                      </span>
                    </div>
                    <div className="text-slate-400 truncate">
                      Model: {activeReport.provenance.modelIdentifier} ({activeReport.provenance.promptVersion})
                    </div>
                    <div className="text-slate-500 truncate">
                      Input SHA-256: {activeReport.provenance.inputSha256}
                    </div>
                    <div className="text-slate-500 truncate">
                      Output SHA-256: {activeReport.provenance.outputSha256}
                    </div>
                  </div>
                )}

                {(reportLangView === 'bilingual' || reportLangView === 'bn') && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-cyan-400">
                      বাংলা ফরেনসিক ও নির্বাহী সারসংক্ষেপ
                    </h3>
                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {activeReport.summaryBn}
                    </p>
                  </div>
                )}

                {(reportLangView === 'bilingual' || reportLangView === 'en') && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-cyan-400">
                      English Technical & Executive Summary
                    </h3>
                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {activeReport.summaryEn}
                    </p>
                  </div>
                )}

                {(activeReport.verifiedFacts?.length || activeReport.aiHypotheses?.length || activeReport.unknowns?.length) ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800 text-xs">
                    {activeReport.verifiedFacts && activeReport.verifiedFacts.length > 0 && (
                      <div className="space-y-1.5">
                        <h3 className="font-semibold text-emerald-400">
                          {bn ? 'যাচাইকৃত তথ্য (Verified Facts)' : 'Verified Facts (From Input)'}
                        </h3>
                        <ul className="list-disc list-inside space-y-1 text-slate-300 leading-relaxed">
                          {activeReport.verifiedFacts.map((fact, idx) => (
                            <li key={idx}>{fact}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeReport.aiHypotheses && activeReport.aiHypotheses.length > 0 && (
                      <div className="space-y-1.5">
                        <h3 className="font-semibold text-amber-300">
                          {bn ? 'AI অনুমান (Verification Required)' : 'AI Hypotheses (Requires Verification)'}
                        </h3>
                        <ul className="list-disc list-inside space-y-1 text-slate-300 leading-relaxed">
                          {activeReport.aiHypotheses.map((hyp, idx) => (
                            <li key={idx}>{hyp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeReport.alternativeExplanations && activeReport.alternativeExplanations.length > 0 && (
                      <div className="space-y-1.5">
                        <h3 className="font-semibold text-slate-300">
                          {bn ? 'বিকল্প ব্যাখ্যা' : 'Alternative Explanations'}
                        </h3>
                        <ul className="list-disc list-inside space-y-1 text-slate-400 leading-relaxed">
                          {activeReport.alternativeExplanations.map((alt, idx) => (
                            <li key={idx}>{alt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeReport.unknowns && activeReport.unknowns.length > 0 && (
                      <div className="space-y-1.5">
                        <h3 className="font-semibold text-slate-300">
                          {bn ? 'অজানা ও অনুপস্থিত টেলিমেট্রি' : 'Unknowns & Telemetry Gaps'}
                        </h3>
                        <ul className="list-disc list-inside space-y-1 text-slate-400 leading-relaxed">
                          {activeReport.unknowns.map((unk, idx) => (
                            <li key={idx}>{unk}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* MITRE ATT&CK / STRIDE Vectors */}
                {activeReport.mitreTechniques.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <h3 className="text-xs font-semibold text-slate-300">
                      {bn ? 'MITRE ATT&CK / STRIDE ম্যাপিং' : 'MITRE ATT&CK / STRIDE Mapping'}
                    </h3>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono text-slate-200">
                      {activeReport.mitreTechniques.map((tech, idx) => (
                        <li
                          key={idx}
                          className="px-3 py-2 rounded bg-[#0B1120] border border-slate-800"
                        >
                          {tech}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Containment Steps */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                  {(reportLangView === 'bilingual' || reportLangView === 'bn') && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-emerald-400">
                        প্রাথমিক প্রতিকার ও কন্টেইনমেন্ট (বাংলা)
                      </h3>
                      <ol className="space-y-1.5 text-xs text-slate-200 list-decimal list-inside leading-relaxed">
                        {activeReport.containmentStepsBn.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {(reportLangView === 'bilingual' || reportLangView === 'en') && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-emerald-400">
                        Prioritized Containment Steps (English)
                      </h3>
                      <ol className="space-y-1.5 text-xs text-slate-200 list-decimal list-inside leading-relaxed">
                        {activeReport.containmentStepsEn.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>

                {/* Sigma YAML Draft */}
                {activeReport.sigmaRuleDraft && (
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-slate-300">
                        {bn ? 'Sigma / পলিসি YAML খসড়া' : 'Sigma / Policy YAML Draft'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void handleCopySigma()}
                        className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        {copiedSigma ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedSigma ? (bn ? 'কপি সম্পন্ন' : 'Copied') : bn ? 'YAML কপি' : 'Copy YAML'}
                      </button>
                    </div>
                    <pre className="p-4 rounded bg-[#0B1120] border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
                      {activeReport.sigmaRuleDraft}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Cloud Forensic Report Archive */}
      <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? 'সংরক্ষিত ফরেনসিক ও থ্রেট আর্কাইভ' : 'Saved Forensic & Threat Archive'}
            </h2>
            <p className="text-xs text-slate-400">
              {bn
                ? 'ক্লাউডে সংরক্ষিত পূর্ববর্তী AI রিপোর্টগুলো পুনরায় দেখুন বা এক্সপোর্ট করুন।'
                : 'Reopen or manage previously saved bilingual AI reports synced to your cloud workspace.'}
            </p>
          </div>
          <input
            type="text"
            value={archiveSearch}
            onChange={(e) => setArchiveSearch(e.target.value)}
            placeholder={bn ? 'আর্কাইভ খুঁজুন...' : 'Filter archive...'}
            className="w-full sm:w-56 px-3 py-1.5 text-xs bg-[#0B1120] border border-slate-800 rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {filteredArchive.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            {bn
              ? 'এখনো কোনো রিপোর্ট আর্কাইভে সংরক্ষিত হয়নি। উপরে একটি বিশ্লেষণ তৈরি করে "আর্কাইভে সেভ" চাপুন।'
              : 'No archived reports yet. Generate an analysis above and click "Save to Archive".'}
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {filteredArchive.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 hover:bg-[#162033]/50"
              >
                <button
                  type="button"
                  onClick={() => openArchivedReport(rep)}
                  className="text-left flex-1 min-w-0 cursor-pointer space-y-1"
                >
                  <div className="text-sm font-semibold text-slate-100 truncate">
                    {bn ? rep.titleBn : rep.titleEn}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
                    <span className={`uppercase font-semibold ${severityStyle(rep.severity)}`}>
                      {rep.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rep.mode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {new Date(rep.createdAtMs).toLocaleDateString(bn ? 'bn-BD' : 'en-US')}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void deleteForensicReport(rep.id)}
                  title={bn ? 'মুছে ফেলুন' : 'Delete report'}
                  className="p-2 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer self-end sm:self-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
