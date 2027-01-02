import React from 'react';
import {
  AlertTriangle,
  Clock,
  Play,
  RotateCcw,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  type FirestoreAdminAuthority,
  type VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  type AuthorizationGrantRecord,
  type DigitalAssetRecord,
} from '../../lib/registryStore';
import { type SecurityIncidentRecord } from '../../lib/siemStore';
import {
  type ApprovalRequestRecord,
  type DryRunSimulationApiResponse,
  type PlaybookExecutionRecord,
  type RollbackRecordItem,
  type SoarPlaybookRecord,
} from '../../lib/soarStore';
import {
  type SoarRiskTier,
  TRIGGER_SOURCES,
  type TriggerSource,
} from '../../shared/soarSchema';
import { EmptyState } from '../ui/PlatformPrimitives';

interface SoarExecutionApprovalsTabsProps {
  bn: boolean;
  subTab: 'dryrun_execute' | 'approvals' | 'executions_rollback';
  setSubTab: (tab: 'playbooks' | 'dryrun_execute' | 'approvals' | 'executions_rollback') => void;
  session: VerifiedSessionResponse | null;
  fsAuthority: FirestoreAdminAuthority;
  busyAction: string;
  playbooks: SoarPlaybookRecord[];
  assets: DigitalAssetRecord[];
  incidents: SecurityIncidentRecord[];
  approvals: ApprovalRequestRecord[];
  executions: PlaybookExecutionRecord[];
  rollbacks: RollbackRecordItem[];
  selectedPlaybook: SoarPlaybookRecord | null;
  selectedAsset: DigitalAssetRecord | null;
  eligibleGrantsForAsset: AuthorizationGrantRecord[];
  eligibleApprovalsForRun: ApprovalRequestRecord[];
  riskTierBadge: Record<SoarRiskTier, string>;
  formatDateTimeShort: (ms: number) => string;
  // Dry-run & execute state
  simPlaybookId: string;
  setSimPlaybookId: (val: string) => void;
  simAssetId: string;
  setSimAssetId: (val: string) => void;
  simTriggerSource: TriggerSource;
  setSimTriggerSource: (val: TriggerSource) => void;
  simIncidentId: string;
  setSimIncidentId: (val: string) => void;
  simResult: DryRunSimulationApiResponse | null;
  setSimResult: (val: DryRunSimulationApiResponse | null) => void;
  approvalJustification: string;
  setApprovalJustification: (val: string) => void;
  approvalTtlHours: number;
  setApprovalTtlHours: (val: number) => void;
  execApprovalId: string;
  setExecApprovalId: (val: string) => void;
  execGrantId: string;
  setExecGrantId: (val: string) => void;
  decisionNotesById: Record<string, string>;
  setDecisionNotesById: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  rollbackReasonByExecId: Record<string, string>;
  setRollbackReasonByExecId: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  handleRunDryRun: () => Promise<void>;
  handleSubmitApprovalTicket: () => Promise<void>;
  handleExecuteLive: () => Promise<void>;
  handleDecideApproval: (approvalId: string, decision: 'APPROVED' | 'REJECTED') => Promise<void>;
  handleRollbackExecution: (execution: PlaybookExecutionRecord) => Promise<void>;
}

