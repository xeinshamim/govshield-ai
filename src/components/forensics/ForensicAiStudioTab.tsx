import React from 'react';
import {
  CheckCircle2,
  FileSearch,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  EvidenceManifestRecord,
  ForensicSynthesisRecord,
} from '../../lib/forensicStore';
import {
  FORENSIC_CLASSIFICATION_VALUES,
  ForensicClassificationTier,
} from '../../shared/forensicSchema';

interface ForensicAiStudioTabProps {
  bn: boolean;
  busy: boolean;
  currentUid: string;
  isPlatformAdmin: boolean;
  evidenceManifests: EvidenceManifestRecord[];
  selectedEvidenceIds: string[];
  toggleEvidenceSelection: (evidenceId: string) => void;
  aiClassTier: ForensicClassificationTier;
  setAiClassTier: (tier: ForensicClassificationTier) => void;
  aiAnalystFocus: string;
  setAiAnalystFocus: (focus: string) => void;
  handleGenerateSynthesis: (e: React.FormEvent) => Promise<void>;
  syntheses: ForensicSynthesisRecord[];
  reviewNotesMap: Record<string, string>;
  setReviewNotesMap: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  handleReviewSynthesis: (
    synthesis: ForensicSynthesisRecord,
    decision: 'APPROVED' | 'REJECTED',
  ) => Promise<void>;
}

