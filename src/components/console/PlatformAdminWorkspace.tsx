import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  Ban,
  CheckCircle2,
  Clock,
  Cpu,
  GlobeLock,
  KeyRound,
  LayoutGrid,
  LogOut,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { authFetch, signOutAllDevices } from '../../lib/firebase';
import {
  assignPortalAccessApi,
  listPortalAssignmentsApi,
  renewPortalAccessApi,
  revokePortalAccessApi,
  type PortalAssignmentRecordClient,
  type PortalAssignmentsSnapshot,
  type ServerIdentityAuditRecord,
} from '../../lib/foundationStore';
import type { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { ALL_PORTAL_IDS, PORTAL_OWNED_MODULES, type PortalId } from '../../shared/portalAccess';
import { ConfirmationDialog } from '../ui/PlatformPrimitives';
import { ReauthenticationDialog } from '../ui/SecurityDialogs';
import { GovernancePolicyRiskPanel } from './GovernancePolicyRiskPanel';

interface KillSwitchControlEntry {
  disabled: boolean;
  reason: string;
  updatedByUid: string;
  updatedAtIso: string;
  approvalId?: string;
  breakGlassUsed?: boolean;
  retrospectiveReviewPending?: boolean;
  approvedAlternativeModel?: string;
}

interface KillSwitchResponse {
  activeJobsCount: number;
  auditChain: { valid: boolean; totalEvents: number };
  state: {
    configVersion: number;
    global: KillSwitchControlEntry;
    externalEgress: KillSwitchControlEntry;
    models: Record<string, KillSwitchControlEntry>;
    features: Record<string, KillSwitchControlEntry>;
    agencies: Record<string, KillSwitchControlEntry>;
    notifications: Array<{
      id: string;
      severity: string;
      eventType: string;
      actorUid: string;
      summary: string;
      createdAtIso: string;
    }>;
    auditLog: Array<{
      id: string;
      timestampIso: string;
      scope: string;
      target: string;
      action: string;
      actorUid: string;
      reason: string;
      entryHash: string;
    }>;
  };
}

interface CriticalProposal {
  id: string;
  actionType: string;
  targetResource: string;
  scope: string;
  configVersion: number;
  status: string;
  requesterUid: string;
  approverUid?: string;
  justification: string;
  requestedAtIso: string;
  expiresAtIso: string;
  bindingSha256: string;
}

const PORTAL_DISPLAY_NAMES: Record<PortalId, { en: string; bn: string }> = {
  soc: { en: 'SOC Analyst Console', bn: 'SOC অ্যানালিস্ট কনসোল' },
  forensics: { en: 'AI Forensic Studio', bn: 'AI ফরেনসিক স্টুডিও' },
  rules: { en: 'AI Rule Builder', bn: 'AI রুল বিল্ডার' },
  executive: { en: 'Executive CISO & Governance', bn: 'এক্সিকিউটিভ CISO ও গভর্নেন্স' },
  command: { en: 'National Command Portal', bn: 'জাতীয় কমান্ড পোর্টাল' },
};

const FEATURE_LIST = [
  { key: 'forensic_summarization', en: 'AI Forensic Summarization', bn: 'AI ফরেনসিক সারসংক্ষেপ' },
  { key: 'sigma_rule_drafting', en: 'AI Sigma Rule Drafting', bn: 'AI সিগমা রুল ড্রাফটিং' },
  { key: 'threat_triage_assist', en: 'SOC Threat Triage Assist', bn: 'SOC থ্রেট ট্রায়াজ অ্যাসিস্ট' },
  { key: 'vuln_exploit_assess', en: 'Vulnerability Exploit Assessment', bn: 'ভালনারেবিলিটি ঝুঁকি মূল্যায়ন' },
  { key: 'deepfake_triage', en: 'Deepfake Media Triage', bn: 'ডিপফেক মিডিয়া ট্রায়াজ' },
  { key: 'rag_retrieval', en: 'Sovereign RAG Retrieval', bn: 'সার্বভৌম RAG রিট্রিভাল' },
] as const;

export const PlatformAdminWorkspace: React.FC<LiveConsoleModuleProps> = ({
  bn,
  tenantId,
  verifiedSession,
}) => {
  const [ksData, setKsData] = useState<KillSwitchResponse | null>(null);
  const [proposals, setProposals] = useState<CriticalProposal[]>([]);
  const [proposalChainValid, setProposalChainValid] = useState(true);
  const [portalAssignments, setPortalAssignments] = useState<PortalAssignmentRecordClient[]>([]);
  const [paAssignmentsSummary, setPaAssignmentsSummary] = useState<PortalAssignmentsSnapshot['summary'] | null>(null);
  const [paLoadError, setPaLoadError] = useState<string | null>(null);
  const [portalAuditEvents, setPortalAuditEvents] = useState<ServerIdentityAuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [globalReason, setGlobalReason] = useState('');
  const [approvalIdInput, setApprovalIdInput] = useState('');
  const [modelName, setModelName] = useState('gemini-2.5-flash');
  const [altModelName, setAltModelName] = useState('ollama:llama3.1:8b-instruct-q4_K_M');
  const [modelReason, setModelReason] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [retroNotes, setRetroNotes] = useState('');

  // Assigned-Portal & Module Access Governance state
  const [paTargetUid, setPaTargetUid] = useState('');
  const [paTenantId, setPaTenantId] = useState(tenantId || '');
  const [paPortalId, setPaPortalId] = useState<PortalId>('soc');
  const [paSelectedModules, setPaSelectedModules] = useState<string[]>([...PORTAL_OWNED_MODULES.soc]);
  const [paScopeType, setPaScopeType] = useState<'STANDARD' | 'TEMPORARY' | 'EMERGENCY'>('STANDARD');
  const [paTtlMinutes, setPaTtlMinutes] = useState<number>(240);
  const [paIncidentTicketRef, setPaIncidentTicketRef] = useState('');
  const [paReason, setPaReason] = useState('');
  const [paFilterUid, setPaFilterUid] = useState('');
  const [paFilterPortal, setPaFilterPortal] = useState<'all' | PortalId>('all');
  const [paFilterStatus, setPaFilterStatus] = useState<'all' | 'ACTIVE' | 'EXPIRED' | 'REVOKED'>('all');
  const [paFilterScope, setPaFilterScope] = useState<'all' | 'STANDARD' | 'TEMPORARY' | 'EMERGENCY'>('all');
  const [paCrossTenantScope, setPaCrossTenantScope] = useState(false);
  const [paShowAllAssignments, setPaShowAllAssignments] = useState(false);
  const [paRevokeReason, setPaRevokeReason] = useState('');
  const [paRenewTtlMinutes, setPaRenewTtlMinutes] = useState<number>(60);
  const [paRevokeSessions, setPaRevokeSessions] = useState(true);
  const [paAuditFilter, setPaAuditFilter] = useState<'all' | 'denials'>('all');
  const [confirmLogoutAllOpen, setConfirmLogoutAllOpen] = useState(false);

  // Pending step-up callback
  const [reauthModal, setReauthModal] = useState<{
    open: boolean;
    actionLabel: string;
    actionScope: string;
    onVerified: (assertion: string) => void;
  }>({
    open: false,
    actionLabel: '',
    actionScope: 'PRIVILEGED',
    onVerified: () => {},
  });

  const isPlatformAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);
  const currentUid = verifiedSession?.identity.uid || '';
  const operatorEmail = verifiedSession?.identity.email || 'operator@gov.bd';
  const canGovernModels =
    isPlatformAdmin || Boolean(verifiedSession?.identity.roles?.includes('SOC_MANAGER'));

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const portalPromise: Promise<{ snapshot: PortalAssignmentsSnapshot | null; error: string | null }> =
        isPlatformAdmin
          ? listPortalAssignmentsApi({
              uid: paFilterUid.trim() || undefined,
              tenantId: paCrossTenantScope ? undefined : tenantId || undefined,
              portalId: paFilterPortal === 'all' ? undefined : paFilterPortal,
              status: paFilterStatus === 'all' ? undefined : paFilterStatus,
              scopeType: paFilterScope === 'all' ? undefined : paFilterScope,
            })
              .then((snapshot) => ({ snapshot, error: null }))
              .catch((err) => {
                const msg =
                  err instanceof Error
                    ? err.message
                    : 'Unable to load portal assignments from server.';
                if (/\b403\b|forbidden|access denied/i.test(msg)) {
                  window.dispatchEvent(new Event('govshield:authorization-revoked'));
                }
                return { snapshot: null, error: msg };
              })
          : Promise.resolve({ snapshot: null, error: null });

      const [ksResp, caResp, portalResult] = await Promise.all([
        authFetch('/api/v1/ai/kill-switch/status'),
        authFetch('/api/v1/critical-actions'),
        portalPromise,
      ]);
      if (ksResp.ok) {
        setKsData((await ksResp.json()) as KillSwitchResponse);
      }
      if (caResp.ok) {
        const ca = (await caResp.json()) as {
          proposals?: CriticalProposal[];
          auditChain?: { valid: boolean };
        };
        setProposals(ca.proposals ?? []);
        setProposalChainValid(ca.auditChain?.valid !== false);
      }
      if (portalResult.error) {
        setPaLoadError(portalResult.error);
        setPortalAssignments([]);
        setPaAssignmentsSummary(null);
      } else if (portalResult.snapshot) {
        setPaLoadError(null);
        setPortalAssignments(portalResult.snapshot.assignments ?? []);
        setPaAssignmentsSummary(portalResult.snapshot.summary ?? null);
        setPortalAuditEvents(portalResult.snapshot.portalAuditEvents ?? []);
      }
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to load platform administration state.',
      });
    } finally {
      setLoading(false);
    }
  }, [
    isPlatformAdmin,
    paCrossTenantScope,
    paFilterPortal,
    paFilterScope,
    paFilterStatus,
    paFilterUid,
    tenantId,
  ]);

  useEffect(() => {
    if (tenantId) {
      setPaTenantId(tenantId);
    }
  }, [tenantId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handlePortalSelectionChange = (nextPortal: PortalId) => {
    setPaPortalId(nextPortal);
    setPaSelectedModules([...PORTAL_OWNED_MODULES[nextPortal]]);
  };

  const togglePortalModule = (moduleKey: string) => {
    setPaSelectedModules((prev) =>
      prev.includes(moduleKey) ? prev.filter((item) => item !== moduleKey) : [...prev, moduleKey],
    );
  };

  const handleAssignPortalAccess = () => {
    const cleanUid = paTargetUid.trim();
    const cleanTenant = paTenantId.trim();
    const cleanReason = paReason.trim();
    if (cleanUid.length < 2) {
      setStatusMessage({ kind: 'error', text: bn ? 'অপারেটর UID কমপক্ষে ২ অক্ষরের হতে হবে।' : 'Operator UID must be at least 2 characters.' });
      return;
    }
    if (!cleanTenant) {
      setStatusMessage({
        kind: 'error',
        text: bn
          ? 'টেন্যান্ট আইডি অথবা সব এজেন্সির জন্য * নির্ধারণ করুন।'
          : 'Specify a valid tenant ID or * for global scope.',
      });
      return;
    }
    if (paSelectedModules.length === 0) {
      setStatusMessage({ kind: 'error', text: bn ? 'কমপক্ষে একটি অনুমোদিত মডিউল নির্বাচন করুন।' : 'Select at least one authorized module for the portal.' });
      return;
    }
    if (cleanReason.length < 6) {
      setStatusMessage({ kind: 'error', text: bn ? 'অডিট কারণ কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Audit reason must be at least 6 characters.' });
      return;
    }
    if (paScopeType === 'EMERGENCY' && currentUid && cleanUid === currentUid) {
      setStatusMessage({
        kind: 'error',
        text: bn
          ? 'দায়িত্ব বিভাজন (SoD): অ্যাডমিন নিজের জন্য ইমার্জেন্সি পোর্টাল অ্যাক্সেস অনুমোদন করতে পারবেন না।'
          : 'Separation of duties violation: administrators cannot grant EMERGENCY portal access to themselves.',
      });
      return;
    }
    if (paScopeType === 'EMERGENCY' && paIncidentTicketRef.trim().length < 3) {
      setStatusMessage({
        kind: 'error',
        text: bn
          ? 'ইমার্জেন্সি পোর্টাল অ্যাসাইনমেন্টের জন্য ইনসিডেন্ট টিকিট রেফারেন্স আবশ্যক।'
          : 'Emergency portal access requires a valid incident ticket reference (min 3 chars).',
      });
      return;
    }

    requestStepUp(
      bn
        ? `${cleanUid}-এর জন্য ${paPortalId} পোর্টাল নির্ধারণ`
        : `Assign '${paPortalId}' portal access to ${cleanUid}`,
      'PORTAL_ASSIGNMENT_WRITE',
      async (assertion) => {
        try {
          const created = await assignPortalAccessApi({
            targetUid: cleanUid,
            tenantId: cleanTenant,
            portalId: paPortalId,
            authorizedModules: paSelectedModules,
            scopeType: paScopeType,
            reason: cleanReason,
            ttlMinutes: paScopeType === 'STANDARD' ? undefined : paTtlMinutes,
            incidentTicketRef: paScopeType === 'EMERGENCY' ? paIncidentTicketRef.trim() : undefined,
            mfaAssertion: assertion,
          });
          setStatusMessage({
            kind: 'success',
            text: bn
              ? `পোর্টাল অ্যাসাইনমেন্ট ${created.id} (${created.portalId}) কার্যকর হয়েছে।`
              : `Assigned portal '${created.portalId}' (${created.authorizedModules.length} modules, ${created.scopeType}) via ${created.id}.`,
          });
          setPaReason('');
          setPaIncidentTicketRef('');
          if (currentUid && created.uid === currentUid) {
            window.dispatchEvent(new Event('govshield:authorization-revoked'));
          }
          void refreshAll();
        } catch (err) {
          setStatusMessage({
            kind: 'error',
            text: err instanceof Error ? err.message : 'Portal assignment failed.',
          });
        }
      },
    );
  };

  const handleRevokePortalAssignment = (assignment: PortalAssignmentRecordClient) => {
    const cleanReason =
      paRevokeReason.trim().length >= 6
        ? paRevokeReason.trim()
        : `Administrative revocation of ${assignment.portalId} portal assignment`;

    requestStepUp(
      bn
        ? `${assignment.uid}-এর ${assignment.portalId} পোর্টাল অ্যাক্সেস বাতিল`
        : `Revoke '${assignment.portalId}' assignment ${assignment.id}`,
      'PORTAL_ASSIGNMENT_REVOKE',
      async (assertion) => {
        try {
          const result = await revokePortalAccessApi({
            assignmentId: assignment.id,
            reason: cleanReason,
            revokeActiveSessions: paRevokeSessions,
            mfaAssertion: assertion,
          });
          setStatusMessage({
            kind: 'success',
            text: paRevokeSessions
              ? `Revoked assignment ${result.assignment.id} (${result.assignment.portalId}) and invalidated active sessions for ${result.assignment.uid}.`
              : `Revoked assignment ${result.assignment.id} (${result.assignment.portalId}).`,
          });
          setPaRevokeReason('');
          if (currentUid && result.assignment.uid === currentUid) {
            window.dispatchEvent(new Event('govshield:authorization-revoked'));
          }
          void refreshAll();
        } catch (err) {
          setStatusMessage({
            kind: 'error',
            text: err instanceof Error ? err.message : 'Portal revocation failed.',
          });
        }
      },
    );
  };

  const handleRenewPortalAssignment = (assignment: PortalAssignmentRecordClient) => {
    if (assignment.scopeType === 'EMERGENCY' && currentUid && assignment.uid === currentUid) {
      setStatusMessage({
        kind: 'error',
        text: bn
          ? 'দায়িত্ব বিভাজন (SoD): নিজের ইমার্জেন্সি পোর্টাল অ্যাসাইনমেন্ট নবায়ন করা যাবে না।'
          : 'Separation of duties violation: administrators cannot renew their own EMERGENCY portal assignment.',
      });
      return;
    }

    const cleanReason =
      paRevokeReason.trim().length >= 6
        ? paRevokeReason.trim()
        : `Authorized shift renewal of ${assignment.portalId} ${assignment.scopeType.toLowerCase()} assignment`;
    const ttl = Math.max(15, Math.min(43200, Math.round(paRenewTtlMinutes || 60)));

    requestStepUp(
      bn
        ? `${assignment.uid}-এর ${assignment.portalId} পোর্টাল অ্যাসাইনমেন্ট নবায়ন (+${ttl} মি.)`
        : `Renew '${assignment.portalId}' assignment ${assignment.id} (+${ttl}m)`,
      'PORTAL_ASSIGNMENT_RENEW',
      async (assertion) => {
        try {
          const result = await renewPortalAccessApi({
            assignmentId: assignment.id,
            ttlMinutes: ttl,
            reason: cleanReason,
            mfaAssertion: assertion,
          });
          setStatusMessage({
            kind: 'success',
            text: bn
              ? `অ্যাসাইনমেন্ট ${result.assignment.id} (+${ttl} মিনিট) নবায়ন করা হয়েছে।`
              : `Renewed assignment ${result.assignment.id} (${result.assignment.portalId}) — active until ${result.assignment.expiresAtIso || 'updated'}.`,
          });
          setPaRevokeReason('');
          if (currentUid && result.assignment.uid === currentUid) {
            window.dispatchEvent(new Event('govshield:authorization-revoked'));
          }
          void refreshAll();
        } catch (err) {
          setStatusMessage({
            kind: 'error',
            text: err instanceof Error ? err.message : 'Portal assignment renewal failed.',
          });
        }
      },
    );
  };

  const requestStepUp = (
    actionLabel: string,
    actionScope: string,
    callback: (assertion: string) => Promise<void>,
  ) => {
    setReauthModal({
      open: true,
      actionLabel,
      actionScope,
      onVerified: (assertion) => {
        void callback(assertion);
      },
    });
  };

  const handleProposeGlobalAction = (disabled: boolean) => {
    const actionType = disabled ? 'GLOBAL_AI_SHUTDOWN' : 'GLOBAL_AI_REACTIVATION';
    const justification =
      globalReason.trim() ||
      (disabled
        ? 'National security incident requires dual-control global AI shutdown'
        : 'Post-incident verification complete; proposing dual-control global AI reactivation');

    requestStepUp(
      disabled ? 'Propose Global AI Shutdown' : 'Propose Global AI Reactivation',
      actionType,
      async (assertion) => {
        const resp = await authFetch('/api/v1/critical-actions/proposals', {
          method: 'POST',
          headers: { 'X-GovShield-MFA-Assertion': assertion },
          body: JSON.stringify({
            actionType,
            tenantId: '*',
            targetResource: 'ai:global',
            scope: 'GLOBAL',
            configVersion: ksData?.state.configVersion ?? 1,
            payload: { disabled },
            justification,
          }),
        });
        const body = (await resp.json().catch(() => ({}))) as {
          proposal?: CriticalProposal;
          detail?: string;
        };
        if (!resp.ok) {
          setStatusMessage({ kind: 'error', text: body.detail || 'Proposal creation failed.' });
          return;
        }
        setStatusMessage({
          kind: 'success',
          text: `Dual-control proposal ${body.proposal?.id} created. An independent peer administrator must approve it before execution.`,
        });
        void refreshAll();
      },
    );
  };

  const handleExecuteGlobal = (disabled: boolean, breakGlass: boolean) => {
    const actionType = disabled ? 'GLOBAL_AI_SHUTDOWN' : 'GLOBAL_AI_REACTIVATION';
    const reason =
      globalReason.trim() ||
      (breakGlass
        ? 'Emergency break-glass global AI shutdown triggered under active national security incident'
        : 'Executing approved global AI kill-switch state transition');

    requestStepUp(
      breakGlass
        ? 'Emergency Break-Glass Global AI Shutdown'
        : disabled
          ? 'Execute Global AI Shutdown'
          : 'Execute Global AI Reactivation',
      actionType,
      async (assertion) => {
        const resp = await authFetch('/api/v1/ai/kill-switch/global', {
          method: 'POST',
          headers: { 'X-GovShield-MFA-Assertion': assertion },
          body: JSON.stringify({
            disabled,
            reason,
            approvalId: breakGlass ? undefined : approvalIdInput.trim() || undefined,
            breakGlass,
          }),
        });
        const body = (await resp.json().catch(() => ({}))) as {
          detail?: string;
          cancelledJobs?: number;
        };
        if (!resp.ok) {
          setStatusMessage({ kind: 'error', text: body.detail || 'Global kill switch execution denied.' });
          return;
        }
        setStatusMessage({
          kind: 'success',
          text: disabled
            ? `Global AI Emergency Shutdown ACTIVATED (${body.cancelledJobs ?? 0} active jobs cancelled). Deterministic rules remain operational.`
            : 'Global AI operations reactivated under verified dual-control approval.',
        });
        setGlobalReason('');
        setApprovalIdInput('');
        void refreshAll();
      },
    );
  };

  const handleDecideProposal = (proposalId: string, decision: 'APPROVE' | 'REJECT') => {
    requestStepUp(`${decision} Proposal ${proposalId}`, 'CRITICAL_ACTION_DECIDE', async (assertion) => {
      const resp = await authFetch(`/api/v1/critical-actions/proposals/${proposalId}/decide`, {
        method: 'POST',
        headers: { 'X-GovShield-MFA-Assertion': assertion },
        body: JSON.stringify({
          decision,
          decisionNotes:
            decisionNote.trim() ||
            (decision === 'APPROVE'
              ? 'Independently verified operational scope and justification'
              : 'Rejected pending additional incident verification'),
        }),
      });
      const body = (await resp.json().catch(() => ({}))) as { detail?: string };
      if (!resp.ok) {
        setStatusMessage({ kind: 'error', text: body.detail || 'Proposal decision denied.' });
        return;
      }
      setStatusMessage({ kind: 'success', text: `Proposal ${proposalId} marked ${decision}.` });
      setDecisionNote('');
      void refreshAll();
    });
  };

  const handleToggleModel = async (disabled: boolean) => {
    const resp = await authFetch('/api/v1/ai/kill-switch/model', {
      method: 'POST',
      body: JSON.stringify({
        model: modelName.trim(),
        disabled,
        reason:
          modelReason.trim() ||
          (disabled ? `Isolating model ${modelName} per AI governance policy` : `Re-enabling verified model ${modelName}`),
        approvedAlternativeModel: disabled ? altModelName.trim() || undefined : undefined,
      }),
    });
    const body = (await resp.json().catch(() => ({}))) as { detail?: string };
    if (!resp.ok) {
      setStatusMessage({ kind: 'error', text: body.detail || 'Model isolation update failed.' });
      return;
    }
    setStatusMessage({
      kind: 'success',
      text: disabled ? `Model ${modelName} isolated.` : `Model ${modelName} re-enabled.`,
    });
    setModelReason('');
    void refreshAll();
  };

  const handleToggleFeature = async (featureKey: string, disabled: boolean) => {
    const resp = await authFetch('/api/v1/ai/kill-switch/feature', {
      method: 'POST',
      body: JSON.stringify({
        feature: featureKey,
        disabled,
        reason: disabled
          ? `Governance officer isolated AI capability ${featureKey}`
          : `Governance officer restored AI capability ${featureKey}`,
      }),
    });
    const body = (await resp.json().catch(() => ({}))) as { detail?: string };
    if (!resp.ok) {
      setStatusMessage({ kind: 'error', text: body.detail || 'Feature isolation update failed.' });
      return;
    }
    setStatusMessage({
      kind: 'success',
      text: `${featureKey} ${disabled ? 'isolated' : 'restored'}.`,
    });
    void refreshAll();
  };

  const handleRetroReview = async () => {
    const resp = await authFetch('/api/v1/ai/kill-switch/break-glass/review', {
      method: 'POST',
      body: JSON.stringify({
        reviewNotes: retroNotes.trim(),
      }),
    });
    const body = (await resp.json().catch(() => ({}))) as { detail?: string };
    if (!resp.ok) {
      setStatusMessage({ kind: 'error', text: body.detail || 'Retrospective review denied.' });
      return;
    }
    setStatusMessage({ kind: 'success', text: 'Independent break-glass retrospective review recorded.' });
    setRetroNotes('');
    void refreshAll();
  };

  const globalDisabled = Boolean(ksData?.state.global.disabled);
  const egressDisabled = Boolean(ksData?.state.externalEgress.disabled);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>{bn ? 'প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেশন ও AI গভর্নেন্স' : 'Platform Administration & AI Governance'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Config v{ksData?.state.configVersion ?? 1}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              {ksData?.auditChain.valid !== false ? 'Audit Chain Verified' : 'Audit Tamper Alert'}
            </span>
          </div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            {bn ? 'AI ইমার্জেন্সি কিল সুইচ ও ক্রিটিক্যাল অ্যাকশন কন্ট্রোল' : 'AI Emergency Kill Switch & Critical Action Gate'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmLogoutAllOpen(true)}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 px-3 py-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-xs font-medium text-[var(--status-danger)] hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'সব ডিভাইস থেকে লগআউট' : 'Logout All Devices'}</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 px-3 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-xs ${
            statusMessage.kind === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Level 1 & Deterministic Fallback Status Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertOctagon
                className={`h-5 w-5 ${globalDisabled ? 'text-red-500' : 'text-emerald-500'}`}
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'লেভেল ১ — জাতীয় গ্লোবাল AI ইমার্জেন্সি কিল সুইচ' : 'Level 1 — National Global AI Emergency Stop'}
              </h2>
            </div>
            <span
              className={`text-xs font-mono font-semibold ${
                globalDisabled ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {globalDisabled ? 'HALTED (EMERGENCY STOP)' : 'OPERATIONAL'}
            </span>
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {bn
              ? 'গ্লোবাল শাটডাউন এবং পুনরায় চালু করার জন্য স্টেপ-আপ পরিচয় যাচাই ও দ্বৈত-নিয়ন্ত্রণ অনুমোদন বাধ্যতামূলক। জরুরি অবস্থায় ব্রেক-গ্লাস শাটডাউন তাৎক্ষণিক নিরাপত্তা সতর্কতা ও স্বাধীন পর্যালোচনা সক্রিয় করে।'
              : 'Global AI shutdown and reactivation enforce step-up re-authentication and dual-control approval. Emergency break-glass shutdown immediately cancels active jobs, emits a critical notification, and requires independent retrospective review plus dual-control reactivation.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label htmlFor="ks-global-reason" className="block font-medium text-[var(--text-primary)]">
                {bn ? 'কারণ (ন্যূনতম ৮ অক্ষর)' : 'Justification (min 8 chars)'}
              </label>
              <input
                id="ks-global-reason"
                type="text"
                value={globalReason}
                onChange={(e) => setGlobalReason(e.target.value)}
                placeholder="Incident ticket & operational reason..."
                className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ks-approval-id" className="block font-medium text-[var(--text-primary)]">
                {bn ? 'অনুমোদিত ডুয়াল-কন্ট্রোল আইডি' : 'Approved Dual-Control ID'}
              </label>
              <input
                id="ks-approval-id"
                type="text"
                value={approvalIdInput}
                onChange={(e) => setApprovalIdInput(e.target.value)}
                placeholder="cap-xxxxxxxxxxxx"
                className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!isPlatformAdmin}
              onClick={() => handleProposeGlobalAction(!globalDisabled)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] hover:bg-[var(--surface)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {globalDisabled
                  ? bn
                    ? 'পুনরায় চালুর প্রস্তাব করুন'
                    : 'Propose Reactivation'
                  : bn
                    ? 'গ্লোবাল শাটডাউন প্রস্তাব করুন'
                    : 'Propose Global Shutdown'}
              </span>
            </button>

            {!globalDisabled ? (
              <>
                <button
                  type="button"
                  disabled={!isPlatformAdmin || !approvalIdInput.trim()}
                  onClick={() => handleExecuteGlobal(true, false)}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--status-warning)] hover:opacity-90 disabled:opacity-50 text-xs font-semibold text-[var(--status-warning-fg)] cursor-pointer whitespace-nowrap"
                >
                  <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'অনুমোদিত শাটডাউন চালান' : 'Execute Approved Shutdown'}</span>
                </button>
                <button
                  type="button"
                  disabled={!isPlatformAdmin}
                  onClick={() => handleExecuteGlobal(true, true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'জরুরি ব্রেক-গ্লাস শাটডাউন' : 'Break-Glass Immediate Stop'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!isPlatformAdmin || !approvalIdInput.trim()}
                onClick={() => handleExecuteGlobal(false, false)}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--status-success)] hover:opacity-90 disabled:opacity-50 text-xs font-semibold text-[var(--status-success-fg)] cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'অনুমোদিত পুনরায় চালু' : 'Execute Approved Reactivation'}</span>
              </button>
            )}
          </div>

          {ksData?.state.global.retrospectiveReviewPending && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-amber-800 dark:text-amber-200">
                {bn
                  ? 'ব্রেক-গ্লাস পরবর্তী স্বাধীন পর্যালোচনা বকেয়া'
                  : 'Independent Post-Break-Glass Review Pending'}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={retroNotes}
                  onChange={(e) => setRetroNotes(e.target.value)}
                  placeholder="Independent auditor / peer review findings (min 10 chars)..."
                  className="flex-1 min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={retroNotes.trim().length < 10}
                  onClick={() => void handleRetroReview()}
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-md bg-[var(--status-warning)] hover:opacity-90 disabled:opacity-50 text-xs font-semibold text-[var(--status-warning-fg)] cursor-pointer whitespace-nowrap"
                >
                  {bn ? 'পর্যালোচনা নথিভুক্ত করুন' : 'Record Independent Review'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Deterministic Continuity Policy Card */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-primary)]">
            <GlobeLock className="h-4 w-4 text-blue-500 shrink-0" aria-hidden="true" />
            <span>{bn ? 'ডিটারমিনিস্টিক ফলব্যাক ও ইগ্রেস' : 'Deterministic Continuity & Egress'}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-y border-[var(--border-subtle)]">
            <span className="text-[var(--text-secondary)]">External AI Egress</span>
            <span className={`font-mono font-semibold ${egressDisabled ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {egressDisabled ? 'BLOCKED' : 'POLICY-GATED'}
            </span>
          </div>
          <ul className="space-y-1.5 text-[var(--text-secondary)] leading-relaxed list-disc pl-4">
            <li>Signature & Sigma deterministic detection continues uninterrupted</li>
            <li>OCSF alert ingestion and WORM forensic custody remain active</li>
            <li>Human-led SOC investigation continues without AI dependency</li>
          </ul>
          <p className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
            Deterministic fallback never claims equivalence to AI synthesis. Active AI jobs:{' '}
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {ksData?.activeJobsCount ?? 0}
            </span>
          </p>
        </div>
      </div>

      {/* Level 2 (Model Isolation) & Level 3 (Feature Isolation) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-blue-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'লেভেল ২ — মডেল আইসোলেশন' : 'Level 2 — Per-Model Isolation'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              aria-label="Target model identifier"
              placeholder="Model ID (e.g., gemini-2.5-flash)"
              className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={altModelName}
              onChange={(e) => setAltModelName(e.target.value)}
              aria-label="Approved alternative model"
              placeholder="Approved alternative (optional)"
              className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
            />
          </div>
          <input
            type="text"
            value={modelReason}
            onChange={(e) => setModelReason(e.target.value)}
            aria-label="Model isolation reason"
            placeholder="Operational justification for model isolation..."
            className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canGovernModels}
              onClick={() => void handleToggleModel(true)}
              className="px-3.5 py-2 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              {bn ? 'মডেল বিচ্ছিন্ন করুন' : 'Isolate Model'}
            </button>
            <button
              type="button"
              disabled={!canGovernModels}
              onClick={() => void handleToggleModel(false)}
              className="px-3.5 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] hover:bg-[var(--surface)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              {bn ? 'মডেল পুনরায় চালু' : 'Re-Enable Model'}
            </button>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {Object.entries(ksData?.state.models ?? {}).length === 0 ? (
              <div className="py-2 text-[var(--text-muted)]">
                {bn ? 'কোনো মডেল বর্তমানে বিচ্ছিন্ন নয়।' : 'No models currently isolated.'}
              </div>
            ) : (
              Object.entries(ksData?.state.models ?? {}).map(([key, entry]) => (
                <div key={key} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[var(--text-primary)]">{key}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{entry.reason}</div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      entry.disabled ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {entry.disabled ? 'ISOLATED' : 'ENABLED'}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'লেভেল ৩ — ফিচার-ভিত্তিক আইসোলেশন' : 'Level 3 — Per-Feature AI Isolation'}
            </h2>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {FEATURE_LIST.map((feat) => {
              const entry = ksData?.state.features?.[feat.key];
              const isDisabled = Boolean(entry?.disabled);
              return (
                <div key={feat.key} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--text-primary)] truncate">
                      {bn ? feat.bn : feat.en}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--text-muted)]">{feat.key}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!canGovernModels}
                    onClick={() => void handleToggleFeature(feat.key, !isDisabled)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                      isDisabled
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:bg-[var(--surface)]'
                    }`}
                  >
                    {isDisabled
                      ? bn
                        ? 'বিচ্ছিন্ন · চালু করুন'
                        : 'Disabled · Restore'
                      : bn
                        ? 'সক্রিয় · বন্ধ করুন'
                        : 'Active · Isolate'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Dual-Control Critical Action Queue */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'ক্রিটিক্যাল অ্যাকশন ডুয়াল-কন্ট্রোল অনুমোদন কিউ' : 'Critical Action Dual-Control Approval Queue'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'অনুরোধকারী নিজে অনুমোদন করতে পারবেন না। প্রতিটি অনুমোদন নির্দিষ্ট পেলোড হ্যাশ ও কনফিগারেশন ভার্সনের সাথে আবদ্ধ।'
                : 'Separation of duties enforced server-side. Every approval is cryptographically bound to target, scope, configVersion, and payload SHA-256.'}
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {proposalChainValid ? 'Ledger Integrity: VERIFIED' : 'Ledger Integrity: WARNING'}
          </span>
        </div>

        <input
          type="text"
          value={decisionNote}
          onChange={(e) => setDecisionNote(e.target.value)}
          placeholder={bn ? 'অনুমোদন/প্রত্যাখ্যানের মন্তব্য লিখুন...' : 'Enter independent reviewer notes before approving/rejecting...'}
          className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th scope="col" className="py-2 pr-3 font-medium">ID</th>
                <th scope="col" className="py-2 pr-3 font-medium">Action</th>
                <th scope="col" className="py-2 pr-3 font-medium">Target / Version</th>
                <th scope="col" className="py-2 pr-3 font-medium">Requester</th>
                <th scope="col" className="py-2 pr-3 font-medium">Status</th>
                <th scope="col" className="py-2 text-right font-medium">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {proposals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-5 text-center text-[var(--text-muted)]">
                    {bn ? 'কোনো ক্রিটিক্যাল অ্যাকশন প্রস্তাব নেই।' : 'No critical action proposals recorded yet.'}
                  </td>
                </tr>
              ) : (
                proposals.slice(0, 12).map((prop) => {
                  const isOwnRequest = prop.requesterUid === currentUid;
                  return (
                    <tr key={prop.id} className="hover:bg-[var(--surface-secondary)]/50">
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--text-primary)]">{prop.id}</td>
                      <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">{prop.actionType}</td>
                      <td className="py-2.5 pr-3 font-mono text-[var(--text-secondary)]">
                        {prop.targetResource} · v{prop.configVersion}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[var(--text-secondary)]">{prop.requesterUid}</td>
                      <td className="py-2.5 pr-3 font-mono text-[var(--text-primary)]">{prop.status}</td>
                      <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                        {prop.status === 'PENDING_APPROVAL' ? (
                          <>
                            <button
                              type="button"
                              disabled={!canGovernModels || isOwnRequest}
                              title={isOwnRequest ? 'Requester cannot approve own proposal' : 'Approve'}
                              onClick={() => handleDecideProposal(prop.id, 'APPROVE')}
                              className="inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1 rounded bg-[var(--status-success)] hover:opacity-90 disabled:opacity-40 text-[var(--status-success-fg)] font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              disabled={!canGovernModels || isOwnRequest}
                              onClick={() => handleDecideProposal(prop.id, 'REJECT')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-semibold cursor-pointer"
                            >
                              <XCircle className="h-3 w-3" aria-hidden="true" />
                              <span>Reject</span>
                            </button>
                          </>
                        ) : prop.status === 'APPROVED' ? (
                          <button
                            type="button"
                            onClick={() => setApprovalIdInput(prop.id)}
                            className="px-2.5 py-1 rounded border border-blue-500/40 text-blue-600 dark:text-blue-300 font-mono cursor-pointer"
                          >
                            Use ID
                          </button>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <GovernancePolicyRiskPanel
        bn={bn}
        tenantId={tenantId || ''}
        operatorEmail={operatorEmail}
        operatorUid={currentUid}
      />

      {/* Assigned-Portal & Module Access Governance */}
      <section
        aria-labelledby="portal-assignment-governance-heading"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-blue-500 shrink-0" aria-hidden="true" />
              <h2
                id="portal-assignment-governance-heading"
                className="text-sm font-semibold text-[var(--text-primary)]"
              >
                {bn
                  ? 'নির্ধারিত-পোর্টাল ও মডিউল অ্যাক্সেস গভর্নেন্স (Assigned-Portal-Only)'
                  : 'Assigned-Portal & Module Access Governance'}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'অপারেটরদের শুধুমাত্র অনুমোদিত পোর্টাল ও মডিউলে সীমাবদ্ধ রাখুন। প্রতিটি পরিবর্তন MFA স্টেপ-আপ ও WORM অডিট চেইনের মাধ্যমে যাচাই করা হয়।'
                : 'Explicitly bind operators to authorized portals and granular modules with optional temporary TTL expiry, emergency ticket tracking, and immediate session revocation.'}
            </p>
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            {isPlatformAdmin
              ? bn
                ? 'প্ল্যাটফর্ম সুপার-অ্যাডমিন অনুমোদিত'
                : 'PLATFORM_SUPER_ADMIN MFA Gated'
              : bn
                ? 'শুধুমাত্র পর্যবেক্ষণ (অ্যাডমিন অনুমোদন প্রয়োজন)'
                : 'Admin Privileges Required to Modify'}
          </span>
        </div>

        {paLoadError && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
          >
            {bn
              ? `পোর্টাল অ্যাসাইনমেন্ট লোড করতে ব্যর্থ: ${paLoadError}`
              : `Failed to load portal assignments: ${paLoadError}`}
          </div>
        )}

        {paAssignmentsSummary && (
          <div
            aria-label={bn ? 'পোর্টাল অ্যাসাইনমেন্ট সংক্ষিপ্ত পরিসংখ্যান' : 'Portal Assignment Posture Summary'}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs"
          >
            {[
              { label: bn ? 'সক্রিয়' : 'Active', value: paAssignmentsSummary.active, tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: bn ? '২৪ঘ. মেয়াদোত্তীর্ণ' : 'Expiring < 24h', value: paAssignmentsSummary.expiringSoon24h, tone: 'text-amber-600 dark:text-amber-400' },
              { label: bn ? 'মেয়াদোত্তীর্ণ' : 'Expired', value: paAssignmentsSummary.expired, tone: 'text-[var(--text-secondary)]' },
              { label: bn ? 'বাতিল' : 'Revoked', value: paAssignmentsSummary.revoked, tone: 'text-red-600 dark:text-red-400' },
              { label: bn ? 'ইমার্জেন্সি' : 'Emergency', value: paAssignmentsSummary.emergency, tone: 'text-amber-700 dark:text-amber-300' },
              { label: bn ? '৪০৩ অস্বীকার' : '403 Denials', value: paAssignmentsSummary.denialEvents, tone: 'text-red-600 dark:text-red-400' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/60 px-3 py-2.5"
              >
                <div className="text-[11px] text-[var(--text-muted)]">{stat.label}</div>
                <div className={`text-lg font-semibold font-mono tabular-nums ${stat.tone}`}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Portal Assignment Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/50 p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <UserPlus className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
              <span>{bn ? 'পোর্টাল ও মডিউল নির্ধারণ করুন' : 'Assign Portal & Module Scope'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="pa-target-uid" className="block font-medium text-[var(--text-primary)]">
                  {bn ? 'টার্গেট অপারেটর UID' : 'Target Operator UID'}
                </label>
                <input
                  id="pa-target-uid"
                  type="text"
                  value={paTargetUid}
                  onChange={(e) => setPaTargetUid(e.target.value)}
                  placeholder="uid-soc-analyst-01"
                  className="w-full min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pa-tenant-id" className="block font-medium text-[var(--text-primary)]">
                  {bn ? 'টেন্যান্ট স্কোপ (বা *)' : 'Tenant Scope (or *)'}
                </label>
                <input
                  id="pa-tenant-id"
                  type="text"
                  value={paTenantId}
                  onChange={(e) => setPaTenantId(e.target.value)}
                  placeholder={bn ? 'tenant-id বা *' : 'tenant-id or *'}
                  className="w-full min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="pa-portal-id" className="block font-medium text-[var(--text-primary)]">
                  {bn ? 'লক্ষ্য পোর্টাল' : 'Target Portal'}
                </label>
                <select
                  id="pa-portal-id"
                  value={paPortalId}
                  onChange={(e) => handlePortalSelectionChange(e.target.value as PortalId)}
                  className="w-full min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  {ALL_PORTAL_IDS.map((pid) => (
                    <option key={pid} value={pid}>
                      {bn ? PORTAL_DISPLAY_NAMES[pid].bn : PORTAL_DISPLAY_NAMES[pid].en} ({pid})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="pa-scope-type" className="block font-medium text-[var(--text-primary)]">
                  {bn ? 'অ্যাক্সেস ধরন' : 'Assignment Scope'}
                </label>
                <select
                  id="pa-scope-type"
                  value={paScopeType}
                  onChange={(e) =>
                    setPaScopeType(e.target.value as 'STANDARD' | 'TEMPORARY' | 'EMERGENCY')
                  }
                  className="w-full min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="STANDARD">STANDARD (Persistent)</option>
                  <option value="TEMPORARY">TEMPORARY (Time-Bound TTL)</option>
                  <option value="EMERGENCY">EMERGENCY (Ticket + SoD)</option>
                </select>
              </div>
            </div>

            {paScopeType !== 'STANDARD' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="pa-ttl" className="block font-medium text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-amber-500" aria-hidden="true" />
                      {bn ? 'মেয়াদ (মিনিট, ১৫–৪৩২০০)' : 'TTL Minutes (15–43200)'}
                    </span>
                  </label>
                  <input
                    id="pa-ttl"
                    type="number"
                    min={15}
                    max={43200}
                    value={paTtlMinutes}
                    onChange={(e) => setPaTtlMinutes(Number(e.target.value) || 60)}
                    className="w-full min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                  />
                </div>
                {paScopeType === 'EMERGENCY' && (
                  <div className="space-y-1">
                    <label htmlFor="pa-ticket" className="block font-medium text-[var(--text-primary)]">
                      {bn ? 'ইনসিডেন্ট টিকিট রেফ' : 'Incident Ticket Ref'}
                    </label>
                    <input
                      id="pa-ticket"
                      type="text"
                      value={paIncidentTicketRef}
                      onChange={(e) => setPaIncidentTicketRef(e.target.value)}
                      placeholder="INC-2026-0842"
                      className="w-full min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="pa-reason" className="block font-medium text-[var(--text-primary)]">
                {bn ? 'অ্যাসাইনমেন্টের কারণ (ন্যূনতম ৬ অক্ষর)' : 'Audit Justification (min 6 chars)'}
              </label>
              <input
                id="pa-reason"
                type="text"
                value={paReason}
                onChange={(e) => setPaReason(e.target.value)}
                placeholder="Authorized SOC Tier-2 analyst shift assignment..."
                className="w-full min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>

            <button
              type="button"
              disabled={!isPlatformAdmin}
              onClick={handleAssignPortalAccess}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {bn
                  ? `MFA সহ '${paPortalId}' পোর্টাল অ্যাক্সেস নির্ধারণ করুন`
                  : `Authorize '${paPortalId}' Portal Access (MFA)`}
              </span>
            </button>
          </div>

          {/* Granular Module Selector */}
          <div className="lg:col-span-7 space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/50 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {bn
                    ? `${PORTAL_DISPLAY_NAMES[paPortalId].bn} — অনুমোদিত মডিউল (${paSelectedModules.length}/${PORTAL_OWNED_MODULES[paPortalId].length})`
                    : `${PORTAL_DISPLAY_NAMES[paPortalId].en} — Authorized Modules (${paSelectedModules.length}/${PORTAL_OWNED_MODULES[paPortalId].length})`}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {bn
                    ? 'ব্যবহারকারী শুধুমাত্র নির্বাচিত মডিউলগুলো দেখতে ও API কল করতে পারবেন।'
                    : 'Only checked modules are exposed in navigation and permitted by backend authorization.'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPaSelectedModules([...PORTAL_OWNED_MODULES[paPortalId]])}
                  className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  {bn ? 'সব নির্বাচন' : 'Select All'}
                </button>
                <button
                  type="button"
                  onClick={() => setPaSelectedModules([])}
                  className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  {bn ? 'পরিষ্কার করুন' : 'Clear'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
              {PORTAL_OWNED_MODULES[paPortalId].map((modKey) => {
                const checked = paSelectedModules.includes(modKey);
                return (
                  <label
                    key={modKey}
                    className={`flex items-center gap-2 rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${
                      checked
                        ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/10 text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePortalModule(modKey)}
                      className="h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
                    />
                    <span className="font-mono text-[11px] truncate" title={modKey}>
                      {modKey}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active & Historical Portal Assignments Table */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <span>{bn ? 'পোর্টাল অ্যাসাইনমেন্ট লেজার' : 'Portal Assignment Ledger'}</span>
              <span className="font-mono text-[11px] font-normal text-[var(--text-muted)] tabular-nums">
                ({portalAssignments.length})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={paFilterUid}
                onChange={(e) => setPaFilterUid(e.target.value)}
                aria-label="Filter assignments by UID"
                placeholder={bn ? 'UID দিয়ে ফিল্টার...' : 'Filter by UID...'}
                className="min-h-[32px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)]"
              />
              <select
                value={paFilterPortal}
                onChange={(e) => setPaFilterPortal(e.target.value as 'all' | PortalId)}
                aria-label="Filter assignments by portal"
                className="min-h-[32px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs text-[var(--text-primary)]"
              >
                <option value="all">{bn ? 'সব পোর্টাল' : 'All Portals'}</option>
                {ALL_PORTAL_IDS.map((pid) => (
                  <option key={pid} value={pid}>
                    {pid}
                  </option>
                ))}
              </select>
              <select
                value={paFilterStatus}
                onChange={(e) =>
                  setPaFilterStatus(e.target.value as 'all' | 'ACTIVE' | 'EXPIRED' | 'REVOKED')
                }
                aria-label="Filter assignments by status"
                className="min-h-[32px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs text-[var(--text-primary)]"
              >
                <option value="all">{bn ? 'সব স্ট্যাটাস' : 'All Statuses'}</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="REVOKED">REVOKED</option>
              </select>
              <select
                value={paFilterScope}
                onChange={(e) =>
                  setPaFilterScope(e.target.value as 'all' | 'STANDARD' | 'TEMPORARY' | 'EMERGENCY')
                }
                aria-label="Filter assignments by scope"
                className="min-h-[32px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs text-[var(--text-primary)]"
              >
                <option value="all">{bn ? 'সব স্কোপ' : 'All Scopes'}</option>
                <option value="STANDARD">STANDARD</option>
                <option value="TEMPORARY">TEMPORARY</option>
                <option value="EMERGENCY">EMERGENCY</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={paCrossTenantScope}
                  onChange={(e) => setPaCrossTenantScope(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[var(--accent-primary)]"
                />
                <span>{bn ? 'সব এজেন্সি' : 'All Agencies'}</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
            <input
              type="text"
              value={paRevokeReason}
              onChange={(e) => setPaRevokeReason(e.target.value)}
              aria-label="Revocation or renewal reason"
              placeholder={bn ? 'বাতিল/নবায়নের কারণ (৬+ অক্ষর)...' : 'Revoke/renew reason (6+ chars)...'}
              className="min-h-[32px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
            />
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <span>{bn ? 'নবায়ন TTL:' : 'Renew TTL:'}</span>
              <input
                type="number"
                min={15}
                max={43200}
                value={paRenewTtlMinutes}
                onChange={(e) => setPaRenewTtlMinutes(Number(e.target.value) || 60)}
                aria-label="Renewal TTL minutes"
                className="w-20 min-h-[32px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs text-[var(--text-primary)] tabular-nums"
              />
              <span>m</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={paRevokeSessions}
                onChange={(e) => setPaRevokeSessions(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-red-600"
              />
              <span>{bn ? 'সক্রিয় সেশনও বাতিল করুন' : 'Revoke active sessions'}</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th scope="col" className="py-2 pr-3 font-medium">Operator UID</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Portal</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Tenant</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Scope / Expiry</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Modules</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Status</th>
                  <th scope="col" className="py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {portalAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-5 text-center text-[var(--text-muted)]">
                      {paLoadError
                        ? bn
                          ? 'অনুমতি বা নেটওয়ার্ক ত্রুটির কারণে অ্যাসাইনমেন্ট দেখানো যাচ্ছে না।'
                          : 'Assignments unavailable due to an API error above.'
                        : bn
                          ? 'কোনো সুস্পষ্ট পোর্টাল অ্যাসাইনমেন্ট নথিভুক্ত হয়নি।'
                          : 'No explicit portal assignment overrides match the current filters.'}
                    </td>
                  </tr>
                ) : (
                  (paShowAllAssignments ? portalAssignments : portalAssignments.slice(0, 50)).map((item) => (
                    <tr key={item.id} className="hover:bg-[var(--surface-secondary)]/50">
                      <td className="py-2.5 pr-3 align-top">
                        <div className="font-mono text-[var(--text-primary)]">{item.uid}</div>
                        {(item.grantedByUid || item.reason) && (
                          <div className="text-[10px] text-[var(--text-muted)] max-w-[220px] truncate" title={item.reason || ''}>
                            {item.grantedByUid ? `by ${item.grantedByUid}` : ''}
                            {item.grantedByUid && item.reason ? ' · ' : ''}
                            {item.reason || ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 align-top font-mono font-semibold text-[var(--text-primary)]">
                        {item.portalId}
                      </td>
                      <td className="py-2.5 pr-3 align-top font-mono text-[var(--text-secondary)]">{item.tenantId}</td>
                      <td className="py-2.5 pr-3 align-top font-mono text-[var(--text-secondary)]">
                        <div>{item.scopeType}</div>
                        {item.incidentTicketRef && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400">
                            ref {item.incidentTicketRef}
                          </div>
                        )}
                        {item.expiresAtIso && (
                          <div className="text-[10px] text-[var(--text-muted)]">
                            exp {item.expiresAtIso.slice(0, 16).replace('T', ' ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 align-top text-[11px] text-[var(--text-secondary)] max-w-xs truncate" title={item.authorizedModules.join(', ')}>
                        {item.authorizedModules.length} ({item.authorizedModules.slice(0, 3).join(', ')}
                        {item.authorizedModules.length > 3 ? '…' : ''})
                      </td>
                      <td className="py-2.5 pr-3 align-top font-mono">
                        <span
                          className={
                            item.status === 'ACTIVE'
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : item.status === 'EXPIRED'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-red-500'
                          }
                        >
                          {item.status}
                        </span>
                        {item.revokedByUid && (
                          <div className="text-[10px] text-[var(--text-muted)]">
                            rev by {item.revokedByUid}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 align-top text-right whitespace-nowrap space-x-1.5">
                        {item.scopeType !== 'STANDARD' && item.status !== 'REVOKED' && (
                          <button
                            type="button"
                            disabled={!isPlatformAdmin}
                            onClick={() => handleRenewPortalAssignment(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)] hover:bg-[var(--accent-primary)]/20 disabled:opacity-40 text-[var(--text-primary)] font-semibold cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            <span>{bn ? 'নবায়ন' : 'Renew'}</span>
                          </button>
                        )}
                        {item.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            disabled={!isPlatformAdmin}
                            onClick={() => handleRevokePortalAssignment(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-semibold cursor-pointer"
                          >
                            <Ban className="h-3 w-3" aria-hidden="true" />
                            <span>{bn ? 'বাতিল' : 'Revoke'}</span>
                          </button>
                        ) : item.scopeType === 'STANDARD' || item.status === 'REVOKED' ? (
                          <span className="text-[var(--text-muted)]">—</span>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {portalAssignments.length > 50 && (
            <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
              <span className="tabular-nums">
                {paShowAllAssignments
                  ? bn
                    ? `মোট ${portalAssignments.length}টির সবগুলো দেখানো হচ্ছে`
                    : `Showing all ${portalAssignments.length} assignments`
                  : bn
                    ? `${portalAssignments.length}টির মধ্যে ৫০টি দেখানো হচ্ছে`
                    : `Showing 50 of ${portalAssignments.length} assignments`}
              </span>
              <button
                type="button"
                onClick={() => setPaShowAllAssignments((prev) => !prev)}
                className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] font-medium cursor-pointer"
              >
                {paShowAllAssignments
                  ? bn
                    ? 'সংক্ষিপ্ত করুন'
                    : 'Show First 50'
                  : bn
                    ? 'সবগুলো দেখান'
                    : 'Show All'}
              </button>
            </div>
          )}
        </div>

        {/* Portal Authorization Failure & Assignment Audit Stream */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-[var(--text-primary)]">
              {bn ? 'পোর্টাল অ্যাক্সেস অস্বীকার ও পরিবর্তন অডিট' : 'Portal Authorization Denials & Assignment Audit'}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaAuditFilter('all')}
                className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                  paAuditFilter === 'all'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                }`}
              >
                {bn ? 'সব ইভেন্ট' : 'All Portal Events'}
              </button>
              <button
                type="button"
                onClick={() => setPaAuditFilter('denials')}
                className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                  paAuditFilter === 'denials'
                    ? 'border-red-500 bg-red-500/15 text-red-600 dark:text-red-300'
                    : 'border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                }`}
              >
                {bn ? 'অ্যাক্সেস অস্বীকার (403)' : 'Denials Only (403)'}
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] text-xs max-h-56 overflow-y-auto rounded-lg border border-[var(--border-subtle)] px-3">
            {portalAuditEvents
              .filter((ev) =>
                paAuditFilter === 'denials'
                  ? ev.eventType === 'PORTAL_ACCESS_DENIED' || ev.eventType === 'TENANT_ACCESS_DENIED'
                  : true,
              )
              .slice(0, 20)
              .map((ev) => (
                <div key={ev.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className={`font-mono text-[11px] font-semibold mr-2 ${
                        ev.eventType.endsWith('_DENIED')
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {ev.eventType}
                    </span>
                    <span className="text-[var(--text-secondary)]">{ev.detail}</span>
                  </div>
                  <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                    {ev.actorUid} → {ev.targetUid} · {ev.timestampIso.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
              ))}
            {portalAuditEvents.length === 0 && (
              <div className="py-4 text-center text-[var(--text-muted)]">
                {bn ? 'কোনো পোর্টাল অডিট ইভেন্ট নেই।' : 'No portal authorization or assignment events recorded yet.'}
              </div>
            )}
          </div>
        </div>
      </section>

      <ConfirmationDialog
        open={confirmLogoutAllOpen}
        destructive
        title={bn ? 'সব ডিভাইস থেকে গ্লোবাল লগআউট নিশ্চিত করুন' : 'Confirm Global Sign Out From All Devices'}
        description={
          bn
            ? 'এটি অবিলম্বে সকল সক্রিয় ব্রাউজার ও ডিভাইসের সেশন এবং রিফ্রেশ টোকেন সার্ভারে বাতিল করবে।'
            : 'This immediately invalidates all active sessions and revokes refresh tokens across every browser and device.'
        }
        confirmLabel={bn ? 'সব ডিভাইস লগআউট' : 'Revoke All Devices'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        onCancel={() => setConfirmLogoutAllOpen(false)}
        onConfirm={() => {
          setConfirmLogoutAllOpen(false);
          void signOutAllDevices('Administrator initiated global session logout');
        }}
      />

      <ReauthenticationDialog
        open={reauthModal.open}
        actionLabel={reauthModal.actionLabel}
        actionScope={reauthModal.actionScope}
        operatorEmail={operatorEmail}
        bn={bn}
        onClose={() => setReauthModal((prev) => ({ ...prev, open: false }))}
        onVerified={reauthModal.onVerified}
      />
    </div>
  );
};