export const SoarExecutionApprovalsTabs: React.FC<SoarExecutionApprovalsTabsProps> = ({
  bn,
  subTab,
  setSubTab,
  session,
  fsAuthority,
  busyAction,
  playbooks,
  assets,
  incidents,
  approvals,
  executions,
  rollbacks,
  selectedPlaybook,
  selectedAsset,
  eligibleGrantsForAsset,
  eligibleApprovalsForRun,
  riskTierBadge,
  formatDateTimeShort,
  simPlaybookId,
  setSimPlaybookId,
  simAssetId,
  setSimAssetId,
  simTriggerSource,
  setSimTriggerSource,
  simIncidentId,
  setSimIncidentId,
  simResult,
  setSimResult,
  approvalJustification,
  setApprovalJustification,
  approvalTtlHours,
  setApprovalTtlHours,
  execApprovalId,
  setExecApprovalId,
  execGrantId,
  setExecGrantId,
  decisionNotesById,
  setDecisionNotesById,
  rollbackReasonByExecId,
  setRollbackReasonByExecId,
  handleRunDryRun,
  handleSubmitApprovalTicket,
  handleExecuteLive,
  handleDecideApproval,
  handleRollbackExecution,
}) => {
  if (subTab === 'dryrun_execute') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn
              ? '১. ড্রাই-রান ও প্রি-এক্সিকিউশন গেট কনফিগারেশন'
              : '1. Configure Dry-Run & Execution Context'}
          </h3>

          <label className="block space-y-1 text-xs">
            <span className="text-[var(--text-secondary)] font-medium">
              {bn ? 'SOAR প্লেবুক নির্বাচন' : 'Target Playbook (ACTIVE)'}
            </span>
            <select
              value={simPlaybookId}
              onChange={(e) => {
                setSimPlaybookId(e.target.value);
                setSimResult(null);
              }}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="">{bn ? '— প্লেবুক নির্বাচন করুন —' : '— Select Playbook —'}</option>
              {playbooks
                .filter((p) => p.status === 'ACTIVE')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.riskTier}] {p.titleEn}
                  </option>
                ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="text-[var(--text-secondary)] font-medium">
              {bn ? 'টার্গেট ডিজিটাল অ্যাসেট (ফেজ ২)' : 'Target Digital Asset (Phase 2 Registry)'}
            </span>
            <select
              value={simAssetId}
              onChange={(e) => {
                setSimAssetId(e.target.value);
                setSimResult(null);
                setExecGrantId('');
              }}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="">{bn ? '— অ্যাসেট নির্বাচন করুন —' : '— Select Digital Asset —'}</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.canonicalIdentifier} · {a.criticality} {a.otPassiveOnly ? '· OT_PASSIVE_ONLY' : ''}
                </option>
              ))}
            </select>
            {assets.length === 0 && (
              <p className="text-xs text-[var(--status-warning)]">
                {bn
                  ? 'ফেজ ২ রেজিস্ট্রিতে কোনো অ্যাসেট নেই। আগে ফেজ ২ ট্যাবে একটি অ্যাসেট নিবন্ধন করুন।'
                  : 'No Digital Assets found. Register an asset in Phase 2 Registry before running SOAR.'}
              </p>
            )}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-[var(--text-secondary)] font-medium">
                {bn ? 'ট্রিগার উৎস' : 'Trigger Source'}
              </span>
              <select
                value={simTriggerSource}
                onChange={(e) => setSimTriggerSource(e.target.value as TriggerSource)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              >
                {TRIGGER_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
              <span className="block text-xs text-[var(--text-muted)]">
                {bn
                  ? 'AI_AUTONOMOUS সার্ভার দ্বারা কঠোরভাবে নিষিদ্ধ (পলিসি টেস্টের জন্য চেষ্টা করে দেখতে পারেন)।'
                  : 'AI_AUTONOMOUS is fail-closed denied by server policy (selectable to verify guard).'}
              </span>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-[var(--text-secondary)] font-medium">
                {bn ? 'সংশ্লিষ্ট ইনসিডেন্ট (ঐচ্ছিক)' : 'Linked Incident (Optional)'}
              </span>
              <select
                value={simIncidentId}
                onChange={(e) => setSimIncidentId(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option value="">{bn ? '— কোনোটি নয় —' : '— None —'}</option>
                {incidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    [{inc.severity}] {inc.titleEn.slice(0, 40)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            disabled={!selectedPlaybook || selectedPlaybook.status !== 'ACTIVE' || !selectedAsset || busyAction === 'run_dry_run'}
            onClick={() => void handleRunDryRun()}
            className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-bold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            {busyAction === 'run_dry_run'
              ? bn
                ? 'ড্রাই-রান সিমুলেশন চলছে...'
                : 'Simulating Dry-Run...'
              : bn
                ? '১. ড্রাই-রান ব্লাস্ট-রেডিয়াস সিমুলেশন চালান'
                : '1. Run Mandatory Dry-Run Blast-Radius Check'}
          </button>
        </div>

        <div className="xl:col-span-7 space-y-4">
          {!simResult ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-secondary)] space-y-2">
              <AlertTriangle className="w-6 h-6 text-[var(--status-warning)] mx-auto" aria-hidden="true" />
              <p>
                {bn
                  ? 'লাইভ SOAR এক্সিকিউশন বা ৪-আইজ অনুমোদনের আগে বাধ্যতামূলক ড্রাই-রান সিমুলেশন পরিচালনা করুন।'
                  : 'Run a Dry-Run simulation first to compute blast radius, check OT passive interlocks, and generate a verifiable SHA-256 dry-run digest.'}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    DRY-RUN DIGEST: {simResult.dryRunDigestSha256.slice(0, 24)}...
                  </div>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {bn ? 'ব্লাস্ট-রেডিয়াস বিশ্লেষণ' : 'Dry-Run Blast-Radius Report'}
                  </h4>
                </div>
                <span
                  className={`rounded border px-2.5 py-0.5 text-xs font-mono font-bold ${
                    simResult.canProceedToLive
                      ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                      : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                  }`}
                >
                  {simResult.blastRadiusLevel}
                </span>
              </div>

              <p className="text-xs text-[var(--text-primary)] rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
                {simResult.blastRadiusSummary}
              </p>

              <div className="space-y-2">
                {simResult.stepPreviews.map((sp) => (
                  <div
                    key={sp.stepOrder}
                    className={`rounded border px-3 py-2 text-xs ${
                      sp.blockedReason
                        ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--accent-primary)]">
                        #{sp.stepOrder} · {sp.actionType}
                      </span>
                      <span className="text-xs text-[var(--status-success)] font-mono font-semibold">
                        REVERSIBLE
                      </span>
                    </div>
                    <div className="text-[var(--text-primary)] mt-0.5">{sp.projectedEffect}</div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Rollback: {sp.rollbackAction}
                    </div>
                    {sp.blockedReason && (
                      <div className="text-xs text-[var(--status-danger)] font-semibold mt-1">
                        {sp.blockedReason}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {simResult.canProceedToLive && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--status-warning)] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {bn
                          ? '২ক. ৪-আইজ অনুমোদন টিকিট জমা দিন'
                          : '2A. Submit 4-Eyes Approval Ticket'}
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      minLength={8}
                      maxLength={500}
                      value={approvalJustification}
                      onChange={(e) => setApprovalJustification(e.target.value)}
                      placeholder="Operational justification..."
                      aria-label={bn ? 'অপারেশনাল ন্যায্যতা' : 'Operational justification'}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="space-y-1">
                        <span className="text-xs text-[var(--text-secondary)]">
                          {bn ? 'মেয়াদ (ঘণ্টা)' : 'TTL (Hours)'}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={72}
                          value={approvalTtlHours}
                          onChange={(e) => setApprovalTtlHours(Number(e.target.value || 4))}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs font-mono text-[var(--text-primary)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-[var(--text-secondary)]">
                          {bn ? 'ফেজ ২ গ্রান্ট' : 'Phase 2 Grant'}
                        </span>
                        <select
                          value={execGrantId}
                          onChange={(e) => setExecGrantId(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs font-mono text-[var(--text-primary)]"
                        >
                          <option value="">{bn ? '— ঐচ্ছিক —' : '— Select Grant —'}</option>
                          {eligibleGrantsForAsset.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.id.slice(0, 14)} ({g.status})
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction === 'submit_approval'}
                      onClick={() => void handleSubmitApprovalTicket()}
                      className="w-full min-h-[36px] rounded bg-[var(--status-warning)] px-3 py-1.5 text-xs font-bold text-[var(--status-warning-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'submit_approval'
                        ? bn
                          ? 'জমা হচ্ছে...'
                          : 'Submitting...'
                        : bn
                          ? '৪-আইজ অনুমোদনের জন্য পাঠান'
                          : 'Request 4-Eyes Approval'}
                    </button>
                  </div>

                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--status-success)] flex items-center gap-1.5">
                      <Zap className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {bn
                          ? '২খ. নিয়ন্ত্রিত লাইভ এক্সিকিউশন গেট'
                          : '2B. Execute Live (Fail-Closed Gate)'}
                      </span>
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="text-xs text-[var(--text-secondary)]">
                        {bn
                          ? 'অনুমোদিত ৪-আইজ টিকিট'
                          : 'Approved 4-Eyes Ticket'}
                      </span>
                      <select
                        value={execApprovalId}
                        onChange={(e) => setExecApprovalId(e.target.value)}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      >
                        <option value="">
                          {simResult.requiresDualControl
                            ? bn
                              ? '— অনুমোদিত টিকিট নির্বাচন করুন (বাধ্যতামূলক) —'
                              : '— Select APPROVED Ticket (Mandatory) —'
                            : bn
                              ? '— প্যাসিভ রানের জন্য ঐচ্ছিক —'
                              : '— Optional for LOW_PASSIVE —'}
                        </option>
                        {eligibleApprovalsForRun.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.id.slice(0, 14)} · APPROVED by {a.approverUid.slice(0, 8)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="text-xs text-[var(--text-secondary)]">
                        {bn
                          ? 'ফেজ ২ অথরাইজেশন গ্রান্ট'
                          : 'Phase 2 Authorization Grant'}
                      </span>
                      <select
                        value={execGrantId}
                        onChange={(e) => setExecGrantId(e.target.value)}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      >
                        <option value="">
                          {simResult.requiresAuthorizationGrant
                            ? bn
                              ? '— অ্যাক্টিভ কনটেইনমেন্টের জন্য গ্রান্ট বাধ্যতামূলক —'
                              : '— Grant Mandatory for Active Containment —'
                            : bn
                              ? '— প্যাসিভ রানের জন্য ঐচ্ছিক —'
                              : '— Optional for Passive Run —'}
                        </option>
                        {eligibleGrantsForAsset.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.id.slice(0, 16)} · {g.writtenAuthRef}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      disabled={busyAction === 'live_execute'}
                      onClick={() => void handleExecuteLive()}
                      className="w-full min-h-[36px] rounded bg-[var(--status-success)] px-3 py-1.5 text-xs font-bold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'live_execute'
                        ? bn
                          ? 'গেট যাচাই ও এক্সিকিউট হচ্ছে...'
                          : 'Verifying Gate & Executing...'
                        : bn
                          ? 'নিয়ন্ত্রিত লাইভ এক্সিকিউশন চালান'
                          : 'Execute Live Under Governance'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (subTab === 'approvals') {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn
                ? '৪-আইজ ডুয়াল-কন্ট্রোল অনুমোদন কিউ'
                : '4-Eyes Dual-Control Approval Queue'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'কঠোর ৪-আইজ নীতি: আবেদনকারী নিজে নিজের টিকিট অনুমোদন করতে পারবেন না (কোনো রোলের ছাড় নেই)। সিদ্ধান্ত হওয়ার পর টিকিটটি অপরিবর্তনীয় হয়ে যায়।'
                : 'Strict separation of duties enforced: requesters can never self-approve their own SOAR tickets (no role exemption). Decisions lock permanently once recorded.'}
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            UID: {session?.identity.uid.slice(0, 12) || '—'}
          </span>
        </div>

        {approvals.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো ৪-আইজ টিকিট নেই' : 'No Dual-Control Approval Tickets'}
            description={
              bn
                ? 'কোনো ৪-আইজ অনুমোদন টিকিট নেই। ড্রাই-রান ট্যাব থেকে একটি টিকিট জমা দিন।'
                : 'No dual-control approval tickets yet. Run a Dry-Run simulation and submit an approval ticket first.'
            }
            actionLabel={bn ? 'ড্রাই-রান ও লাইভ গেটে যান' : 'Open Dry-Run Gate'}
            onAction={() => setSubTab('dryrun_execute')}
          />
        ) : (
          <div className="space-y-3">
            {approvals.map((apr) => {
              const isPending = apr.status === 'PENDING';
              const isSelf = session?.identity.uid === apr.requestedByUid;
              const canDecide = isPending && !isSelf && fsAuthority.isFirestoreTenantAdmin;

              return (
                <div
                  key={apr.id}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        {apr.playbookTitle}
                      </div>
                      <div className="text-xs font-mono text-[var(--text-secondary)] flex flex-wrap gap-2">
                        <span>ID: {apr.id}</span>
                        <span>·</span>
                        <span>TARGET: {apr.targetAssetIdentifier}</span>
                        <span>·</span>
                        <span>DRY-RUN: {apr.dryRunDigestSha256.slice(0, 14)}...</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-mono font-semibold ${riskTierBadge[apr.riskTier]}`}
                      >
                        {apr.riskTier}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-mono font-semibold ${
                          apr.status === 'APPROVED'
                            ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                            : apr.status === 'REJECTED' || apr.status === 'EXPIRED'
                              ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                              : 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                        }`}
                      >
                        {apr.status}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] p-2.5 space-y-1">
                      <div className="text-xs font-mono text-[var(--text-muted)]">
                        {bn ? 'ব্লাস্ট রেডিয়াস ও ন্যায্যতা' : 'Blast Radius & Justification'}
                      </div>
                      <p className="text-[var(--text-primary)]">{apr.blastRadiusSummary}</p>
                      <p className="text-[var(--text-secondary)]">Justification: {apr.justification}</p>
                    </div>
                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] p-2.5 space-y-1 font-mono text-xs">
                      <div className="text-[var(--text-primary)]">Requested By: {apr.requestedByUid}</div>
                      <div className="text-[var(--text-muted)] flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Expires: {formatDateTimeShort(apr.expiresAtMs)}
                      </div>
                      {apr.approverUid && (
                        <div className="text-[var(--status-success)]">
                          Decided By: {apr.approverUid} ({apr.decisionNotes})
                        </div>
                      )}
                    </div>
                  </div>

                  {isPending && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <input
                        type="text"
                        value={decisionNotesById[apr.id] || ''}
                        onChange={(e) =>
                          setDecisionNotesById((prev) => ({
                            ...prev,
                            [apr.id]: e.target.value,
                          }))
                        }
                        placeholder={
                          bn
                            ? 'অনুমোদন বা বাতিলের কারণ লিখুন (ন্যূনতম ৬ অক্ষর)...'
                            : 'Enter 4-eyes review rationale (min 6 chars)...'
                        }
                        aria-label={bn ? 'পর্যালোচনার কারণ' : '4-eyes review rationale'}
                        className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                      {canDecide ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyAction === `apr_${apr.id}`}
                            onClick={() => void handleDecideApproval(apr.id, 'APPROVED')}
                            className="min-h-[34px] rounded bg-[var(--status-success)] px-3 py-1.5 text-xs font-bold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                          >
                            {bn ? 'অনুমোদন (Approve)' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === `apr_${apr.id}`}
                            onClick={() => void handleDecideApproval(apr.id, 'REJECTED')}
                            className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--status-danger)] hover:opacity-85 cursor-pointer disabled:opacity-50"
                          >
                            {bn ? 'প্রত্যাখ্যান (Reject)' : 'Reject'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-[var(--status-warning)] px-2">
                          {bn
                            ? 'সেপারেশন-অব-ডিউটিস: ভিন্ন অ্যাডমিন অনুমোদন দেবেন'
                            : '4-Eyes Lock: Independent Tenant Admin required'}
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
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      <div className="xl:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          {bn
            ? 'SOAR এক্সিকিউশন ও ড্রাই-রান লেজার'
            : 'SOAR Execution & Dry-Run Audit Ledger'}
        </h3>
        {executions.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো এক্সিকিউশন রেকর্ড নেই' : 'No SOAR Executions'}
            description={
              bn
                ? 'এখনো কোনো SOAR এক্সিকিউশন রেকর্ড নেই।'
                : 'No SOAR executions recorded yet.'
            }
          />
        ) : (
          <div className="space-y-3">
            {executions.map((ex) => (
              <div
                key={ex.id}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {ex.playbookTitle}
                    </div>
                    <div className="text-xs font-mono text-[var(--text-secondary)]">
                      {ex.id} · {ex.targetAssetIdentifier} · {ex.executionMode} · {ex.triggerSource}
                    </div>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-mono font-bold ${
                      ex.status === 'EXECUTED'
                        ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                        : ex.status === 'ROLLED_BACK'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                          : 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]'
                    }`}
                  >
                    {ex.status}
                  </span>
                </div>

                <div className="text-xs font-mono text-[var(--text-secondary)] space-y-0.5">
                  <div>Plan SHA-256: {ex.executionPlanDigestSha256.slice(0, 24)}...</div>
                  <div>Idempotency Key: {ex.idempotencyKeySha256.slice(0, 24)}...</div>
                  {ex.approvalRequestId && <div>Approval ID: {ex.approvalRequestId}</div>}
                  {ex.authorizationGrantId && (
                    <div>AuthZ Grant ID: {ex.authorizationGrantId}</div>
                  )}
                  {ex.rollbackRecordId && (
                    <div className="text-[var(--accent-primary)] font-semibold">
                      Rollback Proof: {ex.rollbackRecordId}
                    </div>
                  )}
                </div>

                {ex.status === 'EXECUTED' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <input
                      type="text"
                      value={rollbackReasonByExecId[ex.id] || ''}
                      onChange={(e) =>
                        setRollbackReasonByExecId((prev) => ({
                          ...prev,
                          [ex.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        bn
                          ? 'রোলব্যাকের কারণ লিখুন (ঐচ্ছিক, ন্যূনতম ৮ অক্ষর)...'
                          : 'Rollback reason (e.g., false positive cleared)...'
                      }
                      aria-label={bn ? 'রোলব্যাকের কারণ' : 'Rollback reason'}
                      className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      disabled={busyAction === `rb_${ex.id}`}
                      onClick={() => void handleRollbackExecution(ex)}
                      className="inline-flex items-center justify-center gap-1.5 rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-85 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      {busyAction === `rb_${ex.id}`
                        ? bn
                          ? 'রোলব্যাক হচ্ছে...'
                          : 'Rolling Back...'
                        : bn
                          ? 'রিভার্সিবল রোলব্যাক চালান'
                          : 'Execute Reversible Rollback'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="xl:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          {bn
            ? 'অপরিবর্তনীয় রোলব্যাক প্রমাণ (WORM)'
            : 'Immutable Rollback Proofs (WORM)'}
        </h3>
        {rollbacks.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো রোলব্যাক প্রমাণ নেই' : 'No Rollback Proofs Yet'}
            description={
              bn
                ? 'এখনো কোনো রোলব্যাক রেকর্ড তৈরি হয়নি।'
                : 'No reversible rollbacks executed yet.'
            }
          />
        ) : (
          <div className="space-y-3">
            {rollbacks.map((rb) => (
              <div
                key={rb.id}
                className="rounded-md border border-[var(--accent-primary)]/40 bg-[var(--surface-secondary)] p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[var(--accent-primary)]">{rb.id}</span>
                  <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    {formatDateTimeShort(rb.createdAtMs)}
                  </span>
                </div>
                <div className="text-[var(--text-primary)]">
                  Target: <span className="font-mono">{rb.targetAssetIdentifier}</span>
                </div>
                <div className="text-[var(--text-secondary)]">Reason: {rb.rollbackReason}</div>
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  Digest: {rb.rollbackDigestSha256.slice(0, 28)}...
                </div>
                <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)]">
                  {rb.reversedSteps.map((rs) => (
                    <div key={rs.originalStepOrder} className="text-xs text-[var(--status-success)] font-mono">
                      ↺ Step #{rs.originalStepOrder} ({rs.actionType}): {rs.rollbackAction}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
