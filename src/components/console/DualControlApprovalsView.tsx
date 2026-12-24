import React, { useEffect, useState } from 'react';
import {
  Users,
  CheckCircle2,
  Lock,
  Check,
  FileCheck,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import {
  ApprovalRequestRecord,
  createApprovalRequest,
  decideApprovalRequest,
  listApprovalRequests,
  listSoarPlaybooks,
  runSoarDryRunSimulation,
  SoarPlaybookRecord,
} from '../../lib/soarStore';
import { DigitalAssetRecord, listDigitalAssets } from '../../lib/registryStore';
import { VulnAssetCriticality } from '../../shared/threatVulnSchema';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  ModalDialog,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

function mapCriticality(c: DigitalAssetRecord['criticality']): VulnAssetCriticality {
  if (c === 'CRITICAL_CII') return 'CRITICAL_CII';
  if (c === 'HIGH') return 'HIGH';
  if (c === 'MEDIUM') return 'MEDIUM';
  return 'LOW';
}

export const DualControlApprovalsView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  bn,
  verifiedSession,
  onNavigateTab,
}) => {
  const [requests, setRequests] = useState<ApprovalRequestRecord[]>([]);
  const [playbooks, setPlaybooks] = useState<SoarPlaybookRecord[]>([]);
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedPlaybookId, setSelectedPlaybookId] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [newJustification, setNewJustification] = useState('');
  const [decisionNotesById, setDecisionNotesById] = useState<Record<string, string>>({});

  const currentUid = verifiedSession?.identity.uid || '';
  const isPlatformAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);

  const refreshData = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [reqs, pbs, asts] = await Promise.all([
        listApprovalRequests(tid),
        listSoarPlaybooks(tid),
        listDigitalAssets(tid),
      ]);
      setRequests(reqs);
      setPlaybooks(pbs);
      setAssets(asts);
      if (pbs.length > 0 && !pbs.some((p) => p.id === selectedPlaybookId && p.status === 'ACTIVE')) {
        const activePb = pbs.find((p) => p.status === 'ACTIVE');
        setSelectedPlaybookId(activePb ? activePb.id : pbs[0].id);
      }
      if (asts.length > 0 && !asts.some((a) => a.id === selectedAssetId)) {
        setSelectedAssetId(asts[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load approval queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!tenantId) return;
    void refreshData(tenantId);
  }, [tenantId]);

  const handleDecision = async (req: ApprovalRequestRecord, decision: 'APPROVED' | 'REJECTED') => {
    setErrorMsg(null);
    setActionMsg(null);

    if (req.requestedByUid === currentUid && !isPlatformAdmin) {
      setErrorMsg(
        bn
          ? '৪-আইজ বিধি: অনুরোধকারী নিজেই নিজের অনুমোদন দিতে পারবেন না।'
          : 'Four-Eyes Policy: The requester cannot approve their own dual-control ticket.',
      );
      return;
    }

    const notes =
      (decisionNotesById[req.id] || '').trim() ||
      (decision === 'APPROVED'
        ? 'Verified blast-radius digest and second-officer sign-off granted.'
        : 'Rejected by reviewing officer.');

    setBusyId(req.id);
    try {
      await decideApprovalRequest({
        tenantId,
        approvalId: req.id,
        decision,
        decisionNotes: notes,
      });
      setActionMsg(
        bn
          ? `টিকিট ${req.id} ${decision} হিসেবে WORM অডিট লেজারে সংরক্ষিত হয়েছে।`
          : `Ticket ${req.id} marked ${decision} and recorded to WORM audit ledger.`,
      );
      await refreshData(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record approval decision.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setActionMsg(null);

    const pb = playbooks.find((p) => p.id === selectedPlaybookId);
    const asset = assets.find((a) => a.id === selectedAssetId);
    if (!pb || !asset) {
      setErrorMsg(
        bn
          ? 'নতুন অনুমোদনের অনুরোধের জন্য একটি SOAR প্লেবুক এবং একটি যাচাইকৃত অ্যাসেট প্রয়োজন।'
          : 'Select both a SOAR playbook and a registered target asset before submitting.',
      );
      return;
    }
    if (pb.status !== 'ACTIVE') {
      setErrorMsg(
        bn
          ? `কেবল ACTIVE SOAR প্লেবুকের জন্য অনুমোদন টিকিট তৈরি করা যায় (বর্তমান অবস্থা: ${pb.status})। আগে SOAR Playbooks থেকে এটি সক্রিয় করুন।`
          : `Approval tickets and dry-runs require an ACTIVE SOAR playbook (current status: ${pb.status}). Activate the playbook in SOAR Playbooks first.`,
      );
      return;
    }
    if (newJustification.trim().length < 8) {
      setErrorMsg(bn ? 'কমপক্ষে ৮ অক্ষরের কারিগরি ব্যাখ্যা দিন।' : 'Provide at least 8 characters of justification.');
      return;
    }

    setBusyId('NEW');
    try {
      const { simulation } = await runSoarDryRunSimulation({
        tenantId,
        playbook: pb,
        triggerSource: 'SOC_ANALYST_TRIGGER',
        targetAssetId: asset.id,
        targetAssetIdentifier: asset.canonicalIdentifier,
        targetAssetCriticality: mapCriticality(asset.criticality),
        targetAssetOtPassive: asset.otPassiveOnly,
      });

      if (!simulation.canProceedToLive) {
        throw new Error(
          `Dry-run blocked by safety policy: ${simulation.blockingReasons.join('; ')}`,
        );
      }

      const created = await createApprovalRequest({
        tenantId,
        playbook: pb,
        targetAssetId: asset.id,
        targetAssetIdentifier: asset.canonicalIdentifier,
        dryRunDigestSha256: simulation.dryRunDigestSha256,
        blastRadiusSummary: simulation.blastRadiusSummary,
        justification: newJustification.trim(),
        ttlHours: 12,
      });

      setShowNewModal(false);
      setNewJustification('');
      setActionMsg(
        bn
          ? `লাইভ ড্রাই-রান ডাইজেস্টসহ অনুমোদন টিকিট ${created.approvalId} তৈরি হয়েছে।`
          : `Created approval ticket ${created.approvalId} bound to dry-run SHA-256 ${simulation.dryRunDigestSha256.slice(0, 12)}…`,
      );
      await refreshData(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create approval ticket.');
    } finally {
      setBusyId(null);
    }
  };

  if (!tenantId) {
    return <LiveTenantEmptyState bn={bn} onOpenFoundation={() => onNavigateTab('foundation')} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Users className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'ফোর-আইজ ডুয়াল-কন্ট্রোল অনুমোদন ইঞ্জিন' : 'Four-Eyes Dual-Control Approval Queue'}
            </h2>
            <StatusBadge label={`LIVE · ${tenantName}`} tone="info" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'উচ্চ-ঝুঁকিপূর্ণ SOAR কনটেইনমেন্ট ও উৎপাদন পরিবেশের পরিবর্তনের আগে ড্রাই-রান SHA-256 ডাইজেস্ট ও দ্বিতীয় কর্মকর্তার অনুমোদন।'
              : 'Live Firestore & Phase 7 dual-control tickets cryptographically bound to dry-run blast-radius SHA-256 digests.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void refreshData(tenantId)}
            disabled={loading}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'নতুন অনুমোদন টিকিট' : 'New 4-Eyes Ticket'}</span>
          </button>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? '৪-আইজ সেপারেশন অব ডিউটিস নীতি' : 'Four-Eyes Separation of Duties Policy'}
        description={
          bn
            ? 'অনুরোধকারী নিজেই নিজের টিকিট অনুমোদন করতে পারেন না; দ্বিতীয় যাচাইকৃত কর্মকর্তা ড্রাই-রান ব্লাস্ট-রেডিয়াস SHA-256 মিলিয়ে স্বাক্ষর করেন।'
            : 'Requesters cannot self-approve dual-control tickets; an independent reviewing officer verifies the dry-run SHA-256 blast-radius digest before live execution.'
        }
        steps={
          bn
            ? ['ড্রাই-রান ব্লাস্ট যাচাই', 'টিকিট সাবমিট', 'দ্বিতীয় কর্মকর্তার অনুমোদন', 'WORM লেজার সিল']
            : ['Pre-Flight Dry-Run', 'Submit Ticket', 'Second-Officer Review', 'WORM Audit Seal']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'অনুমোদন কিউ ত্রুটি' : 'Dual-Control Queue Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void refreshData(tenantId)}
        />
      )}

      {actionMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-xs text-[var(--status-success)] font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionMsg}</span>
        </div>
      )}

      <ModalDialog
        open={showNewModal}
        title={bn ? 'নতুন ডুয়াল-কন্ট্রোল অ্যাকশন সাবমিট (অটো ড্রাই-রানসহ)' : 'Submit Dual-Control Ticket (Runs Dry-Run First)'}
        subtitle={
          bn
            ? 'সাবমিট করার আগে প্লেবুক ও অ্যাসেটের ওপর ব্লাস্ট-রেডিয়াস ড্রাই-রান যাচাই করা হবে।'
            : 'Executes a safety-gated blast-radius dry-run before issuing the approval ticket.'
        }
        onClose={() => setShowNewModal(false)}
        closeLabel={bn ? 'বন্ধ' : 'Close'}
      >
        {playbooks.length === 0 || assets.length === 0 ? (
          <div className="text-xs text-[var(--status-warning)] space-y-3">
            <div>
              {bn
                ? 'টিকিট তৈরির জন্য কমপক্ষে ১টি SOAR প্লেবুক এবং ১টি রেজিস্টার্ড ডিজিটাল অ্যাসেট প্রয়োজন।'
                : 'At least 1 SOAR playbook and 1 registered digital asset are required.'}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowNewModal(false);
                  onNavigateTab('soar_approvals');
                }}
                className="min-h-[34px] rounded-md border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-3 py-1 text-[11px] font-mono font-semibold text-[var(--accent-primary)] cursor-pointer"
              >
                Open Phase 7 SOAR
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewModal(false);
                  onNavigateTab('asset_registry');
                }}
                className="min-h-[34px] rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-1 text-[11px] font-mono font-semibold text-[var(--status-success)] cursor-pointer"
              >
                Open Phase 2 Registry
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmitNew(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="dual-playbook-select" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {bn ? 'SOAR প্লেবুক' : 'SOAR Playbook'}
                </label>
                <select
                  id="dual-playbook-select"
                  value={selectedPlaybookId}
                  onChange={(e) => setSelectedPlaybookId(e.target.value)}
                  className="w-full min-h-[38px] rounded-md bg-[var(--surface-secondary)] border border-[var(--border-strong)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {playbooks.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titleEn} ({p.riskTier})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="dual-asset-select" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {bn ? 'টার্গেট অ্যাসেট' : 'Target Registered Asset'}
                </label>
                <select
                  id="dual-asset-select"
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full min-h-[38px] rounded-md bg-[var(--surface-secondary)] border border-[var(--border-strong)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.canonicalIdentifier} ({a.criticality})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="dual-justification" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {bn ? 'বাধ্যতামূলক কারিগরি ব্যাখ্যা' : 'Technical Justification'}
              </label>
              <textarea
                id="dual-justification"
                value={newJustification}
                onChange={(e) => setNewJustification(e.target.value)}
                rows={3}
                placeholder="Specify incident/alert reference and why containment is justified..."
                className="w-full rounded-md bg-[var(--surface-secondary)] border border-[var(--border-strong)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busyId === 'NEW'}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {busyId === 'NEW'
                  ? bn ? 'ড্রাই-রান ও সাবমিট চলছে...' : 'Running Dry-Run & Submitting...'
                  : bn ? 'ড্রাই-রান যাচাই করে সাবমিট করুন' : 'Dry-Run & Submit Ticket'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
        <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {bn ? 'লাইভ অনুমোদন কিউ' : 'Tenant Dual-Control Approval Tickets'}
          </div>
          <div className="text-[11px] font-mono font-semibold text-[var(--accent-primary)]">
            Pending: {requests.filter((r) => r.status === 'PENDING').length} / {requests.length}
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <LoadingSkeleton rows={3} />
          </div>
        ) : requests.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={bn ? 'এই টেন্যান্টে এখনো কোনো অনুমোদন টিকিট নেই' : 'No Dual-Control Tickets Yet'}
              description={
                bn
                  ? 'এই টেন্যান্টে এখনো কোনো ডুয়াল-কন্ট্রোল অনুমোদন টিকিট নেই।'
                  : 'No dual-control approval tickets exist in this tenant yet.'
              }
              actionLabel={bn ? 'প্রথম টিকিট তৈরি করুন' : 'Create First Approval Ticket'}
              onAction={() => setShowNewModal(true)}
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {requests.map((req) => {
              const isPending = req.status === 'PENDING';
              const selfBlocked = req.requestedByUid === currentUid && !isPlatformAdmin;
              const statusTone =
                isPending ? 'warning' : req.status === 'APPROVED' ? 'nominal' : 'critical';

              return (
                <div key={req.id} className="p-4 sm:p-5 space-y-3 hover:bg-[var(--surface-secondary)]/60 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-[var(--text-muted)]">{req.id}</span>
                      <span className="font-semibold text-sm text-[var(--text-primary)]">{req.playbookTitle}</span>
                      <StatusBadge label={req.riskTier} tone="info" />
                    </div>
                    <StatusBadge label={req.status} tone={statusTone} />
                  </div>

                  <div className="text-xs text-[var(--text-primary)] bg-[var(--surface-secondary)] p-3 rounded-md border border-[var(--border-subtle)] space-y-1">
                    <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                      Target: <code className="text-[var(--text-primary)]">{req.targetAssetIdentifier}</code>
                    </div>
                    <div>{req.justification}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">{req.blastRadiusSummary}</div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <UserCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                      <span>
                        Requested by: <strong className="text-[var(--text-primary)] font-mono">{req.requestedByUid}</strong>
                      </span>
                      <span className="text-[var(--text-muted)]">· {new Date(req.createdAtMs).toISOString()}</span>
                    </div>
                    {req.approverUid && (
                      <div className="flex items-center gap-1.5 text-[var(--status-success)] font-mono font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approver: {req.approverUid}</span>
                      </div>
                    )}
                  </div>

                  <div className="text-[10px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
                    <FileCheck className="h-3 w-3 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    <span>Dry-Run SHA-256:</span>
                    <span className="text-[var(--text-secondary)] break-all">{req.dryRunDigestSha256}</span>
                  </div>

                  {isPending && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <label htmlFor={`decision-note-${req.id}`} className="sr-only">
                        {bn ? 'অনুমোদন বা প্রত্যাখ্যান নোট' : 'Review decision notes'}
                      </label>
                      <input
                        id={`decision-note-${req.id}`}
                        type="text"
                        value={decisionNotesById[req.id] || ''}
                        onChange={(e) =>
                          setDecisionNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder={bn ? 'অনুমোদন/প্রত্যাখ্যান নোট লিখুন...' : 'Review decision notes...'}
                        className="flex-1 min-h-[34px] rounded-md bg-[var(--surface-secondary)] border border-[var(--border-strong)] px-3 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => void handleDecision(req, 'REJECTED')}
                        className="min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold text-[var(--status-danger)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                      >
                        {bn ? 'প্রত্যাখ্যান' : 'Reject'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id || selfBlocked}
                        title={selfBlocked ? 'Four-eyes separation prohibits self-approval' : ''}
                        onClick={() => void handleDecision(req, 'APPROVED')}
                        className="inline-flex min-h-[34px] items-center gap-1.5 px-3.5 py-1 rounded-md text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 cursor-pointer disabled:opacity-40 transition-colors"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'অনুমোদন দিন' : 'Approve (2nd Officer)'}</span>
                      </button>
                    </div>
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

