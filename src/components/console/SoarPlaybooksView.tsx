import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { DigitalAssetRecord, ensureCandidateAsset, listDigitalAssets } from '../../lib/registryStore';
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
} from '../../lib/soarStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export const SoarPlaybooksView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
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

  const loadSoar = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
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
      if (aList.length > 0 && !selectedAssetId) {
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

  const handleDryRunAndExecute = async (pb: SoarPlaybookRecord) => {
    if (!tenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const target = assets.find((a) => a.id === selectedAssetId) || assets[0];
      const resolvedTarget = target
        ? { id: target.id, canonicalIdentifier: target.canonicalIdentifier }
        : await ensureCandidateAsset({
            tenantId,
            organizationName: 'National SOC Gateway Node',
            categoryCode: 'gov_agencies',
            assetType: 'org_infrastructure',
            identifier: 'soc-gateway.gov.bd',
            criticality: 'HIGH',
            otPassiveOnly: false,
            sourceName: 'GovShield SOAR Asset Binding',
            actorRole,
            existingAssets: assets,
          });
      const targetId = resolvedTarget.id;
      const targetIdent = resolvedTarget.canonicalIdentifier;
      const crit = target?.criticality || 'HIGH';

      const dry = await runSoarDryRunSimulation({
        tenantId,
        playbook: pb,
        triggerSource: 'SOC_ANALYST_TRIGGER',
        targetAssetId: targetId,
        targetAssetIdentifier: targetIdent,
        targetAssetCriticality: crit,
        targetAssetOtPassive: Boolean(target?.otPassiveOnly),
      });

      if (!dry.simulation.canProceedToLive) {
        setErrorMsg(`Blocked by SOAR safety gate: ${dry.simulation.blockingReasons.join('; ')}`);
        await loadSoar(tenantId);
        return;
      }

      if (pb.requiresDualControl) {
        const approvedTicket = approvals.find(
          (ap) =>
            ap.playbookId === pb.id &&
            ap.status === 'APPROVED' &&
            ap.expiresAtMs > Date.now(),
        );
        if (!approvedTicket) {
          const ticket = await createApprovalRequest({
            tenantId,
            playbook: pb,
            targetAssetId: targetId,
            targetAssetIdentifier: targetIdent,
            dryRunDigestSha256: dry.simulation.dryRunDigestSha256,
            blastRadiusSummary: dry.simulation.blastRadiusSummary,
            justification: `4-eyes dual-control approval requested for ${pb.titleEn}`,
            ttlHours: 12,
          });
          await loadSoar(tenantId);
          setActionMsg(
            `Dry-run passed (${dry.simulation.blastRadiusLevel}). Playbook requires dual control -> created Approval Ticket ${ticket.approvalId}. Approve in Dual-Control Approvals view before live execution.`,
          );
          return;
        }

        const liveExec = await executeSoarPlaybookLive({
          tenantId,
          playbook: pb,
          triggerSource: 'SOC_ANALYST_TRIGGER',
          targetAssetId: targetId,
          targetAssetIdentifier: targetIdent,
          targetAssetCriticality: crit,
          targetAssetOtPassive: Boolean(target?.otPassiveOnly),
          authorizationGrantId: approvedTicket.authorizationGrantId,
          dryRunDigestSha256: dry.simulation.dryRunDigestSha256,
          approvalRequest: approvedTicket,
          existingExecutions: executions,
        });
        await loadSoar(tenantId);
        setActionMsg(`Executed live SOAR playbook (${liveExec.executionId}) under 4-eyes approval ${approvedTicket.id}.`);
      } else {
        const liveExec = await executeSoarPlaybookLive({
          tenantId,
          playbook: pb,
          triggerSource: 'SOC_ANALYST_TRIGGER',
          targetAssetId: targetId,
          targetAssetIdentifier: targetIdent,
          targetAssetCriticality: crit,
          targetAssetOtPassive: Boolean(target?.otPassiveOnly),
          authorizationGrantId: '',
          dryRunDigestSha256: dry.simulation.dryRunDigestSha256,
          approvalRequest: null,
          existingExecutions: executions,
        });
        await loadSoar(tenantId);
        setActionMsg(`Dry-run verified & executed LOW-risk passive playbook (${liveExec.executionId}).`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SOAR execution failed.');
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
      setActionMsg(`Reverted execution ${exec.id} -> rollback proof ${res.rollbackDigestSha256.slice(0, 14)}.`);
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
        titleEn="Select a Tenant for Governed SOAR Playbooks"
        titleBn="গভর্নড SOAR প্লেবুকের জন্য টেন্যান্ট নির্বাচন করুন"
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
              {bn ? 'গভর্নড SOAR প্লেবুক ও রিভার্সিবল রোলব্যাক (লাইভ)' : 'Governed SOAR Playbooks & Reversible Rollback (Live)'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'ফায়ারস্টোর soarPlaybooks, ড্রাই-রান ব্লাস্ট-রেডিয়াস যাচাই, ৪-চোখের অনুমোদন এবং রিভার্সিবল রোলব্যাক।'
              : 'Live Firestore soarPlaybooks, server dry-run blast-radius checks, 4-eyes dual-control gates, and atomic reversible rollbacks.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCreateBaselinePlaybook()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors"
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
        title={bn ? 'অটোমেটেড ড্রাই-রান ও রোলব্যাক সুরক্ষা' : 'Dry-Run Safety Gate & Reversible Execution'}
        description={
          bn
            ? 'প্রতিটি প্লেবুক লাইভ চালানোর আগে ব্লাস্ট-রেডিয়াস ড্রাই-রান সম্পন্ন করে; উচ্চ-ঝুঁকির অ্যাকশন ৪-চোখের অনুমোদন ছাড়া কার্যকর হয় না।'
            : 'Every SOAR execution enforces a pre-flight dry-run blast-radius simulation; elevated actions generate a 4-eyes ticket before live execution.'
        }
        steps={
          bn
            ? ['অ্যাসেট নির্বাচন', 'ড্রাই-রান সিমুলেশন', 'অনুমোদন/কার্যকর', 'রোলব্যাক']
            : ['Select Target Asset', 'Dry-Run Simulation', '4-Eyes Gate / Execute', 'Atomic Rollback']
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

      {assets.length > 0 && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-wrap items-center gap-3 text-xs">
          <label htmlFor="soar-target-asset" className="text-[var(--text-secondary)] font-semibold">
            {bn ? 'প্লেবুক রানের জন্য টার্গেট অ্যাসেট:' : 'Target Asset for Playbook Runs:'}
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
                  ? 'উপরের "নিরাপদ প্লেবুক যোগ" বাটনে ক্লিক করুন অথবা ফেজ ৭ SOAR ও অ্যাপ্রুভাল মডিউল খুলুন।'
                  : 'Click "Add Safe Playbook" above or open Phase 7 SOAR & Approvals to register governed automation workflows.'
              }
              actionLabel={bn ? 'নিরাপদ প্লেবুক যোগ করুন' : 'Add Safe Playbook'}
              onAction={() => void handleCreateBaselinePlaybook()}
            />
          </div>
        ) : (
          playbooks.map((pb) => (
            <div key={pb.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-[var(--accent-primary)] font-bold">
                  {pb.riskTier} · {pb.stepCount} step(s)
                </span>
                <StatusBadge
                  label={`${pb.requiresDualControl ? '4-EYES REQUIRED' : 'LOW-RISK PASSIVE'} · ${pb.status}`}
                  tone={pb.requiresDualControl ? 'warning' : 'nominal'}
                />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{bn && pb.titleBn ? pb.titleBn : pb.titleEn}</h3>
              <p className="text-xs text-[var(--text-secondary)]">{pb.description}</p>
              <button
                type="button"
                disabled={busy || pb.status !== 'ACTIVE'}
                onClick={() => void handleDryRunAndExecute(pb)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bn ? 'ড্রাই-রান ও গভর্নড এক্সিকিউট' : 'Run Dry-Run & Governed Execute'}</span>
              </button>
            </div>
          ))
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
                ? 'ড্রাই-রান ও রিভার্সিবল রোলব্যাক অডিট দেখতে উপরের যেকোনো প্লেবুক চালান।'
                : 'Execute a playbook above to view SHA-256 verified dry-runs and rollback proofs here.'
            }
          />
        ) : (
          <div className="space-y-2.5">
            {executions.slice(0, 12).map((ex) => (
              <div
                key={ex.id}
                className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-mono font-bold text-[var(--accent-primary)]">
                    {ex.playbookTitle} · [{ex.status}]
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Target: {ex.targetAssetIdentifier} · Mode: {ex.executionMode} · SHA256: {ex.executionPlanDigestSha256.slice(0, 14)}
                  </div>
                </div>
                {ex.status === 'EXECUTED' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRollback(ex)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-amber-600 hover:bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{bn ? 'রোলব্যাক' : 'Rollback'}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-mono text-[11px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ex.status}</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

