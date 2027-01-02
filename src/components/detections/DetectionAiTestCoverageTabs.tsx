import React from 'react';
import {
  AlertTriangle,
  Cpu,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  type AiSigmaDraftApiResponse,
  type DetectionRuleRecord,
  type DetectionTestRunApiResponse,
  type RuleTestRunRecord,
} from '../../lib/detectionStore';
import {
  DEFAULT_SAMPLE_TEST_CASES,
  DETECTION_CLASSIFICATION_VALUES,
  type DetectionRuleStatus,
  SIEM_SEVERITY_VALUES,
} from '../../shared/detectionSchema';
import { type SiemSeverity } from '../../shared/siemSchema';
import { CodeViewer } from '../ui/PlatformPrimitives';

export interface MitreMatrixGroup {
  tactic: string;
  entries: {
    code: string;
    title: string;
    techniques: string[];
    source: 'BASELINE_P3' | 'SIGNED_P4';
    severity: SiemSeverity;
  }[];
}

interface DetectionAiTestCoverageTabsProps {
  bn: boolean;
  subTab: 'ai_builder' | 'test_runner' | 'coverage';
  busy: boolean;
  rules: DetectionRuleRecord[];
  testRuns: RuleTestRunRecord[];
  signedReleases: DetectionRuleRecord[];
  mitreMatrix: MitreMatrixGroup[];
  uniqueMitreCount: number;
  statusBadge: Record<DetectionRuleStatus, string>;
  logsourceOptions: readonly string[];
  // AI builder state
  aiThreatDesc: string;
  setAiThreatDesc: (val: string) => void;
  aiLogSource: string;
  setAiLogSource: (val: string) => void;
  aiSeverity: SiemSeverity;
  setAiSeverity: (val: SiemSeverity) => void;
  aiClassification: (typeof DETECTION_CLASSIFICATION_VALUES)[number];
  setAiClassification: (val: (typeof DETECTION_CLASSIFICATION_VALUES)[number]) => void;
  aiDraft: AiSigmaDraftApiResponse | null;
  handleGenerateAiDraft: (e: React.FormEvent) => Promise<void>;
  handleSaveAiDraftAsRule: () => Promise<void>;
  // Test runner state
  testRuleId: string;
  setTestRuleId: (val: string) => void;
  testCasesJson: string;
  setTestCasesJson: (val: string) => void;
  lastTestResult: DetectionTestRunApiResponse | null;
  handleRunTestSuite: () => Promise<void>;
}

