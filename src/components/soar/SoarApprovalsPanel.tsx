import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  createSovereignTenant,
  fetchVerifiedSession,
  listAccessibleTenants,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  AuthorizationGrantRecord,
  DigitalAssetRecord,
  listAuthorizationGrants,
  listDigitalAssets,
} from '../../lib/registryStore';
import { listSecurityIncidents, SecurityIncidentRecord } from '../../lib/siemStore';
import {
  ApprovalRequestRecord,
  createApprovalRequest,
  createSoarPlaybook,
  decideApprovalRequest,
  DryRunSimulationApiResponse,
  executeSoarPlaybookLive,
  executeSoarRollback,
  listApprovalRequests,
  listPlaybookExecutions,
  listRollbackRecords,
  listSoarPlaybooks,
  PlaybookExecutionRecord,
  RollbackRecordItem,
  runSoarDryRunSimulation,
  SoarPlaybookRecord,
  updateSoarPlaybookStatus,
} from '../../lib/soarStore';
import {
  PlaybookStatus,
  SAMPLE_PLAYBOOK_TEMPLATES,
  SOAR_ACTION_TYPES,
  SOAR_RISK_TIERS,
  SoarActionType,
  SoarPlaybookStep,
  SoarRiskTier,
  TRIGGER_SOURCES,
  TriggerSource,
} from '../../shared/soarSchema';

export type SoarSubTab = 'playbooks' | 'dryrun_execute' | 'approvals' | 'executions_rollback';

interface SoarApprovalsPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: SoarSubTab;
}

const RISK_TIER_BADGE: Record<SoarRiskTier, string> = {
  LOW_PASSIVE: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
  HIGH_CONTAINMENT: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
  CRITICAL_INFRA: 'border-rose-500/50 bg-rose-500/20 text-rose-200',
};

const PLAYBOOK_STATUS_BADGE: Record<PlaybookStatus, string> = {
  DRAFT: 'border-slate-600 bg-slate-800 text-slate-300',
  ACTIVE: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
  SUSPENDED: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
  DEPRECATED: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
};

