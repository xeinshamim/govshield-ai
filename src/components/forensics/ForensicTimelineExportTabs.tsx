import React from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Lock,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  CustodyEventRecord,
  EvidenceManifestRecord,
  ForensicCaseRecord,
  ForensicExportApiResponse,
  ForensicExportDossierRecord,
  ForensicSynthesisRecord,
  ForensicTimelineEntryRecord,
  WormVerificationSummary,
} from '../../lib/forensicStore';
import { CodeViewer } from '../ui/PlatformPrimitives';

export function triggerJsonDownload(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

interface ForensicTimelineTabProps {
  bn: boolean;
  busy: boolean;
  isCaseFrozen: boolean;
  timelineEntries: ForensicTimelineEntryRecord[];
  evidenceManifests: EvidenceManifestRecord[];
  timelineOccurredAt: string;
  setTimelineOccurredAt: (val: string) => void;
  timelineLinkedEvId: string;
  setTimelineLinkedEvId: (val: string) => void;
  timelineSummaryInput: string;
  setTimelineSummaryInput: (val: string) => void;
  handleAddTimelineNote: (e: React.FormEvent) => Promise<void>;
}

export const ForensicTimelineTab: React.FC<ForensicTimelineTabProps> = ({
  bn,
  busy,
  isCaseFrozen,
  timelineEntries,
  evidenceManifests,
  timelineOccurredAt,
  setTimelineOccurredAt,
  timelineLinkedEvId,
  setTimelineLinkedEvId,
  timelineSummaryInput,
  setTimelineSummaryInput,
  handleAddTimelineNote,
}) => {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>
                {bn
                  ? 'কালানুক্রমিক ফরেনসিক টাইমলাইন পুনর্গঠন'
                  : 'Chronological Forensic Timeline Reconstruction'}
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {bn
                ? 'এভিডেন্স সংগ্রহ, কাস্টডি হ্যান্ডঅফ, সংযুক্ত SIEM ইভেন্ট, AI সিন্থেসিস এবং তদন্তকারীর নোট একত্রে সময়ানুক্রমে প্রদর্শিত হয়।'
                : 'Merges evidence acquisition, custody transfers, linked SIEM incident telemetry, AI syntheses, human reviews, and investigator notes.'}
            </p>
          </div>
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs font-mono text-[var(--accent-primary)]">
            {timelineEntries.length} {bn ? 'ইভেন্ট' : 'EVENTS'}
          </span>
        </div>

        {!isCaseFrozen && (
          <form
            onSubmit={(e) => void handleAddTimelineNote(e)}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
          >
            <div className="md:col-span-3">
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {bn ? 'ঘটনার সময় (ISO UTC)' : 'Event Timestamp (ISO)'}
              </label>
              <input
                required
                value={timelineOccurredAt}
                onChange={(e) => setTimelineOccurredAt(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {bn ? 'সংযুক্ত এভিডেন্স (ঐচ্ছিক)' : 'Linked Evidence (Optional)'}
              </label>
              <select
                value={timelineLinkedEvId}
                onChange={(e) => setTimelineLinkedEvId(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              >
                <option value="">{bn ? '-- কোনোটি নয় --' : '-- None --'}</option>
                {evidenceManifests.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.evidenceCode} · {ev.artifactType}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {bn ? 'তদন্তকারীর পর্যবেক্ষণ' : 'Investigator Reconstruction Note'}
              </label>
              <input
                required
                value={timelineSummaryInput}
                onChange={(e) => setTimelineSummaryInput(e.target.value)}
                placeholder={
                  bn
                    ? 'ল্যাটারাল মুভমেন্ট বা কমান্ড এক্সিকিউশন নোট...'
                    : 'Observed lateral movement or process lineage note...'
                }
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                {bn ? 'টাইমলাইনে যোগ করুন' : 'Add Note'}
              </button>
            </div>
          </form>
        )}

        {timelineEntries.length === 0 ? (
          <div className="rounded border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-muted)]">
            {bn
              ? 'এখনো কোনো টাইমলাইন ইভেন্ট রেকর্ড করা হয়নি।'
              : 'No timeline reconstruction events recorded yet.'}
          </div>
        ) : (
          <div className="space-y-2">
            {timelineEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--accent-primary)] font-semibold">
                      {entry.occurredAtIso}
                    </span>
                    <span className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs text-[var(--status-warning)]">
                      {entry.sourceType}
                    </span>
                  </div>
                  <span className="text-[var(--text-muted)]">
                    {entry.recordedByUid} · {entry.evidenceSha256.slice(0, 12)}…
                  </span>
                </div>
                <div className="text-[var(--text-primary)] leading-relaxed">{entry.summary}</div>
                {entry.artifactRef && (
                  <div className="font-mono text-xs text-[var(--text-muted)] truncate">
                    Ref: {entry.artifactRef}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface ForensicExportTabProps {
  bn: boolean;
  busy: boolean;
  currentUid: string;
  isPlatformAdmin: boolean;
  selectedCase: ForensicCaseRecord;
  evidenceManifests: EvidenceManifestRecord[];
  custodyEvents: CustodyEventRecord[];
  approvedSynthesis: ForensicSynthesisRecord | undefined;
  signOffNotesInput: string;
  setSignOffNotesInput: (val: string) => void;
  handleSubmitForSignOff: () => Promise<void>;
  handleSignOffDecision: (decision: 'APPROVED' | 'REJECTED') => Promise<void>;
  handleSealAndExport: () => Promise<void>;
  archivedDossiers: ForensicExportDossierRecord[];
  dossierVerifyMap: Record<
    string,
    { wormVerification: WormVerificationSummary; canonicalDigestMatch: boolean }
  >;
  handleVerifyDossierWorm: (dossierId: string) => Promise<void>;
  lastExportPkg: ForensicExportApiResponse | null;
}

export const ForensicExportTab: React.FC<ForensicExportTabProps> = ({
  bn,
  busy,
  currentUid,
  isPlatformAdmin,
  selectedCase,
  evidenceManifests,
  custodyEvents,
  approvedSynthesis,
  signOffNotesInput,
  setSignOffNotesInput,
  handleSubmitForSignOff,
  handleSignOffDecision,
  handleSealAndExport,
  archivedDossiers,
  dossierVerifyMap,
  handleVerifyDossierWorm,
  lastExportPkg,
}) => {
  return (
    <div className="space-y-4">
      {/* Fail-Closed Readiness Checklist */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>
            {bn
              ? 'কোর্ট ডজিয়ার এক্সপোর্ট প্রি-ফ্লাইট গেট চেকলিস্ট'
              : 'Fail-Closed Court Dossier Pre-Flight Checklist'}
          </span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {[
            {
              ok: evidenceManifests.length >= 1,
              labelEn: 'Gate 1: ≥1 Immutable SHA-256 Evidence Manifest',
              labelBn: 'গেট ১: ন্যূনতম ১টি সিলকৃত SHA-256 এভিডেন্স ম্যানিফেস্ট',
            },
            {
              ok: custodyEvents.length >= 1,
              labelEn: 'Gate 2: Hash-Linked Chain of Custody Recorded',
              labelBn: 'গেট ২: হ্যাশ-লিঙ্কড চেইন অব কাস্টডি রেকর্ডকৃত',
            },
            {
              ok:
                selectedCase.humanSignOffStatus === 'APPROVED' &&
                (selectedCase.status === 'SIGNED_OFF' || selectedCase.status === 'SEALED'),
              labelEn: 'Gate 3: Independent Human Sign-Off APPROVED',
              labelBn: 'গেট ৩: স্বাধীন মানব সাইন-অফ APPROVED সম্পন্ন',
            },
            {
              ok: Boolean(approvedSynthesis),
              labelEn: 'Optional Gate 4: Human-Approved Cited AI Synthesis',
              labelBn: 'ঐচ্ছিক গেট ৪: মানব-অনুমোদিত সাইটেড AI সিন্থেসিস',
            },
          ].map((g, idx) => (
            <div
              key={idx}
              className={`rounded border px-3 py-2 flex items-center gap-2 ${
                g.ok
                  ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]'
              }`}
            >
              {g.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <Lock className="h-4 w-4 shrink-0" />
              )}
              <span>{bn ? g.labelBn : g.labelEn}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Lifecycle Action Card */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
        {['OPEN', 'COLLECTING', 'ANALYZING'].includes(selectedCase.status) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'সব প্রমাণ সংগ্রহ সম্পন্ন হলে স্বাধীন মানব সাইন-অফের জন্য কেসটি জমা দিন।'
                : 'Once evidence collection and verification are complete, submit this case for independent human sign-off.'}
            </div>
            <button
              type="button"
              disabled={busy || selectedCase.evidenceCount < 1 || selectedCase.custodyEventCount < 1}
              onClick={() => void handleSubmitForSignOff()}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2 text-xs font-semibold text-[var(--status-warning)] hover:opacity-90 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <UserCheck className="h-4 w-4" />
              {bn ? 'সাইন-অফের জন্য জমা দিন' : 'Submit for Human Sign-Off'}
            </button>
          </div>
        )}

        {selectedCase.status === 'PENDING_SIGNOFF' && (
          <div className="space-y-3">
            <div className="text-xs font-mono font-semibold text-[var(--status-warning)]">
              {bn
                ? 'স্বাধীন মানব সাইন-অফ সিদ্ধান্ত (Tenant Admin / Platform Admin)'
                : 'INDEPENDENT HUMAN SIGN-OFF DECISION (Tenant Admin / Platform Admin)'}
            </div>
            <textarea
              rows={2}
              value={signOffNotesInput}
              onChange={(e) => setSignOffNotesInput(e.target.value)}
              placeholder={
                bn
                  ? 'সাইন-অফ যাচাইকরণ নোট লিখুন (ন্যূনতম ৬ অক্ষর)...'
                  : 'Enter independent forensic sign-off verification statement (min 6 chars)...'
              }
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={busy || (selectedCase.createdBy === currentUid && !isPlatformAdmin)}
                onClick={() => void handleSignOffDecision('REJECTED')}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                {bn ? 'বাতিল করুন (REJECT)' : 'Reject Sign-Off'}
              </button>
              <button
                type="button"
                disabled={busy || (selectedCase.createdBy === currentUid && !isPlatformAdmin)}
                onClick={() => void handleSignOffDecision('APPROVED')}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--status-success-border)] bg-[var(--status-success)] px-4 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                {bn ? 'স্বাধীন সাইন-অফ অনুমোদন (APPROVE)' : 'Approve Human Sign-Off'}
              </button>
            </div>
          </div>
        )}

        {(selectedCase.status === 'SIGNED_OFF' || selectedCase.status === 'SEALED') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-[var(--status-success)]">
                {bn
                  ? 'স্বাধীন মানব সাইন-অফ অনুমোদিত — কোর্ট ডজিয়ার এক্সপোর্ট প্রস্তুত'
                  : 'Independent Human Sign-Off Approved — Ready for Verifiable Court Dossier Export'}
              </div>
              <div className="font-mono text-xs text-[var(--text-muted)]">
                Signed Off By: {selectedCase.signedOffBy} · Notes: {selectedCase.signOffNotes}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSealAndExport()}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success)] px-4 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Download className="h-4 w-4" />
              {selectedCase.status === 'SEALED'
                ? bn
                  ? 'নতুন সিলকৃত কোর্ট ডজিয়ার এক্সপোর্ট করুন'
                  : 'Archive & Export New WORM Dossier (.json)'
                : bn
                  ? 'কেস সিল ও কোর্ট ডজিয়ার এক্সপোর্ট করুন'
                  : 'Seal Case & Archive WORM Dossier (.json)'}
            </button>
          </div>
        )}
      </div>

      {/* Archived WORM Dossiers & Live Disk Verification */}
      {archivedDossiers.length > 0 && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
          <h4 className="text-xs font-mono font-bold text-[var(--accent-primary)]">
            {bn
              ? `WORM-সংরক্ষিত কোর্ট ডজিয়ারসমূহ (${archivedDossiers.length})`
              : `WORM-ARCHIVED COURT DOSSIERS (${archivedDossiers.length})`}
          </h4>
          <div className="space-y-2">
            {archivedDossiers.map((dos) => {
              const vState = dossierVerifyMap[dos.dossierId];
              return (
                <div
                  key={dos.dossierId}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono font-semibold text-[var(--text-primary)]">
                      {dos.dossierId} · {dos.createdAtIso}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleVerifyDossierWorm(dos.dossierId)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2.5 py-1 text-xs font-mono text-[var(--accent-primary)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {bn ? 'WORM অখণ্ডতা যাচাই' : 'Verify WORM Integrity'}
                    </button>
                  </div>
                  <div className="font-mono text-xs text-[var(--text-secondary)] break-all">
                    WORM URI: {dos.wormObjectUri}
                  </div>
                  <div className="font-mono text-xs text-[var(--text-secondary)] break-all">
                    Package SHA-256: {dos.dossierSha256}
                  </div>
                  {vState && (
                    <div
                      className={`rounded border px-2.5 py-1.5 text-xs font-mono ${
                        vState.wormVerification.verified && vState.canonicalDigestMatch
                          ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                          : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                      }`}
                    >
                      {vState.wormVerification.verified && vState.canonicalDigestMatch
                        ? `VERIFIED (${vState.wormVerification.byteCount} B) · ${vState.wormVerification.detail}`
                        : `TAMPER ALERT: ${vState.wormVerification.detail}`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Export Package Preview */}
      {lastExportPkg && (
        <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--surface)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-bold text-[var(--status-success)]">
              SEALED COURT DOSSIER PACKAGE ({lastExportPkg.packageVersion})
            </span>
            <button
              type="button"
              onClick={() =>
                triggerJsonDownload(
                  `govshield-court-dossier-${selectedCase.caseCode}.json`,
                  lastExportPkg,
                )
              }
              className="inline-flex items-center gap-1 rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2.5 py-1 text-xs text-[var(--accent-primary)] hover:opacity-90 cursor-pointer"
            >
              <Download className="h-3 w-3" />
              Download JSON
            </button>
          </div>
          <div className="text-xs font-mono text-[var(--status-success)] break-all">
            packageDigestSha256: {lastExportPkg.packageDigestSha256}
          </div>
          {lastExportPkg.dossierRecord && (
            <div className="text-xs font-mono text-[var(--accent-primary)] break-all">
              WORM Vault URI: {lastExportPkg.dossierRecord.wormObjectUri}
            </div>
          )}
          <CodeViewer
            code={JSON.stringify(lastExportPkg.dossier, null, 2)}
            title={`govshield-court-dossier-${selectedCase.caseCode}.json`}
            language="json"
            maxHeightClass="max-h-72"
          />
        </div>
      )}
    </div>
  );
};
