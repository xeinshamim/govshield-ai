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
import {
  CodeViewer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  SeverityBadge,
  StatusBadge,
  WorkflowGuidanceBanner,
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

export const AiRuleBuilderView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  verifiedSession,
  onNavigateTab,
}) => {
  const currentUid = verifiedSession?.identity.uid || '';
  const isPlatformAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);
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
        if (rule.createdBy === currentUid && !isPlatformAdmin) {
          setErrorMsg(
            bn
              ? '৪-চোখের বিধি: রুলের লেখক নিজেই অনুমোদন দিতে পারবেন না। অনুগ্রহ করে দ্বিতীয় একজন অনুমোদিত কর্মকর্তা বা প্ল্যাটফর্ম অ্যাডমিনকে অনুরোধ করুন।'
              : 'Four-Eyes Policy: Rule author cannot self-approve. Request review from an independent approver or Platform Admin.',
          );
          return;
        }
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'গভর্নড AI সিগমা রুল বিল্ডার (লাইভ)' : 'Governed Sovereign AI Sigma Rule Builder (Live)'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'AI সহায়তায় সিগমা রুল ড্রাফট তৈরি → ReDoS/eBPF বিচ্ছিন্নতা যাচাই → পজিটিভ/নেগেটিভ টেস্ট → ডুয়াল-কন্ট্রোল সাইনড রিলিজ।'
              : 'Live AI Sigma drafting with ReDoS & kernel-eBPF separation checks, automated test runs, and 4-eyes signed deployment.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRules(tenantId)}
          disabled={loadingRules}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingRules ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'AI ডিটেকশন গভর্নেন্স পাইপলাইন' : 'Governed AI Detection Lifecycle'}
        description={
          bn
            ? 'AI-জেনারেটেড সিগমা রুল কখনো সরাসরি প্রোডাকশনে প্রয়োগ হয় না; প্রতিটি ধাপ মানব বিশ্লেষক ও SHA-256 অডিট দ্বারা নিয়ন্ত্রিত।'
            : 'AI-drafted Sigma rules are strictly quarantined as experimental drafts until schema checks, fixture tests, and dual-control human approval pass.'
        }
        steps={
          bn
            ? ['ড্রাফট তৈরি', 'ReDoS/eBPF যাচাই', 'টেস্ট কেস রান', '৪-চোখের অনুমোদন', 'সাইনড ডিপ্লয়']
            : ['Synthesize Draft', 'Validate ReDoS & eBPF', 'Run Test Fixtures', '4-Eyes Approval', 'Signed Release']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'অপারেশন ত্রুটি' : 'Detection Builder Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void loadRules(tenantId)}
        />
      )}
      {actionMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)] font-medium"
        >
          {actionMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => void handleGenerateAiRule(e)}
          className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)] uppercase tracking-wider">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{bn ? 'হুমকির বিবরণ লিখুন' : 'Synthesize Sigma Rule'}</span>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ai-threat-desc" className="block text-xs font-medium text-[var(--text-secondary)]">
              {bn ? 'হুমকি আচরণের বিবরণ' : 'Threat Behavior Description'}
            </label>
            <textarea
              id="ai-threat-desc"
              rows={4}
              value={threatDescription}
              onChange={(e) => setThreatDescription(e.target.value)}
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="ai-log-source" className="block text-[11px] font-medium text-[var(--text-secondary)]">
                {bn ? 'টার্গেট লগ সোর্স' : 'Target Log Source'}
              </label>
              <input
                id="ai-log-source"
                type="text"
                value={targetLogSource}
                onChange={(e) => setTargetLogSource(e.target.value)}
                className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ai-severity" className="block text-[11px] font-medium text-[var(--text-secondary)]">
                {bn ? 'প্রত্যাশিত তীব্রতা' : 'Desired Severity'}
              </label>
              <select
                id="ai-severity"
                value={desiredSeverity}
                onChange={(e) => setDesiredSeverity(e.target.value as SiemSeverity)}
                className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] sm:min-h-[40px] rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            {busy
              ? bn ? 'AI গেটওয়ে প্রক্রিয়া চলছে...' : 'Calling Sovereign AI Gateway...'
              : bn ? 'সিগমা ড্রাফট তৈরি করুন' : 'Generate Governed Sigma Draft'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
          {aiDraft ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">{aiDraft.ruleCode}</span>
                    <StatusBadge label="AI GENERATED — EXPERIMENTAL DRAFT" tone="warning" />
                    <SeverityBadge level={aiDraft.severity} bn={bn} />
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {bn ? aiDraft.titleBn : aiDraft.titleEn}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveDraftToFirestore()}
                  className="min-h-[44px] sm:min-h-[36px] rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {bn ? 'ফায়ারস্টোরে DRAFT সেভ করুন' : 'Save DRAFT to Firestore'}
                </button>
              </div>
              <CodeViewer
                code={aiDraft.sigmaYaml}
                title={aiDraft.ruleCode}
                language="YAML · Sigma"
                maxHeightClass="max-h-64"
              />
              <div className="text-[11px] text-[var(--text-muted)] font-mono flex flex-wrap gap-2">
                <span>Validation: valid={String(aiDraft.validation.valid)}</span>
                <span aria-hidden="true">·</span>
                <span>eBPF Separated={String(aiDraft.validation.ebpfSeparated)}</span>
                <span aria-hidden="true">·</span>
                <span>Model={aiDraft.aiGovernance.modelId}</span>
              </div>
            </>
          ) : (
            <EmptyState
              title={bn ? 'কোনো ড্রাফট এখনো তৈরি হয়নি' : 'No Sigma Draft Generated Yet'}
              description={
                bn
                  ? 'বাম দিকের ফর্ম থেকে একটি হুমকির বিবরণ দিয়ে গভর্নড সিগমা ড্রাফট তৈরি করে YAML ও eBPF নিরাপত্তা প্রমাণ দেখুন।'
                  : 'Generate a governed AI Sigma draft on the left to inspect its YAML, eBPF-separation proof, and test fixtures.'
              }
            />
          )}
        </div>
      </div>

      {/* Persisted Rule Lifecycle Table */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {bn ? `টেন্যান্ট ডিটেকশন রুলস পাইপলাইন (${rules.length})` : `Tenant Detection Rules Pipeline (${rules.length})`}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('detection_workbench')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            {bn ? 'পূর্ণ ফেজ ৪ ওয়ার্কবেঞ্চ →' : 'Full Phase 4 Workbench →'}
          </button>
        </div>

        {loadingRules ? (
          <LoadingSkeleton rows={3} />
        ) : rules.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো সিগমা রুল সংরক্ষিত নেই' : 'No Detection Rules Persisted'}
            description={
              bn
                ? 'উপরের AI ড্রাফটিং প্যানেল থেকে একটি DRAFT রুল সংরক্ষণ করুন অথবা ডিটেকশন ওয়ার্কবেঞ্চে যান।'
                : 'Save an AI-synthesized Sigma draft above or create one in the Detection Engineering Workbench.'
            }
          />
        ) : (
          <div className="space-y-2.5">
            {rules.map((r) => {
              const isSelfApprovalBlocked =
                r.status === 'PENDING_APPROVAL' && r.createdBy === currentUid && !isPlatformAdmin;
              return (
                <div
                  key={r.id}
                  className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[var(--accent-primary)]">
                        {r.ruleCode} v{r.version}
                      </span>
                      <StatusBadge label={r.status} tone={RULE_STATUS_TONE[r.status] || 'neutral'} />
                      {r.aiAssisted && <StatusBadge label="AI ASSISTED" tone="info" />}
                      {isSelfApprovalBlocked && (
                        <StatusBadge label="4-EYES REVIEW REQUIRED" tone="warning" />
                      )}
                      <SeverityBadge level={r.severity} bn={bn} />
                    </div>
                    <div className="text-[var(--text-primary)] font-medium">{bn && r.titleBn ? r.titleBn : r.titleEn}</div>
                    {isSelfApprovalBlocked && (
                      <div className="text-[11px] text-[var(--status-warning)]">
                        {bn
                          ? 'পৃথকীকরণ নীতি (৪-আইজ): লেখক হিসেবে আপনি নিজে এই রুল অনুমোদন করতে পারবেন না।'
                          : 'Four-Eyes Separation of Duties: As rule author, you cannot self-approve. An independent reviewer must approve.'}
                      </div>
                    )}
                  </div>
                  {['DRAFT', 'VALIDATED', 'TESTED', 'PENDING_APPROVAL', 'APPROVED'].includes(r.status) ? (
                    <button
                      type="button"
                      disabled={busy || isSelfApprovalBlocked}
                      title={
                        isSelfApprovalBlocked
                          ? 'Four-Eyes Policy: Rule author cannot self-approve; requires independent approver'
                          : undefined
                      }
                      onClick={() => void handleAdvanceRuleStage(r)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {r.status === 'DRAFT'
                          ? bn ? 'যাচাই করুন' : 'Validate'
                          : r.status === 'VALIDATED'
                            ? bn ? 'টেস্ট চালান' : 'Run Tests'
                            : r.status === 'TESTED'
                              ? bn ? 'অনুমোদনে পাঠান' : 'Submit Approval'
                              : r.status === 'PENDING_APPROVAL'
                                ? bn ? 'অনুমোদন' : 'Approve'
                                : bn ? 'সাইন ও ডিপ্লয়' : 'Sign & Deploy'}
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-mono text-[11px] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{r.status}</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
