import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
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
  type FirestoreAdminAuthority,
  listAccessibleTenants,
  resolveFirestoreTenantAdmin,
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
  TriggerSource,
} from '../../shared/soarSchema';
import {
  EmptyState,
  LoadingSkeleton,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';
import { SoarExecutionApprovalsTabs } from './SoarExecutionApprovalsTabs';

export type SoarSubTab = 'playbooks' | 'dryrun_execute' | 'approvals' | 'executions_rollback';

interface SoarApprovalsPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: SoarSubTab;
}

const RISK_TIER_BADGE: Record<SoarRiskTier, string> = {
  LOW_PASSIVE: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
  HIGH_CONTAINMENT: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  CRITICAL_INFRA: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
};

const PLAYBOOK_STATUS_BADGE: Record<PlaybookStatus, string> = {
  DRAFT: 'border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
  ACTIVE: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
  SUSPENDED: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  DEPRECATED: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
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
  const [fsAuthority, setFsAuthority] = useState<FirestoreAdminAuthority>({
    isFirestorePlatformAdmin: false,
    isFirestoreTenantAdmin: false,
    membershipRole: null,
  });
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

      const activePbs = pbs.filter((p) => p.status === 'ACTIVE');
      const firstActivePb = activePbs[0] ?? null;
      setSimPlaybookId((prev) =>
        prev && activePbs.some((x) => x.id === prev) ? prev : (firstActivePb?.id ?? ''),
      );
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
        const resolvedFs = await resolveFirestoreTenantAdmin(nextId);
        const isOwnerWithoutMembership =
          accessible[0].ownerId === sess.identity.uid && resolvedFs.membershipRole === null;
        setFsAuthority({
          ...resolvedFs,
          isFirestoreTenantAdmin: resolvedFs.isFirestoreTenantAdmin || isOwnerWithoutMembership,
        });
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
    const tenantRec = tenants.find((t) => t.tenantId === tenantId);
    const resolvedFs = await resolveFirestoreTenantAdmin(tenantId);
    const isOwnerWithoutMembership =
      Boolean(tenantRec) &&
      tenantRec?.ownerId === session?.identity.uid &&
      resolvedFs.membershipRole === null;
    setFsAuthority({
      ...resolvedFs,
      isFirestoreTenantAdmin: resolvedFs.isFirestoreTenantAdmin || isOwnerWithoutMembership,
    });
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
    setErrorBanner('');
    setStatusBanner('');

    if (selectedPlaybook.status !== 'ACTIVE') {
      setErrorBanner(
        bn
          ? `নিরাপত্তা নীতি অনুযায়ী কেবল ACTIVE প্লেবুকের ড্রাই-রান রেকর্ড করা যায় (বর্তমান অবস্থা: ${selectedPlaybook.status})। আগে Playbook Builder থেকে এটি ACTIVE করুন।`
          : `Security policy only permits playbook executions for ACTIVE playbooks (current status: ${selectedPlaybook.status}). Activate this playbook first.`,
      );
      return;
    }

    setBusyAction('run_dry_run');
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
      const raw = err instanceof Error ? err.message : String(err);
      setErrorBanner(
        raw.includes('Missing or insufficient permissions')
          ? bn
            ? `অনুমোদন নীতি প্লেবুক এক্সিকিউশন ট্রেস প্রত্যাখ্যান করেছে। নিশ্চিত করুন যে প্লেবুকটি ACTIVE এবং আপনার অ্যাকাউন্টটি টেন্যান্ট ${selectedTenantId}-এর সক্রিয় সদস্য বা Platform Super Admin।`
            : `Authorization policy denied creating the playbook execution trace. Confirm the playbook is ACTIVE and your account holds active tenant membership in ${selectedTenantId} or Platform Super Admin authority.`
          : raw,
      );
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
    if (!fsAuthority.isFirestoreTenantAdmin) {
      setErrorBanner(
        bn
          ? `৪-আইজ অনুমোদন সিদ্ধান্তের জন্য টেন্যান্ট ${selectedTenantId}-এ সক্রিয় ORG_ADMIN বা PLATFORM_SUPER_ADMIN অনুমোদন প্রয়োজন।`
          : `Deciding a 4-eyes SOAR approval ticket requires active ORG_ADMIN or PLATFORM_SUPER_ADMIN authority in tenant ${selectedTenantId}.`,
      );
      return;
    }
    const targetApproval = approvals.find((a) => a.id === approvalId);
    if (targetApproval && targetApproval.requestedByUid === session?.identity.uid) {
      setErrorBanner(
        bn
          ? 'কঠোর ৪-আইজ নীতি: আবেদনকারী নিজে নিজের SOAR অনুমোদন টিকিট অনুমোদন/প্রত্যাখ্যান করতে পারবেন না (প্ল্যাটফর্ম অ্যাডমিন হলেও নয়)। দ্বিতীয় একজন অ্যাডমিন দিয়ে রিভিউ করুন।'
          : 'Strict Four-Eyes Policy: Requesters cannot approve or reject their own SOAR ticket (no role exemption). Have a second Tenant Admin review it.',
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
    setErrorBanner('');
    setStatusBanner('');

    if (selectedPlaybook.status !== 'ACTIVE') {
      setErrorBanner(
        bn
          ? `কেবল ACTIVE প্লেবুক লাইভ এক্সিকিউট করা যায় (বর্তমান অবস্থা: ${selectedPlaybook.status})।`
          : `Only ACTIVE playbooks may be executed live (current status: ${selectedPlaybook.status}).`,
      );
      return;
    }

    const approvalObj = approvals.find((a) => a.id === execApprovalId) ?? null;
    if (selectedPlaybook.riskTier !== 'LOW_PASSIVE' && (!approvalObj || approvalObj.status !== 'APPROVED')) {
      setErrorBanner(
        bn
          ? `${selectedPlaybook.riskTier} প্লেবুক লাইভ চালানোর আগে একটি APPROVED ৪-আইজ অনুমোদন টিকিট নির্বাচন করা বাধ্যতামূলক।`
          : `Live execution of ${selectedPlaybook.riskTier} playbooks requires selecting an APPROVED 4-eyes approval ticket first.`,
      );
      return;
    }

    setBusyAction('live_execute');
    try {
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
          ? `গভর্নেন্স অনুমোদিত SOAR এক্সিকিউশন প্ল্যান সংরক্ষিত হয়েছে (${res.executionId})। আইডেমপোটেন্সি কী: ${res.idempotencyKeySha256.slice(0, 12)}... (নোট: কোনো বাহ্যিক ফায়ারওয়াল/EDR/IAM কানেক্টর সংযুক্ত বা যাচাইকৃত নয়)।`
          : `Governance-approved SOAR execution plan recorded (${res.executionId}). Idempotency key ${res.idempotencyKeySha256.slice(0, 12)}... ${res.verificationNotice}`,
      );
      await loadWorkspaceData(selectedTenantId);
      setSubTab('executions_rollback');
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setErrorBanner(
        raw.includes('Missing or insufficient permissions')
          ? bn
            ? 'অনুমোদন নীতি লাইভ এক্সিকিউশন প্রত্যাখ্যান করেছে। নিশ্চিত করুন যে প্লেবুকটি ACTIVE, অনুমোদন টিকিট APPROVED (অ-প্যাসিভ হলে), এবং আপনার টেন্যান্ট অনুমোদন সক্রিয় আছে।'
            : 'Authorization policy denied creating the live playbook execution. Confirm the playbook is ACTIVE, the 4-eyes approval ticket is APPROVED (for non-passive playbooks), and your account holds active tenant or Platform Super Admin authority.'
          : raw,
      );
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
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-secondary)]">
            <span className="text-[var(--status-success)] font-semibold">PHASE 7 LIVE · REAL</span>
            <span aria-hidden="true">·</span>
            <span>SOAR PLAYBOOKS &amp; 4-EYES DUAL-CONTROL APPROVALS</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--accent-primary)] font-semibold">OT PASSIVE INTERLOCK · ZERO AUTONOMOUS AI</span>
          </div>
          <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Zap className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            <span>
              {bn
                ? 'SOAR অটোমেশন প্লেবুক, ড্রাই-রান ও ৪-আইজ ডুয়াল-কন্ট্রোল অনুমোদন'
                : 'SOAR Playbooks, Dry-Run Gate & Dual-Control Approvals'}
            </span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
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
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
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
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {bn ? 'ডিফল্ট টেন্যান্ট তৈরি করুন' : 'Provision Default Tenant'}
            </button>
          )}

          <button
            type="button"
            disabled={loading || !selectedTenantId}
            onClick={() => void loadWorkspaceData(selectedTenantId)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {bn ? 'রিফ্রেশ' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3">
          <div className="text-xs font-mono text-[var(--text-secondary)]">
            {bn ? 'সক্রিয় প্লেবুক' : 'ACTIVE PLAYBOOKS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
            {activePlaybooksCount} <span className="text-xs font-normal text-[var(--text-muted)]">/ {playbooks.length}</span>
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3">
          <div className="text-xs font-mono text-[var(--text-secondary)]">
            {bn ? 'অপেক্ষমান ৪-আইজ অনুমোদন' : 'PENDING 4-EYES TICKETS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-[var(--status-warning)] tabular-nums">
            {pendingApprovalsCount}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3">
          <div className="text-xs font-mono text-[var(--text-secondary)]">
            {bn ? 'নিয়ন্ত্রিত লাইভ রান' : 'CONTROLLED EXECUTIONS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-[var(--accent-primary)] tabular-nums">
            {executedCount} <span className="text-xs font-normal text-[var(--text-muted)]">({executions.length} total)</span>
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3">
          <div className="text-xs font-mono text-[var(--text-secondary)]">
            {bn ? 'রিভার্সিবল রোলব্যাক' : 'VERIFIED ROLLBACKS'}
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-[var(--status-success)] tabular-nums">
            {rollbacks.length}
          </div>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'SOAR সেফটি ও ডুয়াল-কন্ট্রোল প্রবাহ' : 'Governed SOAR Safety Flow'}
        description={
          bn
            ? 'প্রতিটি প্লেবুকে রিভার্সিবল রোলব্যাক পরিকল্পনা থাকা আবশ্যক। লাইভ রান করার আগে ড্রাই-রান ও ৪-আইজ অনুমোদন সম্পন্ন করুন।'
            : 'Every playbook requires reversible rollback steps, a verified dry-run digest, and 4-eyes approval before live execution.'
        }
        steps={
          bn
            ? ['প্লেবুক বিল্ড', 'ড্রাই-রান ব্লাস্ট-রেডিয়াস', '৪-আইজ অনুমোদন', 'নিয়ন্ত্রিত রান ও রোলব্যাক']
            : ['Build Playbook', 'Dry-Run Blast Radius', '4-Eyes Approval', 'Execute / Rollback']
        }
      />

      {/* Inline Feedback Banners */}
      {errorBanner && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)] flex items-start gap-2.5"
        >
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 break-words">{errorBanner}</div>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            aria-label={bn ? 'ত্রুটি বন্ধ করুন' : 'Dismiss error'}
            className="text-[var(--status-danger)] hover:opacity-80 cursor-pointer"
          >
            <XCircle className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {statusBanner && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs text-[var(--status-success)] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 break-words">{statusBanner}</div>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            aria-label={bn ? 'বার্তা বন্ধ করুন' : 'Dismiss notice'}
            className="text-[var(--status-success)] hover:opacity-80 cursor-pointer"
          >
            <XCircle className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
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
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                active
                  ? 'bg-[var(--accent-subtle)] border-[var(--accent-primary)] text-[var(--accent-primary)]'
                  : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? tab.labelBn : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {loading && playbooks.length === 0 && <LoadingSkeleton rows={4} />}

      {/* SUBTAB 1: PLAYBOOK LIBRARY & GOVERNED BUILDER */}
      {subTab === 'playbooks' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Playbook Catalog */}
          <div className="xl:col-span-6 space-y-3">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {bn ? 'নিবন্ধিত SOAR প্লেবুক ক্যাটালগ' : 'Registered SOAR Playbook Catalog'}
                </h3>
                <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  {playbooks.length} {bn ? 'টি' : 'saved'}
                </span>
              </div>

              {playbooks.length === 0 ? (
                <EmptyState
                  title={bn ? 'কোনো SOAR প্লেবুক নেই' : 'No Saved SOAR Playbooks'}
                  description={
                    bn
                      ? 'এই টেন্যান্টে এখনো কোনো SOAR প্লেবুক সংরক্ষণ করা হয়নি। ডানপাশের টেমপ্লেট থেকে প্রথম প্লেবুক তৈরি করুন।'
                      : 'No SOAR playbooks persisted for this tenant yet. Select a sovereign template on the right to validate and create one.'
                  }
                />
              ) : (
                <div className="space-y-3">
                  {playbooks.map((pb) => (
                    <div
                      key={pb.id}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-[var(--text-primary)]">
                            {bn && pb.titleBn ? pb.titleBn : pb.titleEn}
                          </div>
                          <div className="text-xs font-mono text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                            <span>{pb.id}</span>
                            <span aria-hidden="true">·</span>
                            <span>{pb.stepCount} {bn ? 'ধাপ' : 'steps'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{pb.otSafeOnly ? 'OT-PASSIVE-SAFE' : 'CONTAINMENT-CAPABLE'}</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-xs font-mono font-semibold ${RISK_TIER_BADGE[pb.riskTier]}`}
                          >
                            {pb.riskTier}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-xs font-mono font-semibold ${PLAYBOOK_STATUS_BADGE[pb.status]}`}
                          >
                            {pb.status}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{pb.description}</p>

                      <div className="text-xs font-mono text-[var(--text-muted)] space-y-1">
                        <div>
                          SHA-256: <span className="text-[var(--text-primary)]">{pb.definitionDigestSha256.slice(0, 24)}...</span>
                          {pb.requiresDualControl && (
                            <span className="ml-2 text-[var(--status-warning)] font-semibold">· 4-EYES REQUIRED</span>
                          )}
                        </div>
                        {pb.mitreTechniques.length > 0 && (
                          <div>MITRE: {pb.mitreTechniques.join(', ')}</div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-subtle)]">
                        {pb.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSimPlaybookId(pb.id);
                              setSubTab('dryrun_execute');
                            }}
                            className="inline-flex items-center gap-1 rounded bg-[var(--accent-subtle)] border border-[var(--accent-primary)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-85 cursor-pointer"
                          >
                            <Play className="w-3 h-3" aria-hidden="true" />
                            {bn ? 'ড্রাই-রান চালান' : 'Run Dry-Run'}
                          </button>
                        )}
                        {pb.status !== 'ACTIVE' && pb.status !== 'DEPRECATED' && (
                          <button
                            type="button"
                            disabled={busyAction === `pb_${pb.id}`}
                            onClick={() => void handleChangePlaybookStatus(pb.id, 'ACTIVE')}
                            className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--status-success)] hover:opacity-85 cursor-pointer disabled:opacity-50"
                          >
                            {bn ? 'অ্যাক্টিভ করুন' : 'Activate'}
                          </button>
                        )}
                        {pb.status === 'ACTIVE' && (
                          <button
                            type="button"
                            disabled={busyAction === `pb_${pb.id}`}
                            onClick={() => void handleChangePlaybookStatus(pb.id, 'SUSPENDED')}
                            className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--status-warning)] hover:opacity-85 cursor-pointer disabled:opacity-50"
                          >
                            {bn ? 'স্থগিত করুন' : 'Suspend'}
                          </button>
                        )}
                        {pb.status !== 'DEPRECATED' && (
                          <button
                            type="button"
                            disabled={busyAction === `pb_${pb.id}`}
                            onClick={() => void handleChangePlaybookStatus(pb.id, 'DEPRECATED')}
                            className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--status-danger)] hover:opacity-85 cursor-pointer disabled:opacity-50"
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
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {bn ? 'নতুন SOAR প্লেবুক তৈরি ও পলিসি যাচাই' : 'Create & Validate SOAR Playbook'}
                </h3>
                <select
                  aria-label="Playbook Template"
                  value={selectedTemplateKey}
                  onChange={(e) => handleLoadTemplate(e.target.value)}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs text-[var(--accent-primary)] font-mono"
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
                  <span className="text-[var(--text-secondary)] font-medium">
                    {bn ? 'শিরোনাম (EN)' : 'Title (EN)'}
                  </span>
                  <input
                    required
                    minLength={4}
                    maxLength={180}
                    value={pbTitleEn}
                    onChange={(e) => setPbTitleEn(e.target.value)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">
                    {bn ? 'শিরোনাম (বাংলা)' : 'Title (Bangla)'}
                  </span>
                  <input
                    maxLength={180}
                    value={pbTitleBn}
                    onChange={(e) => setPbTitleBn(e.target.value)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">
                  {bn ? 'অপারেশনাল বর্ণনা' : 'Operational Description'}
                </span>
                <textarea
                  required
                  minLength={8}
                  maxLength={500}
                  rows={2}
                  value={pbDescription}
                  onChange={(e) => setPbDescription(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">
                    {bn ? 'ঝুঁকির স্তর' : 'Risk Tier'}
                  </span>
                  <select
                    value={pbRiskTier}
                    onChange={(e) => setPbRiskTier(e.target.value as SoarRiskTier)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  >
                    {SOAR_RISK_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {tier}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">MITRE ATT&amp;CK</span>
                  <input
                    value={pbMitreInput}
                    onChange={(e) => setPbMitreInput(e.target.value)}
                    placeholder="T1071.001, T1078"
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </label>
                <div className="flex flex-col justify-end gap-1.5 text-xs pb-1">
                  <label className="inline-flex items-center gap-2 text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pbOtSafeOnly}
                      onChange={(e) => setPbOtSafeOnly(e.target.checked)}
                    />
                    <span>{bn ? 'OT/SCADA প্যাসিভ সেফ' : 'OT Passive-Safe Only'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-[var(--text-primary)] cursor-pointer">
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
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {bn
                      ? `প্লেবুক ধাপসমূহ (${pbSteps.length}/8) — প্রতিটি ধাপে রোলব্যাক বাধ্যতামূলক`
                      : `Playbook Steps (${pbSteps.length}/8) — Mandatory Reversible Rollback per Step`}
                  </span>
                  <button
                    type="button"
                    disabled={pbSteps.length >= 8}
                    onClick={handleAddStep}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    {bn ? 'ধাপ যোগ' : 'Add Step'}
                  </button>
                </div>

                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {pbSteps.map((step, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-2.5 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[var(--accent-primary)] font-semibold">
                          STEP #{step.stepOrder}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Step ${step.stepOrder} Action Type`}
                            value={step.actionType}
                            onChange={(e) =>
                              handleUpdateStep(idx, {
                                actionType: e.target.value as SoarActionType,
                              })
                            }
                            className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs font-mono text-[var(--text-primary)]"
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
                              className="text-[var(--status-danger)] hover:opacity-80 text-xs font-medium cursor-pointer"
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
                          aria-label={`Step ${step.stepOrder} Title`}
                          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
                        />
                        <input
                          required
                          minLength={2}
                          value={step.targetScope}
                          onChange={(e) =>
                            handleUpdateStep(idx, { targetScope: e.target.value })
                          }
                          placeholder="Target scope"
                          aria-label={`Step ${step.stepOrder} Target Scope`}
                          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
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
                          aria-label={`Step ${step.stepOrder} Rollback Action`}
                          className="sm:col-span-3 rounded border border-[var(--status-success-border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--status-success)]"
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
                          aria-label={`Step ${step.stepOrder} Timeout Seconds`}
                          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs font-mono text-[var(--text-primary)]"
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
                className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-bold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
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

      {/* SUBTABS 2, 3 & 4: DRY-RUN GATE, 4-EYES APPROVALS & ROLLBACK LEDGER */}
      {(subTab === 'dryrun_execute' ||
        subTab === 'approvals' ||
        subTab === 'executions_rollback') && (
        <SoarExecutionApprovalsTabs
          bn={bn}
          subTab={subTab}
          setSubTab={setSubTab}
          session={session}
          fsAuthority={fsAuthority}
          busyAction={busyAction}
          playbooks={playbooks}
          assets={assets}
          incidents={incidents}
          approvals={approvals}
          executions={executions}
          rollbacks={rollbacks}
          selectedPlaybook={selectedPlaybook}
          selectedAsset={selectedAsset}
          eligibleGrantsForAsset={eligibleGrantsForAsset}
          eligibleApprovalsForRun={eligibleApprovalsForRun}
          riskTierBadge={RISK_TIER_BADGE}
          formatDateTimeShort={formatDateTimeShort}
          simPlaybookId={simPlaybookId}
          setSimPlaybookId={setSimPlaybookId}
          simAssetId={simAssetId}
          setSimAssetId={setSimAssetId}
          simTriggerSource={simTriggerSource}
          setSimTriggerSource={setSimTriggerSource}
          simIncidentId={simIncidentId}
          setSimIncidentId={setSimIncidentId}
          simResult={simResult}
          setSimResult={setSimResult}
          approvalJustification={approvalJustification}
          setApprovalJustification={setApprovalJustification}
          approvalTtlHours={approvalTtlHours}
          setApprovalTtlHours={setApprovalTtlHours}
          execApprovalId={execApprovalId}
          setExecApprovalId={setExecApprovalId}
          execGrantId={execGrantId}
          setExecGrantId={setExecGrantId}
          decisionNotesById={decisionNotesById}
          setDecisionNotesById={setDecisionNotesById}
          rollbackReasonByExecId={rollbackReasonByExecId}
          setRollbackReasonByExecId={setRollbackReasonByExecId}
          handleRunDryRun={handleRunDryRun}
          handleSubmitApprovalTicket={handleSubmitApprovalTicket}
          handleExecuteLive={handleExecuteLive}
          handleDecideApproval={handleDecideApproval}
          handleRollbackExecution={handleRollbackExecution}
        />
      )}
    </div>
  );
};
