import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { DigitalAssetRecord, listDigitalAssets } from '../../lib/registryStore';
import {
  ApprovalRequestRecord,
  createApprovalRequest,
  createSoarPlaybook,
  executeSoarPlaybookLive,
  executeSoarRollback,
  listApprovalRequests,
  listPlaybookExecutions,
  listSoarPlaybooks,
  PlaybookExecutionRecord,
  runSoarDryRunSimulation,
  SoarPlaybookRecord,
  updateSoarPlaybookStatus,
} from '../../lib/soarStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

type DryRunSimulationPayload = Awaited<ReturnType<typeof runSoarDryRunSimulation>>['simulation'];

interface StoredDryRunResult {
  playbookId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  targetAssetCriticality: DigitalAssetRecord['criticality'];
  targetAssetOtPassive: boolean;
  simulation: DryRunSimulationPayload;
  ranAtIso: string;
}

export const SoarPlaybooksView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  bn,
  onNavigateTab,
}) => {
  const [playbooks, setPlaybooks] = useState<SoarPlaybookRecord[]>([]);
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [executions, setExecutions] = useState<PlaybookExecutionRecord[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Strict separation between Dry-Run Simulation and Live Execution (UI-SEC-02)
  const [dryRunsByPlaybook, setDryRunsByPlaybook] = useState<Record<string, StoredDryRunResult>>({});
  const [pendingLiveConfirm, setPendingLiveConfirm] = useState<{
    playbook: SoarPlaybookRecord;
    dryRun: StoredDryRunResult;
    approvedTicket: ApprovalRequestRecord | null;
  } | null>(null);

  const loadSoar = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [pbList, aList, aprList, exList] = await Promise.all([
        listSoarPlaybooks(tid),
        listDigitalAssets(tid),
        listApprovalRequests(tid),
        listPlaybookExecutions(tid),
      ]);
      setPlaybooks(pbList);
      setAssets(aList);
      setApprovals(aprList);
      setExecutions(exList);
      if (aList.length > 0 && !aList.some((a) => a.id === selectedAssetId)) {
        setSelectedAssetId(aList[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load SOAR playbooks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSoar(tenantId);
  }, [tenantId]);

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) || assets[0] || null;

  const handleCreateBaselinePlaybook = async () => {
    if (!tenantId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await createSoarPlaybook({
        tenantId,
        titleEn: 'Block Malicious C2 Edge IP & Notify SOC (Reversible)',
        titleBn: 'ক্ষতিকর C2 আইপি ব্লক ও SOC নোটিফিকেশন (রিভার্সিবল)',
        description: 'Governed SOAR containment workflow enforcing dry-run verification and reversible rollback.',
        declaredRiskTier: 'LOW_PASSIVE',
        otSafeOnly: true,
        mitreTechniques: ['T1059.004'],
        activateImmediately: true,
        steps: [
          {
            stepOrder: 1,
            actionType: 'ENRICH_IOC_LOOKUP',
            title: 'Enrich Threat IOC via CIRT Index',
            targetScope: 'SIEM_IOC_CORRELATOR',
            rollbackAction: 'Clear temporary enrichment cache',
            timeoutSec: 30,
          },
          {
            stepOrder: 2,
            actionType: 'PASSIVE_NOTIFY_CERT',
            title: 'Dispatch Governed Containment Advisory',
            targetScope: 'SOC_TIER2_QUEUE',
            rollbackAction: 'Retract advisory notice with addendum',
            timeoutSec: 30,
          },
        ],
      });
      await loadSoar(tenantId);
      setActionMsg(`Created & activated SOAR playbook ${res.playbookId} (SHA256=${res.definitionDigestSha256.slice(0, 12)}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Playbook creation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleActivatePlaybook = async (pb: SoarPlaybookRecord) => {
    if (!tenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await updateSoarPlaybookStatus({
        tenantId,
        playbookId: pb.id,
        newStatus: 'ACTIVE',
      });
      await loadSoar(tenantId);
      setActionMsg(`Activated SOAR playbook "${pb.titleEn}" (${pb.id}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to activate playbook.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * STEP 1 (SIMULATION ONLY): Runs blast-radius & safety-gate dry-run without executing any live action.
   */
  const handleRunDryRunOnly = async (pb: SoarPlaybookRecord) => {
    if (!tenantId) return;
    if (!selectedAsset) {
      setErrorMsg(
        bn
          ? 'ড্রাই-রান সিমুলেশন চালানোর আগে ন্যাশনাল অ্যাসেট রেজিস্ট্রিতে অন্তত একটি অনুমোদিত টার্গেট অ্যাসেট নিবন্ধন করুন।'
          : 'Register at least one authorized target digital asset in the National Asset Registry before running a SOAR simulation.',
      );
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const dry = await runSoarDryRunSimulation({
        tenantId,
        playbook: pb,
        triggerSource: 'SOC_ANALYST_TRIGGER',
        targetAssetId: selectedAsset.id,
        targetAssetIdentifier: selectedAsset.canonicalIdentifier,
        targetAssetCriticality: selectedAsset.criticality,
        targetAssetOtPassive: Boolean(selectedAsset.otPassiveOnly),
      });

      const stored: StoredDryRunResult = {
        playbookId: pb.id,
        targetAssetId: selectedAsset.id,
        targetAssetIdentifier: selectedAsset.canonicalIdentifier,
        targetAssetCriticality: selectedAsset.criticality,
        targetAssetOtPassive: Boolean(selectedAsset.otPassiveOnly),
        simulation: dry.simulation,
        ranAtIso: new Date().toISOString(),
      };
      setDryRunsByPlaybook((prev) => ({ ...prev, [pb.id]: stored }));
      await loadSoar(tenantId);

      if (!dry.simulation.canProceedToLive) {
        setErrorMsg(
          `[SIMULATION BLOCKED] Safety gate prevented live execution: ${dry.simulation.blockingReasons.join('; ')}`,
        );
      } else {
        setActionMsg(
          `[SIMULATION COMPLETE — NO LIVE ACTION EXECUTED] Blast radius: ${dry.simulation.blastRadiusLevel} · Digest: ${dry.simulation.dryRunDigestSha256.slice(0, 14)}… Review the simulation report before triggering live execution.`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SOAR dry-run simulation failed.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Opens explicit dangerous-action ConfirmationDialog before live execution or 4-eyes submission.
   */
  const handleRequestLiveExecution = (pb: SoarPlaybookRecord) => {
    setErrorMsg(null);
    setActionMsg(null);

    if (pb.status !== 'ACTIVE') {
      setErrorMsg('Playbook must be ACTIVE before live execution.');
      return;
    }
    const dryRun = dryRunsByPlaybook[pb.id];
    if (!dryRun || !selectedAsset || dryRun.targetAssetId !== selectedAsset.id) {
      setErrorMsg(
        bn
          ? 'লাইভ এক্সিকিউশনের আগে নির্বাচিত টার্গেট অ্যাসেটের জন্য একটি সফল ড্রাই-রান সিমুলেশন সম্পন্ন করতে হবে।'
          : 'You must complete a fresh Dry-Run Simulation for the currently selected target asset before executing live.',
      );
      return;
    }
    if (!dryRun.simulation.canProceedToLive) {
      setErrorMsg(
        `Live execution blocked by dry-run safety gate: ${dryRun.simulation.blockingReasons.join('; ')}`,
      );
      return;
    }

    const approvedTicket = pb.requiresDualControl
      ? approvals.find(
          (ap) =>
            ap.playbookId === pb.id &&
            ap.targetAssetId === dryRun.targetAssetId &&
            ap.status === 'APPROVED' &&
            ap.expiresAtMs > Date.now(),
        ) || null
      : null;

    setPendingLiveConfirm({
      playbook: pb,
      dryRun,
      approvedTicket,
    });
  };

  /**
   * STEP 2 (LIVE EXECUTION — GATED ON EXPLICIT CONFIRMATION & PASSING DRY-RUN)
   */
  const handleConfirmLiveExecution = async () => {
    if (!tenantId || !pendingLiveConfirm) return;
    const { playbook: pb, dryRun, approvedTicket } = pendingLiveConfirm;
    setPendingLiveConfirm(null);
    setBusy(true);
    setErrorMsg(null);
    setActionMsg(null);

    try {
      if (pb.requiresDualControl && !approvedTicket) {
        const ticket = await createApprovalRequest({
          tenantId,
          playbook: pb,
          targetAssetId: dryRun.targetAssetId,
          targetAssetIdentifier: dryRun.targetAssetIdentifier,
          dryRunDigestSha256: dryRun.simulation.dryRunDigestSha256,
          blastRadiusSummary: dryRun.simulation.blastRadiusSummary,
          justification: `4-eyes dual-control approval requested for ${pb.titleEn} on ${dryRun.targetAssetIdentifier}`,
          ttlHours: 12,
        });
        await loadSoar(tenantId);
        setActionMsg(
          `[AWAITING 4-EYES APPROVAL] Created Dual-Control Ticket ${ticket.approvalId}. A second authorized officer must approve in Dual-Control Approvals before live execution.`,
        );
        return;
      }

      const liveExec = await executeSoarPlaybookLive({
        tenantId,
        playbook: pb,
        triggerSource: 'SOC_ANALYST_TRIGGER',
        targetAssetId: dryRun.targetAssetId,
        targetAssetIdentifier: dryRun.targetAssetIdentifier,
        targetAssetCriticality: dryRun.targetAssetCriticality,
        targetAssetOtPassive: dryRun.targetAssetOtPassive,
        authorizationGrantId: approvedTicket?.authorizationGrantId || '',
        dryRunDigestSha256: dryRun.simulation.dryRunDigestSha256,
        approvalRequest: approvedTicket,
        existingExecutions: executions,
      });
      await loadSoar(tenantId);
      setActionMsg(
        approvedTicket
          ? `[GOVERNANCE PLAN RECORDED — NO EXTERNAL CONNECTOR VERIFIED] Playbook run ${liveExec.executionId} passed 4-eyes approval ${approvedTicket.id}. ${liveExec.verificationNotice}`
          : `[GOVERNANCE PLAN RECORDED — NO EXTERNAL CONNECTOR VERIFIED] LOW-risk passive playbook plan ${liveExec.executionId} recorded after dry-run verification. ${liveExec.verificationNotice}`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live SOAR execution failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (exec: PlaybookExecutionRecord) => {
    const pb = playbooks.find((p) => p.id === exec.playbookId);
    if (!tenantId || !pb) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await executeSoarRollback({
        tenantId,
        execution: exec,
        playbook: pb,
        rollbackReason: 'Operator initiated verified rollback from SOAR Console',
      });
      await loadSoar(tenantId);
      setActionMsg(`Executed reversible rollback (${res.rollbackDigestSha256.slice(0, 14)}) for ${exec.id}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rollback failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for SOAR Playbooks"
        titleBn="SOAR প্লেবুকসের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'SOAR প্লেবুকস (পৃথক ড্রাই-রান সিমুলেশন ও লাইভ এক্সিকিউট)' : 'SOAR Playbooks (Separated Dry-Run Simulation & Live Execution)'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'সিমুলেশন ও লাইভ এক্সিকিউশন সম্পূর্ণভাবে পৃথক। লাইভ চালানোর আগে ড্রাই-রান পাস এবং স্পষ্ট কনফার্মেশন আবশ্যক।'
              : 'Simulation and live execution are strictly separated. Live execution requires a passing target-bound dry-run, explicit operator confirmation, and 4-eyes approval for elevated actions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCreateBaselinePlaybook()}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{bn ? 'নিরাপদ প্লেবুক যোগ' : 'Add Safe Playbook'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSoar(tenantId)}
            disabled={loading}
            aria-label={bn ? 'SOAR প্লেবুক রিফ্রেশ' : 'Refresh SOAR playbooks'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'দ্বি-ধাপ সিমুলেশন ও লাইভ সুরক্ষা গেট' : 'Two-Stage Dry-Run & Live Execution Safety Gate'}
        description={
          bn
            ? 'ধাপ ১: ড্রাই-রান সিমুলেশন কোনো লাইভ পরিবর্তন করে না। ধাপ ২: সিমুলেশন পাস করার পর স্পষ্ট কনফার্মেশন ডায়ালগের মাধ্যমে লাইভ এক্সিকিউশন বা ৪-চোখের অনুমোদন শুরু হয়।'
            : 'Stage 1 (Dry-Run Simulation) never alters target state. Stage 2 (Live Execution) unlocks only after a passing dry-run for the exact selected asset and explicit operator confirmation.'
        }
        steps={
          bn
            ? ['অনুমোদিত অ্যাসেট নির্বাচন', 'ড্রাই-রান সিমুলেশন (নিরাপদ)', 'স্পষ্ট কনফার্মেশন ও ৪-চোখ', 'লাইভ এক্সিকিউট / রোলব্যাক']
            : ['Select Registered Asset', 'Run Dry-Run Simulation', 'Confirm Target & Blast Radius', 'Live Execute / Rollback']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'SOAR অপারেশন ত্রুটি' : 'SOAR Playbook Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void loadSoar(tenantId)}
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

      {assets.length > 0 ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-wrap items-center gap-3 text-xs">
          <label htmlFor="soar-target-asset" className="text-[var(--text-secondary)] font-semibold">
            {bn ? 'অনুমোদিত টার্গেট অ্যাসেট:' : 'Authorized Target Asset:'}
          </label>
          <select
            id="soar-target-asset"
            value={selectedAssetId}
            onChange={(e) => setSelectedAssetId(e.target.value)}
            className="min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.canonicalIdentifier} ({a.criticality}{a.otPassiveOnly ? ' · OT PASSIVE' : ''})
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[var(--status-warning)] font-medium">
            {bn
              ? 'কোনো অনুমোদিত টার্গেট অ্যাসেট নিবন্ধিত নেই। SOAR সিমুলেশন বা এক্সিকিউশনের আগে অ্যাসেট রেজিস্ট্রিতে অ্যাসেট যোগ করুন।'
              : 'No authorized digital assets registered in this tenant. Register a verified asset before executing SOAR playbooks.'}
          </span>
          <button
            type="button"
            onClick={() => onNavigateTab('asset_registry')}
            className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] font-semibold cursor-pointer"
          >
            {bn ? 'অ্যাসেট রেজিস্ট্রি খুলুন' : 'Open Asset Registry'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {loading ? (
          <div className="lg:col-span-2">
            <LoadingSkeleton rows={3} />
          </div>
        ) : playbooks.length === 0 ? (
          <div className="lg:col-span-2">
            <EmptyState
              title={bn ? 'এই টেন্যান্টে কোনো SOAR প্লেবুক নেই' : 'No SOAR Playbooks Persisted'}
              description={
                bn
                  ? '"নিরাপদ প্লেবুক যোগ" বাটনে ক্লিক করে প্রথম গভর্নড প্লেবুক তৈরি করুন অথবা ফেজ ৭ কনসোল খুলুন।'
                  : 'Click "Add Safe Playbook" above to create a baseline governed playbook or open the full Phase 7 SOAR panel.'
              }
            />
          </div>
        ) : (
          playbooks.map((pb) => {
            const dryRun = dryRunsByPlaybook[pb.id];
            const dryRunMatchesAsset = Boolean(
              dryRun && selectedAsset && dryRun.targetAssetId === selectedAsset.id,
            );
            const liveReady = Boolean(
              pb.status === 'ACTIVE' && dryRunMatchesAsset && dryRun?.simulation.canProceedToLive,
            );

            return (
              <div
                key={pb.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={pb.riskTier}
                      tone={pb.riskTier === 'LOW_PASSIVE' ? 'nominal' : 'warning'}
                    />
                    <StatusBadge label={pb.status} tone={pb.status === 'ACTIVE' ? 'info' : 'neutral'} />
                    {pb.requiresDualControl && <StatusBadge label="4-EYES REQUIRED" tone="warning" />}
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {pb.steps.length} steps
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{bn && pb.titleBn ? pb.titleBn : pb.titleEn}</h3>
                <p className="text-xs text-[var(--text-secondary)]">{pb.description}</p>

                {/* Simulation Blast-Radius Report Card */}
                {dryRun && (
                  <div
                    className={`rounded-md border p-3 text-xs space-y-1.5 ${
                      dryRun.simulation.canProceedToLive
                        ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)]'
                        : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[11px] text-[var(--status-info)]">
                        <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>SIMULATION ONLY — NO LIVE STATE CHANGED</span>
                      </span>
                      <StatusBadge
                        label={`Blast: ${dryRun.simulation.blastRadiusLevel}`}
                        tone={dryRun.simulation.canProceedToLive ? 'info' : 'critical'}
                      />
                    </div>
                    <div className="text-[11px] text-[var(--text-primary)]">
                      Target: <span className="font-mono font-semibold">{dryRun.targetAssetIdentifier}</span> · Digest:{' '}
                      <span className="font-mono">{dryRun.simulation.dryRunDigestSha256.slice(0, 16)}…</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {dryRun.simulation.blastRadiusSummary}
                    </div>
                    {!dryRun.simulation.canProceedToLive && (
                      <div className="text-[11px] text-[var(--status-danger)] font-semibold">
                        Blocked: {dryRun.simulation.blockingReasons.join(' | ')}
                      </div>
                    )}
                    {!dryRunMatchesAsset && (
                      <div className="text-[11px] text-[var(--status-warning)] font-medium">
                        Target asset changed — re-run Dry-Run Simulation for the newly selected asset.
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {pb.status !== 'ACTIVE' && pb.status !== 'DEPRECATED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleActivatePlaybook(pb)}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{bn ? 'প্লেবুক সক্রিয় করুন (ACTIVE)' : 'Activate Playbook'}</span>
                    </button>
                  )}

                  {/* Step 1: Strictly Simulation Only */}
                  <button
                    type="button"
                    disabled={busy || !selectedAsset}
                    onClick={() => void handleRunDryRunOnly(pb)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] hover:border-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-[var(--status-info)]" aria-hidden="true" />
                    <span>{bn ? 'ড্রাই-রান সিমুলেশন' : 'Run Dry-Run Simulation'}</span>
                  </button>

                  {/* Step 2: Strictly Gated Live Execution */}
                  <button
                    type="button"
                    disabled={busy || !liveReady}
                    title={
                      !liveReady
                        ? 'Run a passing Dry-Run Simulation for the selected asset on an ACTIVE playbook first.'
                        : 'Requires explicit target and blast-radius confirmation'
                    }
                    onClick={() => handleRequestLiveExecution(pb)}
                    className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--status-success)] hover:opacity-90 px-3.5 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] cursor-pointer disabled:opacity-40 transition-opacity"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {pb.requiresDualControl
                        ? bn ? 'লাইভ এক্সিকিউট / ৪-চোখ' : 'Execute Live (4-Eyes Gate)'
                        : bn ? 'লাইভ প্লেবুক এক্সিকিউট' : 'Execute Live Playbook'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Execution & Reversible Rollback Ledger */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {bn ? `এক্সিকিউট ও ড্রাই-রান লেজার (${executions.length})` : `Executed & Dry-Run Ledger (${executions.length})`}
        </h3>
        {executions.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো প্লেবুক এক্সিকিউশন রেকর্ড হয়নি' : 'No Playbook Executions Recorded'}
            description={
              bn
                ? 'ড্রাই-রান ও রিভার্সিবল রোলব্যাক অডিট দেখতে উপরের যেকোনো প্লেবুক সিমুলেট করুন।'
                : 'Run a dry-run simulation above to view SHA-256 verified simulation traces and governed live executions here.'
            }
          />
        ) : (
          <div className="space-y-2.5">
            {executions.slice(0, 12).map((ex) => {
              const isSimulation = ex.executionMode === 'DRY_RUN';
              const isFailedOrBlocked = ex.status === 'BLOCKED_POLICY';
              return (
                <div
                  key={ex.id}
                  className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[var(--accent-primary)]">
                        {ex.playbookTitle}
                      </span>
                      <StatusBadge
                        label={
                          isSimulation
                            ? 'SIMULATION (DRY_RUN)'
                            : 'GOVERNANCE PLAN (NO CONNECTOR)'
                        }
                        tone={isSimulation ? 'info' : 'warning'}
                      />
                      <StatusBadge
                        label={
                          ex.status === 'EXECUTED' && !isSimulation
                            ? 'PLAN_RECORDED'
                            : ex.status
                        }
                        tone={
                          isFailedOrBlocked
                            ? 'critical'
                            : ex.status === 'EXECUTED' || ex.status === 'ROLLED_BACK'
                              ? 'nominal'
                              : 'neutral'
                        }
                      />
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Target: {ex.targetAssetIdentifier} · SHA256: {ex.executionPlanDigestSha256.slice(0, 14)}
                      {!isSimulation ? ' · External firewall/EDR/IAM connector: NOT ATTACHED' : ''}
                    </div>
                  </div>
                  {ex.status === 'EXECUTED' && !isSimulation ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRollback(ex)}
                      className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-md bg-[var(--status-warning)] hover:opacity-90 px-3 py-1.5 text-[11px] font-semibold text-[var(--status-warning-fg)] cursor-pointer disabled:opacity-50 transition-opacity"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>{bn ? 'রোলব্যাক' : 'Rollback'}</span>
                    </button>
                  ) : isFailedOrBlocked ? (
                    <span className="inline-flex items-center gap-1 text-[var(--status-danger)] font-mono text-[11px] font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{ex.status}</span>
                    </span>
                  ) : isSimulation ? (
                    <span className="inline-flex items-center gap-1 text-[var(--status-info)] font-mono text-[11px] font-semibold">
                      <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>SIMULATED</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-mono text-[11px] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{ex.status}</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Explicit Dangerous-Action Confirmation Dialog (UI-SEC-02) */}
      <ConfirmationDialog
        open={Boolean(pendingLiveConfirm)}
        destructive={Boolean(
          pendingLiveConfirm &&
            (pendingLiveConfirm.playbook.requiresDualControl ||
              pendingLiveConfirm.playbook.riskTier !== 'LOW_PASSIVE'),
        )}
        title={
          pendingLiveConfirm?.playbook.requiresDualControl && !pendingLiveConfirm.approvedTicket
            ? bn
              ? '৪-চোখের ডুয়াল-কন্ট্রোল অনুমোদন টিকিট জমা দিন'
              : 'Submit 4-Eyes Dual-Control Approval Request'
            : bn
              ? 'লাইভ SOAR প্লেবুক এক্সিকিউশন নিশ্চিত করুন'
              : 'Confirm LIVE SOAR Playbook Execution (Not a Simulation)'
        }
        description={
          pendingLiveConfirm
            ? `Environment: LIVE TENANT (${tenantId}) | Playbook: "${pendingLiveConfirm.playbook.titleEn}" (${pendingLiveConfirm.playbook.riskTier}) | Target Asset: ${pendingLiveConfirm.dryRun.targetAssetIdentifier} (${pendingLiveConfirm.dryRun.targetAssetCriticality}) | Verified Blast Radius: ${pendingLiveConfirm.dryRun.simulation.blastRadiusLevel} (Dry-Run SHA-256: ${pendingLiveConfirm.dryRun.simulation.dryRunDigestSha256.slice(0, 16)}…). ${
                pendingLiveConfirm.playbook.requiresDualControl && !pendingLiveConfirm.approvedTicket
                  ? 'No active 4-eyes approval exists yet: confirming will open a dual-control approval ticket rather than executing immediately.'
                  : 'Confirming records an audited, SHA-256 signed governance execution plan in the ledger. Note: no external firewall, EDR, or IAM actuation connector is attached in this deployment; infrastructure changes must be executed and verified via an approved connector or operator handoff.'
              }`
            : ''
        }
        confirmLabel={
          pendingLiveConfirm?.playbook.requiresDualControl && !pendingLiveConfirm.approvedTicket
            ? bn ? 'অনুমোদন টিকিট তৈরি করুন' : 'Create 4-Eyes Ticket'
            : bn ? 'লাইভ এক্সিকিউট নিশ্চিত করুন' : 'Confirm Live Execution'
        }
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        onCancel={() => setPendingLiveConfirm(null)}
        onConfirm={() => void handleConfirmLiveExecution()}
      />
    </div>
  );
};