export const DetectionAiTestCoverageTabs: React.FC<DetectionAiTestCoverageTabsProps> = ({
  bn,
  subTab,
  busy,
  rules,
  testRuns,
  signedReleases,
  mitreMatrix,
  uniqueMitreCount,
  statusBadge,
  logsourceOptions,
  aiThreatDesc,
  setAiThreatDesc,
  aiLogSource,
  setAiLogSource,
  aiSeverity,
  setAiSeverity,
  aiClassification,
  setAiClassification,
  aiDraft,
  handleGenerateAiDraft,
  handleSaveAiDraftAsRule,
  testRuleId,
  setTestRuleId,
  testCasesJson,
  setTestCasesJson,
  lastTestResult,
  handleRunTestSuite,
}) => {
  if (subTab === 'ai_builder') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <form
          onSubmit={(e) => void handleGenerateAiDraft(e)}
          className="xl:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[var(--accent-primary)] font-semibold text-sm">
              <Sparkles className="h-4 w-4" />
              <span>
                {bn ? 'সভরেইন AI সিগমা রুল ড্রাফটার' : 'Sovereign AI Sigma Rule Drafter'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'স্বয়ংক্রিয় PII রিড্যাকশন, ক্লাসিফিকেশন গেট (RESTRICTED/SECRET ব্লকড) এবং হিউম্যান ভেরিফিকেশন বাধ্যতামূলক।'
                : 'Enforces pre-inference PII redaction, fail-closed classification blocking (RESTRICTED/SECRET denied), and draft-only output.'}
            </p>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? 'হুমকির বিবরণ বা আচরণগত সূচক *' : 'Threat Hypothesis / Behavior Description *'}
            </span>
            <textarea
              rows={5}
              required
              minLength={12}
              value={aiThreatDesc}
              onChange={(e) => setAiThreatDesc(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-2.5 text-xs text-[var(--text-primary)] leading-relaxed"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Target Logsource</span>
              <select
                value={aiLogSource}
                onChange={(e) => setAiLogSource(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
              >
                {logsourceOptions.map((ls) => (
                  <option key={ls} value={ls}>
                    {ls}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Severity</span>
              <select
                value={aiSeverity}
                onChange={(e) => setAiSeverity(e.target.value as SiemSeverity)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
              >
                {SIEM_SEVERITY_VALUES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Classification Tier</span>
              <select
                value={aiClassification}
                onChange={(e) =>
                  setAiClassification(
                    e.target.value as (typeof DETECTION_CLASSIFICATION_VALUES)[number],
                  )
                }
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
              >
                {DETECTION_CLASSIFICATION_VALUES.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {(aiClassification === 'RESTRICTED' || aiClassification === 'SECRET') && (
            <div className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {bn
                  ? 'সতর্কতা: RESTRICTED এবং SECRET ডেটা এক্সটার্নাল AI গেটওয়েতে ফেইল-ক্লোজড (HTTP 403) নীতিতে ব্লক করা হয়।'
                  : 'Sovereign Policy Warning: RESTRICTED and SECRET tiers are strictly blocked fail-closed (HTTP 403) by the Sovereign AI Gateway.'}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {busy
              ? bn
                ? 'সভরেইন AI খসড়া তৈরি হচ্ছে...'
                : 'Generating Governed Sigma Draft...'
              : bn
                ? 'গভর্নড সিগমা খসড়া তৈরি করুন'
                : 'Generate Governed Sigma Draft'}
          </button>
        </form>

        <div className="xl:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
          {!aiDraft ? (
            <div className="p-10 text-center text-xs text-[var(--text-muted)] space-y-2">
              <Cpu className="h-7 w-7 opacity-50 mx-auto" />
              <p>
                {bn
                  ? 'বাম দিকের ফর্ম পূরণ করে একটি গভর্নড AI সিগমা রুল খসড়া তৈরি করুন। সব AI আউটপুট যাচাইকৃত তথ্য বনাম অনুমান হিসেবে আলাদা করে দেখানো হয়।'
                  : 'Submit a threat description to generate a governed Sigma draft. Output separates verified facts from AI hypotheses and never auto-deploys.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-2 py-0.5 text-[var(--accent-primary)]">
                      MODEL: {aiDraft.aiGovernance.modelId}
                    </span>
                    <span className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2 py-0.5 text-[var(--status-info)]">
                      TIER: {aiDraft.aiGovernance.classificationTier}
                    </span>
                    <span className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-0.5 text-[var(--status-success)]">
                      PII REDACTED: {aiDraft.aiGovernance.redactedEntitiesCount}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                    {bn ? aiDraft.titleBn : aiDraft.titleEn}
                  </h3>
                  <div className="mt-1 text-xs font-mono text-[var(--text-muted)]">
                    In SHA-256: {aiDraft.aiGovernance.inputSha256.slice(0, 16)} · Out SHA-256:{' '}
                    {aiDraft.aiGovernance.outputSha256.slice(0, 16)}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveAiDraftAsRule()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success)] px-3.5 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {bn
                    ? 'DRAFT হিসেবে সংরক্ষণ করুন (অনুমোদনের অপেক্ষায়)'
                    : 'Save as DRAFT Rule (Pending Validation & Dual Approval)'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 space-y-1">
                  <div className="font-mono text-xs font-semibold text-[var(--status-success)] uppercase">
                    Verified Facts
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--text-primary)]">
                    {aiDraft.verifiedFacts.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 space-y-1">
                  <div className="font-mono text-xs font-semibold text-[var(--status-warning)] uppercase">
                    AI Hypotheses (Verify)
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--text-primary)]">
                    {aiDraft.aiHypotheses.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1">
                  <div className="font-mono text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Unknowns / Tuning Gaps
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                    {aiDraft.unknowns.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono">
                <span className={aiDraft.validation.valid ? 'text-[var(--status-success)]' : 'text-[var(--status-warning)]'}>
                  SIGMA_VALID: {String(aiDraft.validation.valid)}
                </span>
                <span className={aiDraft.validation.ebpfSeparated ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}>
                  eBPF_SEPARATED: {String(aiDraft.validation.ebpfSeparated)}
                </span>
                <span className={aiDraft.validation.redosSafe ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}>
                  REDOS_SAFE: {String(aiDraft.validation.redosSafe)}
                </span>
                <span className="text-[var(--accent-primary)]">
                  SUGGESTED TESTS: {aiDraft.suggestedTestCases.length}
                </span>
              </div>

              <CodeViewer
                code={aiDraft.sigmaYaml}
                title={aiDraft.ruleCode}
                language="yaml"
                maxHeightClass="max-h-72"
              />
            </>
          )}
        </div>
      </div>
    );
  }

  if (subTab === 'test_runner') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'পজিটিভ ও নেগেটিভ টেস্ট ফিক্সচার' : 'Positive / Negative Test Fixtures'}
            </h3>
            <button
              type="button"
              onClick={() => setTestCasesJson(JSON.stringify(DEFAULT_SAMPLE_TEST_CASES, null, 2))}
              className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs font-mono text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              {bn ? 'ডিফল্ট ২+ / ২- ফিক্সচার লোড' : 'Load Default 2+ / 2- Fixtures'}
            </button>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? 'টার্গেট সিগমা রুল নির্বাচন করুন' : 'Target Detection Rule'}
            </span>
            <select
              value={testRuleId}
              onChange={(e) => setTestRuleId(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
            >
              <option value="">{bn ? '-- রুল নির্বাচন করুন --' : '-- Select a saved rule --'}</option>
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ruleCode} v{r.version} [{r.status}]
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Test Cases JSON (min 1 expectedMatch: true + 1 expectedMatch: false)
            </span>
            <textarea
              rows={15}
              value={testCasesJson}
              onChange={(e) => setTestCasesJson(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--code-bg)] p-3 font-mono text-xs text-[var(--code-text)] leading-relaxed"
            />
          </label>

          <button
            type="button"
            disabled={busy || !testRuleId}
            onClick={() => void handleRunTestSuite()}
            className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            {bn
              ? 'ইমিউটেবল টেস্ট স্যুট চালান ও সংরক্ষণ করুন'
              : 'Run & Persist Immutable Test Suite'}
          </button>
        </div>

        <div className="xl:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'টেস্ট ফলাফল ও প্রমাণ ডাইজেস্ট' : 'Verification Verdicts & Evidence Digest'}
          </h3>

          {!lastTestResult ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              {bn
                ? 'ফলাফল দেখতে একটি রুল নির্বাচন করে টেস্ট স্যুট রান করুন।'
                : 'Execute the test suite to inspect per-case matches, filter exclusions, and the SHA-256 test report digest.'}
            </div>
          ) : (
            <>
              <div
                className={`rounded-md border p-3 text-xs space-y-1 ${
                  lastTestResult.passed
                    ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                    : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                }`}
              >
                <div className="font-mono font-bold">
                  {lastTestResult.passed ? 'VERDICT: PASSED (0 FALSE POSITIVES)' : 'VERDICT: FAILED'}
                </div>
                <div>{lastTestResult.summary}</div>
                <div className="font-mono text-xs opacity-85 break-all">
                  Test Report SHA-256: {lastTestResult.testReportSha256}
                </div>
              </div>

              <div className="overflow-x-auto rounded border border-[var(--border-subtle)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--surface-secondary)] font-mono text-xs uppercase text-[var(--text-muted)]">
                    <tr>
                      <th scope="col" className="px-3 py-2">Case</th>
                      <th scope="col" className="px-3 py-2">Expected</th>
                      <th scope="col" className="px-3 py-2">Actual</th>
                      <th scope="col" className="px-3 py-2">Verdict</th>
                      <th scope="col" className="px-3 py-2">Tokens / Filter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {lastTestResult.outcomes.map((o) => (
                      <tr key={o.id} className="bg-[var(--surface)]">
                        <td className="px-3 py-2 text-[var(--text-primary)]">
                          <div className="font-mono text-xs text-[var(--accent-primary)]">{o.id}</div>
                          <div className="text-xs text-[var(--text-secondary)]">{o.label}</div>
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-[var(--text-secondary)]">
                          {o.expectedMatch ? 'MATCH' : 'NO_MATCH'}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-[var(--text-secondary)]">
                          {o.actualMatch ? 'MATCH' : 'NO_MATCH'}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">
                          <span className={o.passed ? 'text-[var(--status-success)] font-semibold' : 'text-[var(--status-danger)] font-semibold'}>
                            {o.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-[var(--text-muted)]">
                          {o.excludedByFilter
                            ? 'Excluded by Sigma filter'
                            : o.matchedTokens.length > 0
                              ? o.matchedTokens.slice(0, 3).join(', ')
                              : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn
              ? 'MITRE ATT&CK কভারেজ ম্যাট্রিক্স (ফেজ ৩ বেসলাইন + ফেজ ৪ সাইন্ড ডিপ্লয়েড রুল)'
              : 'Live MITRE ATT&CK Coverage (Phase 3 Baselines + Phase 4 Signed Deployed Rules)'}
          </h3>
          <span className="text-xs font-mono text-[var(--accent-primary)]">
            {uniqueMitreCount} active techniques covered
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {mitreMatrix.map((group) => (
            <div key={group.tactic} className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
                <span className="text-xs font-bold text-[var(--accent-primary)]">{group.tactic}</span>
                <span className="text-xs font-mono text-[var(--text-muted)]">{group.entries.length} rules</span>
              </div>
              <div className="space-y-2">
                {group.entries.map((item) => (
                  <div key={item.code} className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] p-2 text-xs">
                    <div className="flex items-center justify-between gap-2 font-mono text-xs">
                      <span className="text-[var(--text-primary)] font-semibold">{item.code}</span>
                      <span
                        className={
                          item.source === 'SIGNED_P4' ? 'text-[var(--status-success)]' : 'text-[var(--accent-primary)]'
                        }
                      >
                        {item.source === 'SIGNED_P4' ? 'P4 SIGNED' : 'P3 BASELINE'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-secondary)] line-clamp-1">{item.title}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {item.techniques.map((tech) => (
                        <span
                          key={tech}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-1.5 py-0.5 font-mono text-xs text-[var(--status-info)]"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-4 py-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'ক্রিপ্টোগ্রাফিক সাইন্ড রিলিজ লেজার' : 'Cryptographic Signed Releases Ledger'}
          </h3>
          <span className="text-xs font-mono text-[var(--status-success)]">
            {signedReleases.length} signed release(s)
          </span>
        </div>
        {signedReleases.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-muted)]">
            {bn
              ? 'এখনও কোনো সাইন্ড রিলিজ ডিপ্লয় হয়নি।'
              : 'No signed detection releases deployed yet. Approve a tested rule to generate a release signature.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--surface-secondary)] font-mono text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Rule</th>
                  <th scope="col" className="px-4 py-2.5">Status</th>
                  <th scope="col" className="px-4 py-2.5">Approver UID</th>
                  <th scope="col" className="px-4 py-2.5">Deployer UID</th>
                  <th scope="col" className="px-4 py-2.5">Release Signature (SHA-256)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {signedReleases.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-mono text-[var(--accent-primary)]">
                      {r.ruleCode} v{r.version}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded border px-1.5 py-0.5 text-xs font-mono ${statusBadge[r.status]}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                      {r.approvedBy.slice(0, 14)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                      {r.deployedBy.slice(0, 14)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--status-success)]">
                      {r.releaseSignatureSha256.slice(0, 24)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-4 py-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'ইমিউটেবল রুল টেস্ট হিস্ট্রি (WORM প্রমাণ)' : 'Immutable Rule Test Run Evidence History'}
          </h3>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {testRuns.length} append-only record(s)
          </span>
        </div>
        {testRuns.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-muted)]">
            {bn ? 'কোনো টেস্ট রান রেকর্ড নেই।' : 'No test run evidence records persisted yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--surface-secondary)] font-mono text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Rule ID</th>
                  <th scope="col" className="px-4 py-2.5">Verdict</th>
                  <th scope="col" className="px-4 py-2.5">Positives</th>
                  <th scope="col" className="px-4 py-2.5">False Positives</th>
                  <th scope="col" className="px-4 py-2.5">Report SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {testRuns.map((tr) => (
                  <tr key={tr.id}>
                    <td className="px-4 py-2.5 font-mono text-[var(--text-primary)]">{tr.ruleId}</td>
                    <td className="px-4 py-2.5 font-mono">
                      <span className={tr.passed ? 'text-[var(--status-success)] font-semibold' : 'text-[var(--status-danger)] font-semibold'}>
                        {tr.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">
                      {tr.positiveMatched}/{tr.positiveExpected}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">{tr.falsePositives}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--accent-primary)]">
                      {tr.testReportSha256.slice(0, 24)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
