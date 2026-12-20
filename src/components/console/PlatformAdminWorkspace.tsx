import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Cpu,
  GlobeLock,
  KeyRound,
  LogOut,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  XCircle,
} from 'lucide-react';
import { authFetch, signOutAllDevices } from '../../lib/firebase';
import type { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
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
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [globalReason, setGlobalReason] = useState('');
  const [approvalIdInput, setApprovalIdInput] = useState('');
  const [modelName, setModelName] = useState('gemini-2.5-flash');
  const [altModelName, setAltModelName] = useState('ollama:llama3.1:8b-instruct-q4_K_M');
  const [modelReason, setModelReason] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [retroNotes, setRetroNotes] = useState('');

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
      const [ksResp, caResp] = await Promise.all([
        authFetch('/api/v1/ai/kill-switch/status'),
        authFetch('/api/v1/critical-actions'),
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
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to load platform administration state.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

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
            onClick={() => void signOutAllDevices('Administrator initiated global session logout')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-red-500/40 bg-red-500/10 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'সব ডিভাইস থেকে লগআউট' : 'Logout All Devices'}</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] cursor-pointer whitespace-nowrap"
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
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
                  className="px-3.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold cursor-pointer"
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
        tenantId={tenantId || 'tenant-bd-sovereign-pilot'}
        operatorEmail={operatorEmail}
        operatorUid={currentUid}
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