export const ForensicAiStudioTab: React.FC<ForensicAiStudioTabProps> = ({
  bn,
  busy,
  currentUid,
  isPlatformAdmin,
  evidenceManifests,
  selectedEvidenceIds,
  toggleEvidenceSelection,
  aiClassTier,
  setAiClassTier,
  aiAnalystFocus,
  setAiAnalystFocus,
  handleGenerateSynthesis,
  syntheses,
  reviewNotesMap,
  setReviewNotesMap,
  handleReviewSynthesis,
}) => {
  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleGenerateSynthesis(e)}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>
                {bn
                  ? 'সভরেইন এভিডেন্স-সাইটেড AI ফরেনসিক সিন্থেসিস'
                  : 'Sovereign Evidence-Cited AI Forensic Synthesis'}
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'প্রতিটি যাচাইকৃত তথ্য অবশ্যই নিবন্ধিত এভিডেন্স আইডি উল্লেখ করবে। RESTRICTED/SECRET ডেটা সার্ভারে স্বয়ংক্রিয়ভাবে ব্লক হয়।'
                : 'Verified facts must cite registered evidence IDs; unverified hypotheses are strictly separated; RESTRICTED/SECRET data is fail-closed blocked on server.'}
            </p>
          </div>
        </div>

        {evidenceManifests.length === 0 ? (
          <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning)]">
            {bn
              ? 'AI সিন্থেসিস চালানোর আগে ট্যাব ১-এ অন্তত ১টি সিলকৃত এভিডেন্স ম্যানিফেস্ট যুক্ত করুন।'
              : 'Seal at least 1 evidence manifest in Tab 1 before invoking cited AI synthesis.'}
          </div>
        ) : (
          <>
            <div>
              <div className="text-xs font-mono text-[var(--text-muted)] mb-2">
                {bn
                  ? 'সিন্থেসিসে অন্তর্ভুক্ত এভিডেন্স ম্যানিফেস্ট নির্বাচন করুন:'
                  : 'SELECT EVIDENCE MANIFESTS TO GROUND AI SYNTHESIS:'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {evidenceManifests.map((ev) => {
                  const checked = selectedEvidenceIds.includes(ev.id);
                  return (
                    <label
                      key={ev.id}
                      className={`flex items-start gap-2.5 rounded border p-2.5 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEvidenceSelection(ev.id)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-[var(--accent-primary)]">
                          {ev.evidenceCode} · {ev.artifactType}
                        </div>
                        <div className="truncate">{ev.label}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {bn ? 'ঘোষিত ক্লাসিফিকেশন স্তর' : 'Declared Classification Tier'}
                </label>
                <select
                  value={aiClassTier}
                  onChange={(e) => setAiClassTier(e.target.value as ForensicClassificationTier)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                >
                  {FORENSIC_CLASSIFICATION_VALUES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {(aiClassTier === 'RESTRICTED' || aiClassTier === 'SECRET') && (
                  <p className="mt-1 text-xs text-[var(--status-danger)]">
                    {bn
                      ? 'সতর্কতা: সভরেইন AI গেটওয়ে RESTRICTED/SECRET ডেটা HTTP 403 দিয়ে ব্লক করবে।'
                      : 'Notice: Sovereign AI Gateway blocks RESTRICTED/SECRET data fail-closed (HTTP 403).'}
                  </p>
                )}
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {bn ? 'তদন্তকারীর প্রশ্ন / ফোকাস' : 'Investigator Analysis Focus'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={aiAnalystFocus}
                  onChange={(e) => setAiAnalystFocus(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                <FileSearch className="h-4 w-4" />
                {bn ? 'সাইটেড AI সিন্থেসিস তৈরি করুন' : 'Generate Cited AI Synthesis'}
              </button>
            </div>
          </>
        )}
      </form>

      {/* Persisted AI Syntheses */}
      {syntheses.map((s) => (
        <div
          key={s.id}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span
                className={`rounded border px-2 py-0.5 font-semibold ${
                  s.reviewStatus === 'APPROVED'
                    ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                    : s.reviewStatus === 'REJECTED'
                      ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                      : 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                }`}
              >
                {s.reviewStatus}
              </span>
              <span className="text-[var(--text-secondary)]">Model: {s.modelId}</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--accent-primary)]">PII Redacted: {s.redactedCount}</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--status-warning)]">
                Hallucinated Citations Stripped: {s.hallucinatedCitationsStripped}
              </span>
            </div>
            <div className="text-xs font-mono text-[var(--text-muted)]">
              outputSha256: {s.outputSha256.slice(0, 14)}…
            </div>
          </div>

          {/* Bilingual Executive Summary */}
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)] leading-relaxed">
            <div className="font-mono text-xs text-[var(--accent-primary)] mb-1">
              {bn ? 'নির্বাহী সারসংক্ষেপ (বাংলা / EN)' : 'EXECUTIVE SUMMARY'}
            </div>
            {bn && s.executiveSummaryBn ? s.executiveSummaryBn : s.executiveSummaryEn}
          </div>

          {/* Strict Epistemic Separation: Verified Facts vs Hypotheses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 space-y-1.5">
              <div className="text-xs font-mono font-bold text-[var(--status-success)]">
                {bn ? 'যাচাইকৃত তথ্য (এভিডেন্স-সাইটেড)' : 'VERIFIED FACTS (EVIDENCE-CITED)'}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
                {s.verifiedFacts.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            </div>

            <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 space-y-1.5">
              <div className="text-xs font-mono font-bold text-[var(--status-warning)]">
                {bn
                  ? 'AI অনুমান (মানব যাচাই সাপেক্ষ)'
                  : 'AI HYPOTHESES (UNVERIFIED — REQUIRES HUMAN CHECK)'}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
                {s.aiHypotheses.map((hyp, idx) => (
                  <li key={idx}>{hyp}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1.5">
              <div className="text-xs font-mono font-semibold text-[var(--text-secondary)]">
                {bn ? 'অজানা তথ্য ও প্রমাণের ঘাটতি' : 'UNKNOWNS & EVIDENCE GAPS'}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                {s.unknownsAndGaps.map((gap, idx) => (
                  <li key={idx}>{gap}</li>
                ))}
              </ul>
            </div>
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1.5">
              <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                {bn ? 'প্রস্তাবিত পরবর্তী পদক্ষেপ' : 'RECOMMENDED NEXT STEPS'}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
                {s.recommendedNextSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Human Review Controls */}
          {s.reviewStatus === 'PENDING_REVIEW' ? (
            <div className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 space-y-2.5">
              <div className="text-xs font-mono text-[var(--status-warning)]">
                {bn
                  ? 'স্বাধীন মানব পর্যালোচনা (তৈরিকারী নিজে অনুমোদন করতে পারবেন না, প্ল্যাটফর্ম অ্যাডমিন ব্যতীত)'
                  : 'INDEPENDENT HUMAN REVIEW (Creator cannot self-approve unless Platform Admin)'}
              </div>
              <input
                value={reviewNotesMap[s.id] || ''}
                onChange={(e) =>
                  setReviewNotesMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                }
                placeholder={
                  bn
                    ? 'পর্যালোচনাকারীর যাচাইকৃত নোট লিখুন (ন্যূনতম ৪ অক্ষর)...'
                    : 'Enter independent reviewer verification notes (min 4 chars)...'
                }
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={busy || (s.createdBy === currentUid && !isPlatformAdmin)}
                  onClick={() => void handleReviewSynthesis(s, 'REJECTED')}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {bn ? 'বাতিল করুন (REJECT)' : 'Reject Synthesis'}
                </button>
                <button
                  type="button"
                  disabled={busy || (s.createdBy === currentUid && !isPlatformAdmin)}
                  onClick={() => void handleReviewSynthesis(s, 'APPROVED')}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--status-success-border)] bg-[var(--status-success)] px-3 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {bn ? 'অনুমোদন করুন (APPROVE)' : 'Approve Synthesis'}
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs font-mono text-[var(--text-muted)]">
              Reviewed by <span className="text-[var(--text-primary)]">{s.reviewedBy}</span>:{' '}
              {s.reviewNotes}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
