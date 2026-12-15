import React, { useEffect, useState } from 'react';
import {
  Users,
  CheckCircle2,
  Lock,
  Check,
  FileCheck,
  UserCheck,
  RefreshCw,
  AlertTriangle,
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
      if (pbs.length > 0 && !pbs.some((p) => p.id === selectedPlaybookId)) {
        setSelectedPlaybookId(pbs[0].id);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'ফোর-আইজ ডুয়াল-কন্ট্রোল অনুমোদন ইঞ্জিন' : 'Four-Eyes Dual-Control Approval Queue'}
            </h2>
            <span className="rounded bg-purple-500/20 px-2 py-0.5 text-[10px] font-mono text-purple-300 border border-purple-500/30">
              LIVE · {tenantName}
            </span>
          </div>
          <p className="text-xs text-slate-400">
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
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition-colors shadow-sm cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{bn ? 'নতুন অনুমোদন টিকিট' : 'New 4-Eyes Ticket'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/20 px-4 py-2.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {actionMsg && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {showNewModal && (
        <div className="rounded-lg border border-cyan-500/40 bg-[#0F172A] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="text-sm font-bold text-cyan-300 flex items-center gap-2">
              <Lock className="h-4 w-4" />
              <span>{bn ? 'নতুন ডুয়াল-কন্ট্রোল অ্যাকশন সাবমিট (অটো ড্রাই-রানসহ)' : 'Submit Dual-Control Ticket (Runs Dry-Run First)'}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowNewModal(false)}
              className="text-slate-400 hover:text-white text-xs font-mono cursor-pointer"
            >
              Close [✕]
            </button>
          </div>

          {playbooks.length === 0 || assets.length === 0 ? (
            <div className="text-xs text-amber-300 space-y-2">
              <div>
                {bn
                  ? 'টিকিট তৈরির জন্য কমপক্ষে ১টি SOAR প্লেবুক এবং ১টি রেজিস্টার্ড ডিজিটাল অ্যাসেট প্রয়োজন।'
                  : 'At least 1 SOAR playbook and 1 registered digital asset are required.'}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('soar_approvals')}
                  className="rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-[11px] font-mono text-cyan-300 cursor-pointer"
                >
                  Open Phase 7 SOAR
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('asset_registry')}
                  className="rounded border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-mono text-emerald-300 cursor-pointer"
                >
                  Open Phase 2 Registry
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitNew(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-mono text-slate-400">
                    {bn ? 'SOAR প্লেবুক' : 'SOAR Playbook'}
                  </label>
                  <select
                    value={selectedPlaybookId}
                    onChange={(e) => setSelectedPlaybookId(e.target.value)}
                    className="w-full mt-1 rounded bg-[#090E1A] border border-slate-700 px-3 py-2 text-xs text-slate-200"
                  >
                    {playbooks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.titleEn} ({p.riskTier})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-mono text-slate-400">
                    {bn ? 'টার্গেট অ্যাসেট' : 'Target Registered Asset'}
                  </label>
                  <select
                    value={selectedAssetId}
                    onChange={(e) => setSelectedAssetId(e.target.value)}
                    className="w-full mt-1 rounded bg-[#090E1A] border border-slate-700 px-3 py-2 text-xs text-slate-200"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.canonicalIdentifier} ({a.criticality})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-mono text-slate-400">
                  {bn ? 'বাধ্যতামূলক কারিগরি ব্যাখ্যা' : 'Technical Justification'}
                </label>
                <textarea
                  value={newJustification}
                  onChange={(e) => setNewJustification(e.target.value)}
                  rows={2}
                  placeholder="Specify incident/alert reference and why containment is justified..."
                  className="w-full mt-1 rounded bg-[#090E1A] border border-slate-700 px-3 py-2 text-xs text-slate-200 placeholder-slate-500"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busyId === 'NEW'}
                  className="px-4 py-1.5 text-xs font-bold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
                >
                  {busyId === 'NEW'
                    ? bn ? 'ড্রাই-রান ও সাবমিট চলছে...' : 'Running Dry-Run & Submitting...'
                    : bn ? 'ড্রাই-রান যাচাই করে সাবমিট করুন' : 'Dry-Run & Submit Ticket'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="rounded-lg border border-slate-800 bg-[#0F172A] overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-300">
            {bn ? 'লাইভ অনুমোদন কিউ' : 'Tenant Dual-Control Approval Tickets'}
          </div>
          <div className="text-[11px] font-mono text-cyan-400">
            Pending: {requests.filter((r) => r.status === 'PENDING').length} / {requests.length}
          </div>
        </div>

        {requests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 space-y-2">
            <div>
              {bn
                ? 'এই টেন্যান্টে এখনো কোনো ডুয়াল-কন্ট্রোল অনুমোদন টিকিট নেই।'
                : 'No dual-control approval tickets exist in this tenant yet.'}
            </div>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-[11px] font-mono text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
            >
              {bn ? 'প্রথম টিকিট তৈরি করুন' : 'Create First Approval Ticket'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {requests.map((req) => {
              const isPending = req.status === 'PENDING';
              const selfBlocked = req.requestedByUid === currentUid && !isPlatformAdmin;
              return (
                <div key={req.id} className="p-4 sm:p-5 space-y-3 hover:bg-[#111A2E]/40 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-slate-400">{req.id}</span>
                      <span className="font-semibold text-sm text-slate-100">{req.playbookTitle}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-cyan-300">
                        {req.riskTier}
                      </span>
                    </div>

                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-mono font-semibold w-fit ${
                        isPending
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : req.status === 'APPROVED'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-300 bg-[#090E1A] p-3 rounded border border-slate-800/80 space-y-1">
                    <div className="text-[11px] font-mono text-cyan-400">
                      Target: <code className="text-slate-200">{req.targetAssetIdentifier}</code>
                    </div>
                    <div>{req.justification}</div>
                    <div className="text-[11px] text-slate-400">{req.blastRadiusSummary}</div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400">
                    <div className="flex items-center gap-2">
                      <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
                      <span>
                        Requested by: <strong className="text-slate-200 font-mono">{req.requestedByUid}</strong>
                      </span>
                      <span className="text-slate-500">· {new Date(req.createdAtMs).toISOString()}</span>
                    </div>
                    {req.approverUid && (
                      <div className="flex items-center gap-1.5 text-emerald-400 font-mono">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approver: {req.approverUid}</span>
                      </div>
                    )}
                  </div>

                  <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1.5">
                    <FileCheck className="h-3 w-3 text-cyan-400" />
                    <span>Dry-Run SHA-256:</span>
                    <span className="text-cyan-300/80 break-all">{req.dryRunDigestSha256}</span>
                  </div>

                  {isPending && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                      <input
                        type="text"
                        value={decisionNotesById[req.id] || ''}
                        onChange={(e) =>
                          setDecisionNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder={bn ? 'অনুমোদন/প্রত্যাখ্যান নোট লিখুন...' : 'Review decision notes...'}
                        className="flex-1 rounded bg-[#090E1A] border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
                      />
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => void handleDecision(req, 'REJECTED')}
                        className="px-3 py-1 rounded text-xs font-semibold text-rose-300 border border-rose-900/40 bg-rose-950/20 hover:bg-rose-900/30 cursor-pointer disabled:opacity-50"
                      >
                        {bn ? 'প্রত্যাখ্যান' : 'Reject'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id || selfBlocked}
                        title={selfBlocked ? 'Four-eyes separation prohibits self-approval' : ''}
                        onClick={() => void handleDecision(req, 'APPROVED')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 cursor-pointer disabled:opacity-40"
                      >
                        <Check className="h-3.5 w-3.5" />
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