function formatDateTimeShort(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export const SoarApprovalsPanel: React.FC<SoarApprovalsPanelProps> = ({
  locale,
  initialSubTab = 'playbooks',
}) => {
  const bn = locale === 'bn';
  const [subTab, setSubTab] = useState<SoarSubTab>(initialSubTab);

  // Session & Tenant Scope
  const [session, setSession] = useState<VerifiedSessionResponse | null>(null);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<string>('');

  // Persisted Records
  const [playbooks, setPlaybooks] = useState<SoarPlaybookRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [executions, setExecutions] = useState<PlaybookExecutionRecord[]>([]);
  const [rollbacks, setRollbacks] = useState<RollbackRecordItem[]>([]);
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [grants, setGrants] = useState<AuthorizationGrantRecord[]>([]);
  const [incidents, setIncidents] = useState<SecurityIncidentRecord[]>([]);

  // Subtab 1: Playbook Builder
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>(
    SAMPLE_PLAYBOOK_TEMPLATES[0].key,
  );
  const [pbTitleEn, setPbTitleEn] = useState<string>(SAMPLE_PLAYBOOK_TEMPLATES[0].titleEn);
  const [pbTitleBn, setPbTitleBn] = useState<string>(SAMPLE_PLAYBOOK_TEMPLATES[0].titleBn);
  const [pbDescription, setPbDescription] = useState<string>(
    SAMPLE_PLAYBOOK_TEMPLATES[0].description,
  );
  const [pbRiskTier, setPbRiskTier] = useState<SoarRiskTier>(
    SAMPLE_PLAYBOOK_TEMPLATES[0].declaredRiskTier,
  );
  const [pbOtSafeOnly, setPbOtSafeOnly] = useState<boolean>(
    SAMPLE_PLAYBOOK_TEMPLATES[0].otSafeOnly,
  );
  const [pbMitreInput, setPbMitreInput] = useState<string>(
    SAMPLE_PLAYBOOK_TEMPLATES[0].mitreTechniques.join(', '),
  );
  const [pbSteps, setPbSteps] = useState<SoarPlaybookStep[]>(SAMPLE_PLAYBOOK_TEMPLATES[0].steps);
  const [pbActivateImmediately, setPbActivateImmediately] = useState<boolean>(true);

  // Subtab 2: Dry-Run & Live Execution Gate
  const [simPlaybookId, setSimPlaybookId] = useState<string>('');
  const [simAssetId, setSimAssetId] = useState<string>('');
  const [simIncidentId, setSimIncidentId] = useState<string>('');
  const [simTriggerSource, setSimTriggerSource] = useState<TriggerSource>('SOC_ANALYST_TRIGGER');
  const [simResult, setSimResult] = useState<DryRunSimulationApiResponse | null>(null);
  const [approvalJustification, setApprovalJustification] = useState<string>(
    'Confirmed C2 telemetry match in Phase 3 SIEM; containment needed within authorized scope.',
  );
  const [approvalTtlHours, setApprovalTtlHours] = useState<number>(4);
  const [execGrantId, setExecGrantId] = useState<string>('');
  const [execApprovalId, setExecApprovalId] = useState<string>('');

  // Subtab 3: Dual-Control Approval Decisions
  const [decisionNotesById, setDecisionNotesById] = useState<Record<string, string>>({});

  // Subtab 4: Reversible Rollback
  const [rollbackReasonByExecId, setRollbackReasonByExecId] = useState<Record<string, string>>({});

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadWorkspaceData = useCallback(async (tenantId: string) => {
    if (!tenantId) return;
    setLoading(true);
    setErrorBanner('');
    try {
      const [pbs, aprs, execs, rbs, assetRows, grantRows, incidentRows] = await Promise.all([
        listSoarPlaybooks(tenantId),
        listApprovalRequests(tenantId),
        listPlaybookExecutions(tenantId),
        listRollbackRecords(tenantId),
        listDigitalAssets(tenantId),
        listAuthorizationGrants(tenantId),
        listSecurityIncidents(tenantId),
      ]);
      if (!mountedRef.current) return;
      setPlaybooks(pbs);
      setApprovals(aprs);
      setExecutions(execs);
      setRollbacks(rbs);
      setAssets(assetRows);
      setGrants(grantRows);
      setIncidents(incidentRows);

      const firstActivePb = pbs.find((p) => p.status === 'ACTIVE') ?? pbs[0];
      if (firstActivePb) {
        setSimPlaybookId((prev) => (prev && pbs.some((x) => x.id === prev) ? prev : firstActivePb.id));
      }
      if (assetRows.length > 0) {
        setSimAssetId((prev) => (prev && assetRows.some((a) => a.id === prev) ? prev : assetRows[0].id));
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  const bootstrapFoundation = useCallback(async () => {
    setLoading(true);
    setErrorBanner('');
    try {
      const sess = await fetchVerifiedSession();
      const accessible = await listAccessibleTenants(sess.identity.isPlatformAdmin);
      if (!mountedRef.current) return;
      setSession(sess);
      setTenants(accessible);
      if (accessible.length > 0) {
        const nextId = accessible[0].tenantId;
        setSelectedTenantId(nextId);
        await loadWorkspaceData(nextId);
      } else {
        setLoading(false);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorBanner(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  }, [loadWorkspaceData]);

  useEffect(() => {
    void bootstrapFoundation();
  }, [bootstrapFoundation]);

  const handleTenantChange = async (tenantId: string) => {
    setSelectedTenantId(tenantId);
    setSimResult(null);
    setExecApprovalId('');
    setExecGrantId('');
    await loadWorkspaceData(tenantId);
  };

  const handleProvisionDefaultTenant = async () => {
    setBusyAction('provision_tenant');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const created = await createSovereignTenant({
        tenantId: 'bd-national-soc',
        slug: 'bd-national-soc',
        nameEn: 'Bangladesh National SOC Pilot',
        nameBn: 'বাংলাদেশ জাতীয় এসওসি পাইলট',
        classificationBoundary: 'CONFIDENTIAL',
        actorDisplayLabel: session?.identity.email || 'Platform Administrator',
      });
      setStatusBanner(
        bn
          ? `নতুন টেন্যান্ট তৈরি হয়েছে: ${created.tenantId}`
          : `Provisioned sovereign tenant: ${created.tenantId}`,
      );
      await bootstrapFoundation();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleLoadTemplate = (templateKey: string) => {
    setSelectedTemplateKey(templateKey);
    const tpl = SAMPLE_PLAYBOOK_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl) return;
    setPbTitleEn(tpl.titleEn);
    setPbTitleBn(tpl.titleBn);
    setPbDescription(tpl.description);
    setPbRiskTier(tpl.declaredRiskTier);
    setPbOtSafeOnly(tpl.otSafeOnly);
    setPbMitreInput(tpl.mitreTechniques.join(', '));
    setPbSteps(tpl.steps.map((s) => ({ ...s })));
  };

  const handleAddStep = () => {
    if (pbSteps.length >= 8) return;
    setPbSteps((prev) => [
      ...prev,
      {
        stepOrder: prev.length + 1,
        actionType: 'PASSIVE_NOTIFY_CERT',
        title: 'Notify sector SOC coordinator',
        targetScope: 'Sector SOC Desk',
        rollbackAction: 'Send status retraction note',
        timeoutSec: 30,
      },
    ]);
  };

  const handleUpdateStep = (
    idx: number,
    patch: Partial<SoarPlaybookStep>,
  ) => {
    setPbSteps((prev) =>
      prev.map((step, i) => (i === idx ? { ...step, ...patch } : step)),
    );
  };

  const handleRemoveStep = (idx: number) => {
    if (pbSteps.length <= 1) return;
    setPbSteps((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((step, i) => ({ ...step, stepOrder: i + 1 })),
    );
  };

  const handleCreatePlaybook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantId) return;
    setBusyAction('create_playbook');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const mitreTechniques = pbMitreInput
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
        .slice(0, 8);
      const res = await createSoarPlaybook({
        tenantId: selectedTenantId,
        titleEn: pbTitleEn,
        titleBn: pbTitleBn,
        description: pbDescription,
        declaredRiskTier: pbRiskTier,
        otSafeOnly: pbOtSafeOnly,
        mitreTechniques,
        steps: pbSteps,
        activateImmediately: pbActivateImmediately,
      });
      setStatusBanner(
        bn
          ? `SOAR প্লেবুক সংরক্ষিত হয়েছে (${res.playbookId}, SHA-256: ${res.definitionDigestSha256.slice(0, 12)}...)`
          : `Validated & saved SOAR playbook ${res.playbookId} (SHA-256 ${res.definitionDigestSha256.slice(0, 12)}...)`,
      );
      await loadWorkspaceData(selectedTenantId);
      setSimPlaybookId(res.playbookId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleChangePlaybookStatus = async (playbookId: string, newStatus: PlaybookStatus) => {
    if (!selectedTenantId) return;
    setBusyAction(`pb_${playbookId}`);
    setErrorBanner('');
    setStatusBanner('');
    try {
      await updateSoarPlaybookStatus({
        tenantId: selectedTenantId,
        playbookId,
        newStatus,
      });
      setStatusBanner(
        bn
          ? `প্লেবুক স্ট্যাটাস ${newStatus}-এ আপডেট হয়েছে।`
          : `Playbook ${playbookId} status updated to ${newStatus}.`,
      );
      await loadWorkspaceData(selectedTenantId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const selectedPlaybook = useMemo(
    () => playbooks.find((p) => p.id === simPlaybookId) ?? null,
    [playbooks, simPlaybookId],
  );
  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === simAssetId) ?? null,
    [assets, simAssetId],
  );

  const eligibleGrantsForAsset = useMemo(
    () =>
      grants.filter(
        (g) =>
          g.status === 'APPROVED' &&
          g.validUntilMs > Date.now() &&
          (!selectedAsset || g.assetId === selectedAsset.id),
      ),
    [grants, selectedAsset],
  );

  const eligibleApprovalsForRun = useMemo(
    () =>
      approvals.filter(
        (a) =>
          a.status === 'APPROVED' &&
          a.expiresAtMs > Date.now() &&
          (!selectedPlaybook || a.playbookId === selectedPlaybook.id) &&
          (!selectedAsset || a.targetAssetId === selectedAsset.id),
      ),
    [approvals, selectedPlaybook, selectedAsset],
  );

  const handleRunDryRun = async () => {
    if (!selectedTenantId || !selectedPlaybook || !selectedAsset) return;
    setBusyAction('run_dry_run');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const { simulation, executionId } = await runSoarDryRunSimulation({
        tenantId: selectedTenantId,
        playbook: selectedPlaybook,
        triggerSource: simTriggerSource,
        targetAssetId: selectedAsset.id,
        targetAssetIdentifier: selectedAsset.canonicalIdentifier,
        targetAssetCriticality: selectedAsset.criticality,
        targetAssetOtPassive: selectedAsset.otPassiveOnly,
        incidentId: simIncidentId,
      });
      setSimResult(simulation);
      if (simulation.canProceedToLive) {
        setStatusBanner(
          bn
            ? `ড্রাই-রান সম্পন্ন (${simulation.blastRadiusLevel}) — এক্সিকিউশন ট্রেস: ${executionId}`
            : `Dry-run passed (${simulation.blastRadiusLevel}) — recorded dry-run trace ${executionId}.`,
        );
      } else {
        setErrorBanner(simulation.blockingReasons.join(' | '));
      }
      await loadWorkspaceData(selectedTenantId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleSubmitApprovalTicket = async () => {
    if (!selectedTenantId || !selectedPlaybook || !selectedAsset || !simResult) return;
    setBusyAction('submit_approval');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const { approvalId } = await createApprovalRequest({
        tenantId: selectedTenantId,
        playbook: selectedPlaybook,
        targetAssetId: selectedAsset.id,
        targetAssetIdentifier: selectedAsset.canonicalIdentifier,
        incidentId: simIncidentId,
        authorizationGrantId: execGrantId,
        dryRunDigestSha256: simResult.dryRunDigestSha256,
        blastRadiusSummary: simResult.blastRadiusSummary,
        justification: approvalJustification,
        ttlHours: approvalTtlHours,
      });
      setStatusBanner(
        bn
          ? `৪-আইজ অনুমোদন টিকিট জমা হয়েছে (${approvalId})। অন্য একজন Tenant Admin অনুমোদন দেবেন।`
          : `Submitted 4-eyes dual-control approval ticket ${approvalId}. Waiting for independent Tenant Admin sign-off.`,
      );
      await loadWorkspaceData(selectedTenantId);
      setExecApprovalId(approvalId);
      setSubTab('approvals');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleDecideApproval = async (
    approvalId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) => {
    if (!selectedTenantId) return;
    const notes = (decisionNotesById[approvalId] || '').trim();
    if (notes.length < 6) {
      setErrorBanner(
        bn
          ? 'সিদ্ধান্তের জন্য ন্যূনতম ৬ অক্ষরের কারণ উল্লেখ করুন।'
          : 'Please enter at least 6 characters of review rationale before approving or rejecting.',
      );
      return;
    }
    setBusyAction(`apr_${approvalId}`);
    setErrorBanner('');
    setStatusBanner('');
    try {
      await decideApprovalRequest({
        tenantId: selectedTenantId,
        approvalId,
        decision,
        decisionNotes: notes,
      });
      setStatusBanner(
        bn
          ? `অনুমোদন টিকিট ${approvalId} (${decision}) রেকর্ড হয়েছে।`
          : `Dual-control approval ticket ${approvalId} marked ${decision}.`,
      );
      await loadWorkspaceData(selectedTenantId);
      if (decision === 'APPROVED') {
        setExecApprovalId(approvalId);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleExecuteLive = async () => {
    if (!selectedTenantId || !selectedPlaybook || !selectedAsset || !simResult) return;
    setBusyAction('live_execute');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const approvalObj = approvals.find((a) => a.id === execApprovalId) ?? null;
      const res = await executeSoarPlaybookLive({
        tenantId: selectedTenantId,
        playbook: selectedPlaybook,
        triggerSource: simTriggerSource,
        targetAssetId: selectedAsset.id,
        targetAssetIdentifier: selectedAsset.canonicalIdentifier,
        targetAssetCriticality: selectedAsset.criticality,
        targetAssetOtPassive: selectedAsset.otPassiveOnly,
        incidentId: simIncidentId,
        authorizationGrantId: execGrantId,
        dryRunDigestSha256: simResult.dryRunDigestSha256,
        approvalRequest: approvalObj,
        existingExecutions: executions,
      });
      setStatusBanner(
        bn
          ? `নিয়ন্ত্রিত SOAR এক্সিকিউশন সম্পন্ন হয়েছে (${res.executionId})। আইডেমপোটেন্সি কী: ${res.idempotencyKeySha256.slice(0, 12)}...`
          : `Controlled SOAR execution completed (${res.executionId}). Idempotency key ${res.idempotencyKeySha256.slice(0, 12)}...`,
      );
      await loadWorkspaceData(selectedTenantId);
      setSubTab('executions_rollback');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleRollbackExecution = async (execItem: PlaybookExecutionRecord) => {
    if (!selectedTenantId) return;
    const playbook = playbooks.find((p) => p.id === execItem.playbookId);
    if (!playbook) {
      setErrorBanner(
        bn
          ? 'রোলব্যাকের জন্য সংশ্লিষ্ট প্লেবুক ডেফিনিশন পাওয়া যায়নি।'
          : 'Parent playbook definition not found for rollback plan calculation.',
      );
      return;
    }
    const reason = (
      rollbackReasonByExecId[execItem.id] ||
      'Operator-initiated recovery after verification & containment clearance.'
    ).trim();
    if (reason.length < 8) {
      setErrorBanner(
        bn
          ? 'রোলব্যাকের জন্য ন্যূনতম ৮ অক্ষরের কারণ লিখুন।'
          : 'Enter at least 8 characters explaining the rollback reason.',
      );
      return;
    }
    setBusyAction(`rb_${execItem.id}`);
    setErrorBanner('');
    setStatusBanner('');
    try {
      const res = await executeSoarRollback({
        tenantId: selectedTenantId,
        execution: execItem,
        playbook,
        rollbackReason: reason,
      });
      setStatusBanner(
        bn
          ? `রিভার্সিবল রোলব্যাক সম্পন্ন হয়েছে (${res.rollbackId}, SHA-256: ${res.rollbackDigestSha256.slice(0, 12)}...)`
          : `Reversible rollback completed (${res.rollbackId}, SHA-256 ${res.rollbackDigestSha256.slice(0, 12)}...)`,
      );
      await loadWorkspaceData(selectedTenantId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const pendingApprovalsCount = approvals.filter((a) => a.status === 'PENDING').length;
  const activePlaybooksCount = playbooks.filter((p) => p.status === 'ACTIVE').length;
  const executedCount = executions.filter((e) => e.status === 'EXECUTED').length;

  return (
    <div className="space-y-5">
      {/* Header & Provenance Banner */}
      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
            <span className="text-emerald-400 font-semibold">PHASE 7 LIVE · REAL</span>
            <span>·</span>
            <span>SOAR PLAYBOOKS &amp; 4-EYES DUAL-CONTROL APPROVALS</span>
            <span>·</span>
            <span className="text-cyan-300">OT PASSIVE INTERLOCK · ZERO AUTONOMOUS AI</span>
          </div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <Zap className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>
              {bn
                ? 'SOAR অটোমেশন প্লেবুক, ড্রাই-রান ও ৪-আইজ ডুয়াল-কন্ট্রোল অনুমোদন'
                : 'SOAR Playbooks, Dry-Run Gate & Dual-Control Approvals'}
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            {bn
              ? 'উচ্চ-প্রভাবশালী রেসপন্স অ্যাকশনের আগে বাধ্যতামূলক ড্রাই-রান, ফেজ ২ অথরাইজেশন গ্রান্ট, ৪-আইজ অ্যাডমিন অনুমোদন এবং রিভার্সিবল রোলব্যাক যাচাই করুন।'
              : 'Enforces mandatory dry-run blast-radius checks, Phase 2 Authorization Grants, 4-eyes Tenant Admin sign-off, OT passive-only safety, and reversible rollback.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {tenants.length > 0 ? (
            <select
              aria-label="Select Tenant"
              value={selectedTenantId}
              onChange={(e) => void handleTenantChange(e.target.value)}
              className="rounded-md border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {tenants.map((t) => (
                <option key={t.tenantId} value={t.tenantId}>
                  {t.slug} ({t.tenantId.slice(0, 12)})
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              disabled={busyAction === 'provision_tenant'}
              onClick={() => void handleProvisionDefaultTenant()}
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {bn ? 'ডিফল্ট টেন্যান্ট তৈরি করুন' : 'Provision Default Tenant'}
            </button>
          )}

          <button
            type="button"
            disabled={loading || !selectedTenantId}
            onClick={() => void loadWorkspaceData(selectedTenantId)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {bn ? 'রিফ্রেশ' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* KPI Strip (Calm 1px Bordered Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-4 py-3">
          <div className="text-[11px] font-mono text-slate-400">
            {bn ? 'সক্রিয় প্লেবুক' : 'ACTIVE PLAYBOOKS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-slate-100 tabular-nums">
            {activePlaybooksCount} <span className="text-xs font-normal text-slate-500">/ {playbooks.length}</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-4 py-3">
          <div className="text-[11px] font-mono text-slate-400">
            {bn ? 'অপেক্ষমান ৪-আইজ অনুমোদন' : 'PENDING 4-EYES TICKETS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-amber-300 tabular-nums">
            {pendingApprovalsCount}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-4 py-3">
          <div className="text-[11px] font-mono text-slate-400">
            {bn ? 'নিয়ন্ত্রিত লাইভ রান' : 'CONTROLLED EXECUTIONS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-cyan-300 tabular-nums">
            {executedCount} <span className="text-xs font-normal text-slate-500">({executions.length} total)</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0F172A] px-4 py-3">
          <div className="text-[11px] font-mono text-slate-400">
            {bn ? 'রিভার্সিবল রোলব্যাক' : 'VERIFIED ROLLBACKS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-emerald-300 tabular-nums">
            {rollbacks.length}
          </div>
        </div>
      </div>

      {/* Inline Feedback Banners */}
      {errorBanner && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5"
        >
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 break-words">{errorBanner}</div>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {statusBanner && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/40 bg-emerald-950/25 px-4 py-3 text-xs text-emerald-200 flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1 break-words">{statusBanner}</div>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          {
            id: 'playbooks' as const,
            labelBn: `প্লেবুক ও বিল্ডার (${playbooks.length})`,
            labelEn: `Playbooks & Builder (${playbooks.length})`,
            icon: ClipboardCheck,
          },
          {
            id: 'dryrun_execute' as const,
            labelBn: 'ড্রাই-রান ও লাইভ গেট',
            labelEn: 'Dry-Run & Execution Gate',
            icon: Play,
          },
          {
            id: 'approvals' as const,
            labelBn: `৪-আইজ অনুমোদন (${pendingApprovalsCount})`,
            labelEn: `4-Eyes Approvals (${pendingApprovalsCount})`,
            icon: UserCheck,
          },
          {
            id: 'executions_rollback' as const,
            labelBn: `এক্সিকিউশন ও রোলব্যাক (${rollbacks.length})`,
            labelEn: `Executions & Rollback (${rollbacks.length})`,
            icon: RotateCcw,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-300'
                  : 'bg-[#0F172A] border border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{bn ? tab.labelBn : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: PLAYBOOK LIBRARY & GOVERNED BUILDER */}
      {subTab === 'playbooks' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Playbook Catalog */}
          <div className="xl:col-span-6 space-y-3">
            <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100">
                  {bn ? 'নিবন্ধিত SOAR প্লেবুক ক্যাটালগ' : 'Registered SOAR Playbook Catalog'}
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  {playbooks.length} {bn ? 'টি' : 'saved'}
                </span>
              </div>

              {playbooks.length === 0 ? (
                <div className="rounded-md border border-dashed border-slate-700 bg-[#0B1120] p-6 text-center text-xs text-slate-400 space-y-2">
                  <p>
                    {bn
                      ? 'এই টেন্যান্টে এখনো কোনো SOAR প্লেবুক সংরক্ষণ করা হয়নি। ডানপাশের টেমপ্লেট থেকে প্রথম প্লেবুক তৈরি করুন।'
                      : 'No SOAR playbooks persisted for this tenant yet. Select a sovereign template on the right to validate and create one.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {playbooks.map((pb) => (
                    <div
                      key={pb.id}
                      className="rounded-md border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-slate-100">
                            {bn && pb.titleBn ? pb.titleBn : pb.titleEn}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-2">
                            <span>{pb.id}</span>
                            <span>·</span>
                            <span>{pb.stepCount} {bn ? 'ধাপ' : 'steps'}</span>
                            <span>·</span>
                            <span>{pb.otSafeOnly ? 'OT-PASSIVE-SAFE' : 'CONTAINMENT-CAPABLE'}</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${RISK_TIER_BADGE[pb.riskTier]}`}
                          >
                            {pb.riskTier}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${PLAYBOOK_STATUS_BADGE[pb.status]}`}
                          >
                            {pb.status}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">{pb.description}</p>

                      <div className="text-[11px] font-mono text-slate-400 space-y-1">
                        <div>
                          SHA-256: <span className="text-slate-300">{pb.definitionDigestSha256.slice(0, 24)}...</span>
                          {pb.requiresDualControl && (
                            <span className="ml-2 text-amber-300">· 4-EYES REQUIRED</span>
                          )}
                        </div>
                        {pb.mitreTechniques.length > 0 && (
                          <div>MITRE: {pb.mitreTechniques.join(', ')}</div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
                        {pb.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSimPlaybookId(pb.id);
                              setSubTab('dryrun_execute');
                            }}
                            className="inline-flex items-center gap-1 rounded bg-cyan-500/15 border border-cyan-500/40 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            {bn ? 'ড্রাই-রান চালান' : 'Run Dry-Run'}
                          </button>
                        )}
                        {pb.status !== 'ACTIVE' && pb.status !== 'DEPRECATED' && (
                          <button
                            type="button"
                            disabled={busyAction === `pb_${pb.id}`}
                            onClick={() => void handleChangePlaybookStatus(pb.id, 'ACTIVE')}
                            className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
                          >
                            {bn ? 'অ্যাক্টিভ করুন' : 'Activate'}
                          </button>
                        )}
                        {pb.status === 'ACTIVE' && (
                          <button
                            type="button"
                            disabled={busyAction === `pb_${pb.id}`}
                            onClick={() => void handleChangePlaybookStatus(pb.id, 'SUSPENDED')}
                            className="rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
                          >
                            {bn ? 'স্থগিত করুন' : 'Suspend'}
                          </button>
                        )}
                        {pb.status !== 'DEPRECATED' && (
                          <button
                            type="button"
                            disabled={busyAction === `pb_${pb.id}`}
                            onClick={() => void handleChangePlaybookStatus(pb.id, 'DEPRECATED')}
                            className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                          >
                            {bn ? 'অবসর দিন' : 'Deprecate'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Governed Playbook Builder */}
          <div className="xl:col-span-6">
            <form
              onSubmit={(e) => void handleCreatePlaybook(e)}
              className="rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100">
                  {bn ? 'নতুন SOAR প্লেবুক তৈরি ও পলিসি যাচাই' : 'Create & Validate SOAR Playbook'}
                </h3>
                <select
                  aria-label="Playbook Template"
                  value={selectedTemplateKey}
                  onChange={(e) => handleLoadTemplate(e.target.value)}
                  className="rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1 text-xs text-cyan-300 font-mono"
                >
                  {SAMPLE_PLAYBOOK_TEMPLATES.map((tpl) => (
                    <option key={tpl.key} value={tpl.key}>
                      Template: {tpl.titleEn.slice(0, 38)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">
                    {bn ? 'শিরোনাম (EN)' : 'Title (EN)'}
                  </span>
                  <input
                    required
                    minLength={4}
                    maxLength={180}
                    value={pbTitleEn}
                    onChange={(e) => setPbTitleEn(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">
                    {bn ? 'শিরোনাম (বাংলা)' : 'Title (Bangla)'}
                  </span>
                  <input
                    maxLength={180}
                    value={pbTitleBn}
                    onChange={(e) => setPbTitleBn(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">
                  {bn ? 'অপারেশনাল বর্ণনা' : 'Operational Description'}
                </span>
                <textarea
                  required
                  minLength={8}
                  maxLength={500}
                  rows={2}
                  value={pbDescription}
                  onChange={(e) => setPbDescription(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">
                    {bn ? 'ঝুঁকির স্তর' : 'Risk Tier'}
                  </span>
                  <select
                    value={pbRiskTier}
                    onChange={(e) => setPbRiskTier(e.target.value as SoarRiskTier)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                  >
                    {SOAR_RISK_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {tier}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">MITRE ATT&amp;CK</span>
                  <input
                    value={pbMitreInput}
                    onChange={(e) => setPbMitreInput(e.target.value)}
                    placeholder="T1071.001, T1078"
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                  />
                </label>
                <div className="flex flex-col justify-end gap-1.5 text-xs pb-1">
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pbOtSafeOnly}
                      onChange={(e) => setPbOtSafeOnly(e.target.checked)}
                    />
                    <span>{bn ? 'OT/SCADA প্যাসিভ সেফ' : 'OT Passive-Safe Only'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pbActivateImmediately}
                      onChange={(e) => setPbActivateImmediately(e.target.checked)}
                    />
                    <span>{bn ? 'অ্যাক্টিভ হিসেবে সংরক্ষণ' : 'Activate Immediately'}</span>
                  </label>
                </div>
              </div>

              {/* Ordered Playbook Steps with Mandatory Rollback Actions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    {bn
                      ? `প্লেবুক ধাপসমূহ (${pbSteps.length}/8) — প্রতিটি ধাপে রোলব্যাক বাধ্যতামূলক`
                      : `Playbook Steps (${pbSteps.length}/8) — Mandatory Reversible Rollback per Step`}
                  </span>
                  <button
                    type="button"
                    disabled={pbSteps.length >= 8}
                    onClick={handleAddStep}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/50 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" />
                    {bn ? 'ধাপ যোগ' : 'Add Step'}
                  </button>
                </div>

                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {pbSteps.map((step, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-slate-800 bg-[#0B1120] p-2.5 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-cyan-400 font-semibold">
                          STEP #{step.stepOrder}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            value={step.actionType}
                            onChange={(e) =>
                              handleUpdateStep(idx, {
                                actionType: e.target.value as SoarActionType,
                              })
                            }
                            className="rounded border border-slate-700 bg-[#111827] px-2 py-1 text-[11px] font-mono text-slate-100"
                          >
                            {SOAR_ACTION_TYPES.map((act) => (
                              <option key={act} value={act}>
                                {act}
                              </option>
                            ))}
                          </select>
                          {pbSteps.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveStep(idx)}
                              className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                            >
                              {bn ? 'মুছুন' : 'Remove'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          required
                          minLength={3}
                          value={step.title}
                          onChange={(e) => handleUpdateStep(idx, { title: e.target.value })}
                          placeholder="Step title"
                          className="rounded border border-slate-700 bg-[#111827] px-2 py-1 text-xs text-slate-100"
                        />
                        <input
                          required
                          minLength={2}
                          value={step.targetScope}
                          onChange={(e) =>
                            handleUpdateStep(idx, { targetScope: e.target.value })
                          }
                          placeholder="Target scope"
                          className="rounded border border-slate-700 bg-[#111827] px-2 py-1 text-xs text-slate-100"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          required
                          minLength={3}
                          value={step.rollbackAction}
                          onChange={(e) =>
                            handleUpdateStep(idx, { rollbackAction: e.target.value })
                          }
                          placeholder="Mandatory reversible rollback action"
                          className="sm:col-span-3 rounded border border-emerald-900/50 bg-[#111827] px-2 py-1 text-xs text-emerald-200"
                        />
                        <input
                          type="number"
                          min={5}
                          max={600}
                          value={step.timeoutSec}
                          onChange={(e) =>
                            handleUpdateStep(idx, {
                              timeoutSec: Number(e.target.value || 30),
                            })
                          }
                          className="rounded border border-slate-700 bg-[#111827] px-2 py-1 text-xs font-mono text-slate-200"
                          title="Timeout seconds"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={!selectedTenantId || busyAction === 'create_playbook'}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                {busyAction === 'create_playbook'
                  ? bn
                    ? 'সার্ভার যাচাই ও সংরক্ষণ হচ্ছে...'
                    : 'Validating & Persisting...'
                  : bn
                    ? 'সার্ভার পলিসি যাচাই করে প্লেবুক সংরক্ষণ করুন'
                    : 'Validate Policy & Save SOAR Playbook'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUBTAB 2: DRY-RUN BLAST-RADIUS SIMULATION & LIVE EXECUTION GATE */}
      {subTab === 'dryrun_execute' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4">
            <h3 className="text-sm font-semibold text-slate-100">
              {bn
                ? '১. ড্রাই-রান ও প্রি-এক্সিকিউশন গেট কনফিগারেশন'
                : '1. Configure Dry-Run & Execution Context'}
            </h3>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">
                {bn ? 'SOAR প্লেবুক নির্বাচন' : 'Target Playbook (ACTIVE)'}
              </span>
              <select
                value={simPlaybookId}
                onChange={(e) => {
                  setSimPlaybookId(e.target.value);
                  setSimResult(null);
                }}
                className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-2 text-xs text-slate-100"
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
              <span className="text-slate-300 font-medium">
                {bn ? 'টার্গেট ডিজিটাল অ্যাসেট (ফেজ ২)' : 'Target Digital Asset (Phase 2 Registry)'}
              </span>
              <select
                value={simAssetId}
                onChange={(e) => {
                  setSimAssetId(e.target.value);
                  setSimResult(null);
                  setExecGrantId('');
                }}
                className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="">{bn ? '— অ্যাসেট নির্বাচন করুন —' : '— Select Digital Asset —'}</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.canonicalIdentifier} · {a.criticality} {a.otPassiveOnly ? '· OT_PASSIVE_ONLY' : ''}
                  </option>
                ))}
              </select>
              {assets.length === 0 && (
                <p className="text-[11px] text-amber-300">
                  {bn
                    ? 'ফেজ ২ রেজিস্ট্রিতে কোনো অ্যাসেট নেই। আগে ফেজ ২ ট্যাবে একটি অ্যাসেট নিবন্ধন করুন।'
                    : 'No Digital Assets found. Register an asset in Phase 2 Registry before running SOAR.'}
                </p>
              )}
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-medium">
                  {bn ? 'ট্রিগার উৎস' : 'Trigger Source'}
                </span>
                <select
                  value={simTriggerSource}
                  onChange={(e) => setSimTriggerSource(e.target.value as TriggerSource)}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                >
                  {TRIGGER_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
                <span className="block text-[10px] text-slate-400">
                  {bn
                    ? 'AI_AUTONOMOUS সার্ভার দ্বারা কঠোরভাবে নিষিদ্ধ (পলিসি টেস্টের জন্য চেষ্টা করে দেখতে পারেন)।'
                    : 'AI_AUTONOMOUS is fail-closed denied by server policy (selectable to verify guard).'}
                </span>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-medium">
                  {bn ? 'সংশ্লিষ্ট ইনসিডেন্ট (ঐচ্ছিক)' : 'Linked Incident (Optional)'}
                </span>
                <select
                  value={simIncidentId}
                  onChange={(e) => setSimIncidentId(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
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
              disabled={!selectedPlaybook || !selectedAsset || busyAction === 'run_dry_run'}
              onClick={() => void handleRunDryRun()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              {busyAction === 'run_dry_run'
                ? bn
                  ? 'ড্রাই-রান সিমুলেশন চলছে...'
                  : 'Simulating Dry-Run...'
                : bn
                  ? '১. ড্রাই-রান ব্লাস্ট-রেডিয়াস সিমুলেশন চালান'
                  : '1. Run Mandatory Dry-Run Blast-Radius Check'}
            </button>
          </div>

          {/* Right column: Dry-run results + 4-eyes submission + Live Execution Gate */}
          <div className="xl:col-span-7 space-y-4">
            {!simResult ? (
              <div className="rounded-lg border border-dashed border-slate-700 bg-[#0F172A] p-8 text-center text-xs text-slate-400 space-y-2">
                <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto" />
                <p>
                  {bn
                    ? 'লাইভ SOAR এক্সিকিউশন বা ৪-আইজ অনুমোদনের আগে বাধ্যতামূলক ড্রাই-রান সিমুলেশন পরিচালনা করুন।'
                    : 'Run a Dry-Run simulation first to compute blast radius, check OT passive interlocks, and generate a verifiable SHA-256 dry-run digest.'}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-slate-400">
                      DRY-RUN DIGEST: {simResult.dryRunDigestSha256.slice(0, 24)}...
                    </div>
                    <h4 className="text-sm font-semibold text-slate-100 mt-0.5">
                      {bn ? 'ব্লাস্ট-রেডিয়াস বিশ্লেষণ' : 'Dry-Run Blast-Radius Report'}
                    </h4>
                  </div>
                  <span
                    className={`rounded border px-2.5 py-0.5 text-[11px] font-mono font-bold ${
                      simResult.canProceedToLive
                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                        : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {simResult.blastRadiusLevel}
                  </span>
                </div>

                <p className="text-xs text-slate-300 rounded border border-slate-800 bg-[#0B1120] p-3">
                  {simResult.blastRadiusSummary}
                </p>

                <div className="space-y-2">
                  {simResult.stepPreviews.map((sp) => (
                    <div
                      key={sp.stepOrder}
                      className={`rounded border px-3 py-2 text-xs ${
                        sp.blockedReason
                          ? 'border-rose-500/45 bg-rose-950/25'
                          : 'border-slate-800 bg-[#0B1120]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-cyan-300">
                          #{sp.stepOrder} · {sp.actionType}
                        </span>
                        <span className="text-[11px] text-emerald-400 font-mono">
                          REVERSIBLE
                        </span>
                      </div>
                      <div className="text-slate-200 mt-0.5">{sp.projectedEffect}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Rollback: {sp.rollbackAction}
                      </div>
                      {sp.blockedReason && (
                        <div className="text-[11px] text-rose-300 font-semibold mt-1">
                          {sp.blockedReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {simResult.canProceedToLive && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-800">
                    {/* Dual-control approval request submission */}
                    <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3 space-y-2.5">
                      <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4" />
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
                        className="w-full rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">
                            {bn ? 'মেয়াদ (ঘণ্টা)' : 'TTL (Hours)'}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={72}
                            value={approvalTtlHours}
                            onChange={(e) => setApprovalTtlHours(Number(e.target.value || 4))}
                            className="w-full rounded border border-slate-700 bg-[#111827] px-2 py-1 text-xs font-mono text-slate-100"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">
                            {bn ? 'ফেজ ২ গ্রান্ট' : 'Phase 2 Grant'}
                          </span>
                          <select
                            value={execGrantId}
                            onChange={(e) => setExecGrantId(e.target.value)}
                            className="w-full rounded border border-slate-700 bg-[#111827] px-2 py-1 text-xs font-mono text-slate-100"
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
                        className="w-full rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer disabled:opacity-50"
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

                    {/* Fail-closed live execution gate */}
                    <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3 space-y-2.5">
                      <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                        <Zap className="w-4 h-4" />
                        <span>
                          {bn
                            ? '২খ. নিয়ন্ত্রিত লাইভ এক্সিকিউশন গেট'
                            : '2B. Execute Live (Fail-Closed Gate)'}
                        </span>
                      </div>

                      <label className="block space-y-1 text-xs">
                        <span className="text-[11px] text-slate-400">
                          {bn
                            ? 'অনুমোদিত ৪-আইজ টিকিট'
                            : 'Approved 4-Eyes Ticket'}
                        </span>
                        <select
                          value={execApprovalId}
                          onChange={(e) => setExecApprovalId(e.target.value)}
                          className="w-full rounded border border-slate-700 bg-[#111827] px-2 py-1.5 text-xs font-mono text-slate-100"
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
                        <span className="text-[11px] text-slate-400">
                          {bn
                            ? 'ফেজ ২ অথরাইজেশন গ্রান্ট'
                            : 'Phase 2 Authorization Grant'}
                        </span>
                        <select
                          value={execGrantId}
                          onChange={(e) => setExecGrantId(e.target.value)}
                          className="w-full rounded border border-slate-700 bg-[#111827] px-2 py-1.5 text-xs font-mono text-slate-100"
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
                        className="w-full rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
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
      )}

      {/* SUBTAB 3: 4-EYES DUAL-CONTROL APPROVAL QUEUE */}
      {subTab === 'approvals' && (
        <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                {bn
                  ? '৪-আইজ ডুয়াল-কন্ট্রোল অনুমোদন কিউ'
                  : '4-Eyes Dual-Control Approval Queue'}
              </h3>
              <p className="text-xs text-slate-400">
                {bn
                  ? 'আবেদনকারী নিজে নিজের টিকিট অনুমোদন করতে পারবেন না (প্ল্যাটফর্ম অ্যাডমিন ব্যতীত)। সিদ্ধান্ত হওয়ার পর টিকিটটি অপরিবর্তনীয় হয়ে যায়।'
                  : 'Separation of duties enforced: requesters cannot self-approve their own high-impact SOAR tickets. Decisions lock permanently once recorded.'}
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              UID: {session?.identity.uid.slice(0, 12) || '—'}
            </span>
          </div>

          {approvals.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-700 bg-[#0B1120] p-6 text-center text-xs text-slate-400">
              {bn
                ? 'কোনো ৪-আইজ অনুমোদন টিকিট নেই। ড্রাই-রান ট্যাব থেকে একটি টিকিট জমা দিন।'
                : 'No dual-control approval tickets yet. Run a Dry-Run simulation and submit an approval ticket first.'}
            </div>
          ) : (
            <div className="space-y-3">
              {approvals.map((apr) => {
                const isPending = apr.status === 'PENDING';
                const isSelf = session?.identity.uid === apr.requestedByUid;
                const canDecide =
                  isPending && (!isSelf || Boolean(session?.identity.isPlatformAdmin));

                return (
                  <div
                    key={apr.id}
                    className="rounded-md border border-slate-800 bg-[#0B1120] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-100">
                          {apr.playbookTitle}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 flex flex-wrap gap-2">
                          <span>ID: {apr.id}</span>
                          <span>·</span>
                          <span>TARGET: {apr.targetAssetIdentifier}</span>
                          <span>·</span>
                          <span>DRY-RUN: {apr.dryRunDigestSha256.slice(0, 14)}...</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${RISK_TIER_BADGE[apr.riskTier]}`}
                        >
                          {apr.riskTier}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${
                            apr.status === 'APPROVED'
                              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                              : apr.status === 'REJECTED' || apr.status === 'EXPIRED'
                                ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                                : 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {apr.status}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="rounded border border-slate-800/80 bg-[#0F172A] p-2.5 space-y-1">
                        <div className="text-[11px] font-mono text-slate-400">
                          {bn ? 'ব্লাস্ট রেডিয়াস ও ন্যায্যতা' : 'Blast Radius & Justification'}
                        </div>
                        <p className="text-slate-200">{apr.blastRadiusSummary}</p>
                        <p className="text-slate-400">Justification: {apr.justification}</p>
                      </div>
                      <div className="rounded border border-slate-800/80 bg-[#0F172A] p-2.5 space-y-1 font-mono text-[11px]">
                        <div className="text-slate-300">Requested By: {apr.requestedByUid}</div>
                        <div className="text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Expires: {formatDateTimeShort(apr.expiresAtMs)}
                        </div>
                        {apr.approverUid && (
                          <div className="text-emerald-300">
                            Decided By: {apr.approverUid} ({apr.decisionNotes})
                          </div>
                        )}
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800">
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
                          className="flex-1 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-100"
                        />
                        {canDecide ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyAction === `apr_${apr.id}`}
                              onClick={() => void handleDecideApproval(apr.id, 'APPROVED')}
                              className="rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
                            >
                              {bn ? 'অনুমোদন (Approve)' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `apr_${apr.id}`}
                              onClick={() => void handleDecideApproval(apr.id, 'REJECTED')}
                              className="rounded border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                            >
                              {bn ? 'প্রত্যাখ্যান (Reject)' : 'Reject'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono text-amber-300 px-2">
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
      )}

      {/* SUBTAB 4: EXECUTION LEDGER & REVERSIBLE ROLLBACK */}
      {subTab === 'executions_rollback' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-100">
              {bn
                ? 'SOAR এক্সিকিউশন ও ড্রাই-রান লেজার'
                : 'SOAR Execution & Dry-Run Audit Ledger'}
            </h3>
            {executions.length === 0 ? (
              <div className="rounded border border-dashed border-slate-700 bg-[#0B1120] p-6 text-center text-xs text-slate-400">
                {bn
                  ? 'এখনো কোনো SOAR এক্সিকিউশন রেকর্ড নেই।'
                  : 'No SOAR executions recorded yet.'}
              </div>
            ) : (
              <div className="space-y-3">
                {executions.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-md border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-100">
                          {ex.playbookTitle}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {ex.id} · {ex.targetAssetIdentifier} · {ex.executionMode} · {ex.triggerSource}
                        </div>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-mono font-bold ${
                          ex.status === 'EXECUTED'
                            ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                            : ex.status === 'ROLLED_BACK'
                              ? 'border-purple-500/45 bg-purple-500/15 text-purple-300'
                              : 'border-cyan-500/45 bg-cyan-500/15 text-cyan-300'
                        }`}
                      >
                        {ex.status}
                      </span>
                    </div>

                    <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
                      <div>Plan SHA-256: {ex.executionPlanDigestSha256.slice(0, 24)}...</div>
                      <div>Idempotency Key: {ex.idempotencyKeySha256.slice(0, 24)}...</div>
                      {ex.approvalRequestId && <div>Approval ID: {ex.approvalRequestId}</div>}
                      {ex.authorizationGrantId && (
                        <div>AuthZ Grant ID: {ex.authorizationGrantId}</div>
                      )}
                      {ex.rollbackRecordId && (
                        <div className="text-purple-300">
                          Rollback Proof: {ex.rollbackRecordId}
                        </div>
                      )}
                    </div>

                    {ex.status === 'EXECUTED' && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800">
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
                          className="flex-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1 text-xs text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={busyAction === `rb_${ex.id}`}
                          onClick={() => void handleRollbackExecution(ex)}
                          className="inline-flex items-center justify-center gap-1.5 rounded border border-purple-500/50 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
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

          <div className="xl:col-span-5 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-100">
              {bn
                ? 'অপরিবর্তনীয় রোলব্যাক প্রমাণ (WORM)'
                : 'Immutable Rollback Proofs (WORM)'}
            </h3>
            {rollbacks.length === 0 ? (
              <div className="rounded border border-dashed border-slate-700 bg-[#0B1120] p-6 text-center text-xs text-slate-400">
                {bn
                  ? 'এখনো কোনো রোলব্যাক রেকর্ড তৈরি হয়নি।'
                  : 'No reversible rollbacks executed yet.'}
              </div>
            ) : (
              <div className="space-y-3">
                {rollbacks.map((rb) => (
                  <div
                    key={rb.id}
                    className="rounded-md border border-purple-500/30 bg-[#0B1120] p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-purple-300">{rb.id}</span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {formatDateTimeShort(rb.createdAtMs)}
                      </span>
                    </div>
                    <div className="text-slate-200">
                      Target: <span className="font-mono">{rb.targetAssetIdentifier}</span>
                    </div>
                    <div className="text-slate-400">Reason: {rb.rollbackReason}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Digest: {rb.rollbackDigestSha256.slice(0, 28)}...
                    </div>
                    <div className="space-y-1 pt-1 border-t border-slate-800">
                      {rb.reversedSteps.map((rs) => (
                        <div key={rs.originalStepOrder} className="text-[11px] text-emerald-300 font-mono">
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
      )}
    </div>
  );
};
