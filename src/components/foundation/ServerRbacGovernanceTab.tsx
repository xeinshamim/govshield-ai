import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  decideServerRoleRequest,
  DEFAULT_PILOT_TENANT_ID,
  fetchServerRoleGovernance,
  grantServerRole,
  issueServerBreakGlass,
  listServerRoleRequests,
  reviewServerBreakGlass,
  revokeServerBreakGlass,
  revokeServerRole,
  ServerBreakGlassGrantRecord,
  ServerGovernanceSnapshot,
  ServerRole,
  ServerRoleBindingRecord,
  ServerRoleRequestRecord,
  submitServerRoleRequest,
  TenantRecord,
  TenantRole,
} from '../../lib/foundationStore';
import { LoadingSkeleton, WorkflowGuidanceBanner } from '../ui/PlatformPrimitives';

const ASSIGNABLE_ROLES: TenantRole[] = [
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
  'SOC_ANALYST',
  'DETECTION_ENGINEER',
  'FORENSIC_INVESTIGATOR',
  'AUDITOR',
  'CISO_VIEWER',
  'READ_ONLY',
];

const TENANT_ID_PATTERN = /^(\*|[a-zA-Z0-9_-]+)$/;

interface ServerRbacGovernanceTabProps {
  locale: 'bn' | 'en';
  currentUid: string;
  currentEmail: string;
  isPlatformAdmin: boolean;
  currentRoles: string[];
  roleSource?: string;
  mfaVerified?: boolean;
  tenants: TenantRecord[];
  activeTenantId: string;
  onRefreshFoundation: () => Promise<void>;
}

export const ServerRbacGovernanceTab: React.FC<ServerRbacGovernanceTabProps> = ({
  locale,
  currentUid,
  currentEmail,
  isPlatformAdmin,
  currentRoles,
  roleSource,
  mfaVerified,
  tenants,
  activeTenantId,
  onRefreshFoundation,
}) => {
  const bn = locale === 'bn';

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const [roleRequests, setRoleRequests] = useState<ServerRoleRequestRecord[]>([]);
  const [governance, setGovernance] = useState<ServerGovernanceSnapshot | null>(null);
  const [requestFilter, setRequestFilter] = useState<'ALL' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'>('ALL');

  // Optional in-memory MFA step-up assertion (never persisted to browser storage)
  const [mfaAssertion, setMfaAssertion] = useState('');

  // Form: Submit Role Request
  const defaultTenantChoice = activeTenantId || tenants[0]?.tenantId || DEFAULT_PILOT_TENANT_ID;
  const [reqTargetUid, setReqTargetUid] = useState(currentUid);
  const [reqTenantChoice, setReqTenantChoice] = useState(defaultTenantChoice);
  const [reqCustomTenant, setReqCustomTenant] = useState('');
  const [reqRoles, setReqRoles] = useState<ServerRole[]>(['SOC_ANALYST']);
  const [reqJustification, setReqJustification] = useState('');
  const [reqMfaRequired, setReqMfaRequired] = useState(true);

  // Per-request approval review notes
  const [decisionNotesMap, setDecisionNotesMap] = useState<Record<string, string>>({});

  // Form: Direct Admin Grant
  const [grantTargetUid, setGrantTargetUid] = useState('');
  const [grantTenantChoice, setGrantTenantChoice] = useState(defaultTenantChoice);
  const [grantCustomTenant, setGrantCustomTenant] = useState('');
  const [grantRoles, setGrantRoles] = useState<ServerRole[]>(['SOC_ANALYST']);
  const [grantReason, setGrantReason] = useState('');
  const [grantMfaRequired, setGrantMfaRequired] = useState(true);

  // Inline Revoke Binding state
  const [revokingBindingId, setRevokingBindingId] = useState<string | null>(null);
  const [revokeBindingReason, setRevokeBindingReason] = useState('');

  // Form: Break-Glass
  const [bgTargetUid, setBgTargetUid] = useState('');
  const [bgTenantChoice, setBgTenantChoice] = useState(defaultTenantChoice);
  const [bgCustomTenant, setBgCustomTenant] = useState('');
  const [bgRoles, setBgRoles] = useState<ServerRole[]>(['SOC_MANAGER']);
  const [bgTicketRef, setBgTicketRef] = useState('');
  const [bgTtlMinutes, setBgTtlMinutes] = useState(60);
  const [bgReason, setBgReason] = useState('');

  // Inline Break-Glass Revoke / Review
  const [revokingBgId, setRevokingBgId] = useState<string | null>(null);
  const [revokeBgReason, setRevokeBgReason] = useState('');
  const [reviewingBgId, setReviewingBgId] = useState<string | null>(null);
  const [reviewBgNotes, setReviewBgNotes] = useState('');

  const tenantOptions = useMemo(() => {
    const map = new Map<string, string>();
    map.set('*', bn ? '* (সব টেন্যান্ট / প্ল্যাটফর্ম-ব্যাপী)' : '* (All Tenants / Platform-wide)');
    for (const t of tenants) {
      map.set(t.tenantId, `${t.slug} (${t.tenantId})`);
    }
    if (!map.has(DEFAULT_PILOT_TENANT_ID)) {
      map.set(DEFAULT_PILOT_TENANT_ID, `bd-sovereign-pilot (${DEFAULT_PILOT_TENANT_ID})`);
    }
    return Array.from(map.entries());
  }, [tenants, bn]);

  const loadGovernanceData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [requestsRes, adminSnap] = await Promise.all([
        listServerRoleRequests(),
        isPlatformAdmin ? fetchServerRoleGovernance().catch(() => null) : Promise.resolve(null),
      ]);
      setRoleRequests(requestsRes);
      setGovernance(adminSnap);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load server RBAC governance state.');
    } finally {
      setLoading(false);
    }
  }, [isPlatformAdmin]);

  useEffect(() => {
    void loadGovernanceData();
  }, [loadGovernanceData]);

  useEffect(() => {
    if (currentUid && !reqTargetUid) {
      setReqTargetUid(currentUid);
    }
  }, [currentUid, reqTargetUid]);

  const resolveTenantValue = (choice: string, custom: string): string =>
    choice === '__CUSTOM__' ? custom.trim() : choice.trim();

  const toggleRoleInList = (
    role: ServerRole,
    list: ServerRole[],
    setList: React.Dispatch<React.SetStateAction<ServerRole[]>>,
    maxCount: number,
  ) => {
    if (list.includes(role)) {
      setList(list.filter((r) => r !== role));
      return;
    }
    if (list.length >= maxCount) return;
    setList([...list, role]);
  };

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(currentUid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      setErrorMsg(bn ? 'ক্লিপবোর্ডে কপি করা যায়নি।' : 'Clipboard copy blocked by browser.');
    }
  };

  const handleSubmitRoleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const targetUid = reqTargetUid.trim();
    const tenantId = resolveTenantValue(reqTenantChoice, reqCustomTenant);
    const justification = reqJustification.trim();

    if (!targetUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) {
      setErrorMsg(bn ? 'সঠিক Target UID লিখুন।' : 'Provide a valid Target UID (alphanumeric, _ or -).');
      return;
    }
    if (!tenantId || !TENANT_ID_PATTERN.test(tenantId)) {
      setErrorMsg(bn ? 'সঠিক Tenant ID বা * নির্বাচন করুন।' : 'Provide a valid Tenant ID or *.');
      return;
    }
    if (reqRoles.length === 0) {
      setErrorMsg(bn ? 'অন্তত একটি রোল নির্বাচন করুন।' : 'Select at least one role.');
      return;
    }
    if (justification.length < 6) {
      setErrorMsg(bn ? 'কমপক্ষে ৬ অক্ষরের যৌক্তিকতা লিখুন।' : 'Justification must be at least 6 characters.');
      return;
    }

    setBusyKey('submit_request');
    try {
      const created = await submitServerRoleRequest({
        targetUid,
        tenantId,
        roles: reqRoles,
        justification,
        mfaRequired: reqMfaRequired,
      });
      setReqJustification('');
      setSuccessMsg(
        bn
          ? `রোল রিকোয়েস্ট ${created.id} জমা হয়েছে (PENDING_APPROVAL)। ফোর-আইজ অনুমোদনের জন্য অপেক্ষমাণ।`
          : `Role request ${created.id} submitted as PENDING_APPROVAL for four-eyes admin review.`,
      );
      await loadGovernanceData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Role request submission failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDecideRequest = async (req: ServerRoleRequestRecord, decision: 'APPROVE' | 'REJECT') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const notes = (decisionNotesMap[req.id] || '').trim();
    if (notes.length < 6) {
      setErrorMsg(
        bn
          ? 'অনুমোদন বা প্রত্যাখ্যানের জন্য কমপক্ষে ৬ অক্ষরের রিভিউ নোট লিখুন।'
          : 'Enter review notes (minimum 6 characters) before deciding this request.',
      );
      return;
    }

    setBusyKey(`decide_${req.id}`);
    try {
      const result = await decideServerRoleRequest({
        requestId: req.id,
        decision,
        reviewNotes: notes,
        mfaAssertion,
      });
      setSuccessMsg(
        decision === 'APPROVE'
          ? bn
            ? `রিকোয়েস্ট ${req.id} অনুমোদিত হয়েছে এবং সার্ভার রোল (${result.binding?.id || 'ACTIVE'}) সক্রিয় হয়েছে।`
            : `Request ${req.id} approved and server role binding ${result.binding?.id || ''} activated.`
          : bn
            ? `রিকোয়েস্ট ${req.id} প্রত্যাখ্যান করা হয়েছে।`
            : `Request ${req.id} rejected and audited.`,
      );
      await loadGovernanceData();
      await onRefreshFoundation();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Role request decision failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDirectGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const targetUid = grantTargetUid.trim();
    const tenantId = resolveTenantValue(grantTenantChoice, grantCustomTenant);
    const reason = grantReason.trim();

    if (!targetUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) {
      setErrorMsg(bn ? 'সঠিক Target UID লিখুন।' : 'Enter a valid Target UID.');
      return;
    }
    if (!tenantId || !TENANT_ID_PATTERN.test(tenantId)) {
      setErrorMsg(bn ? 'সঠিক Tenant ID বা * নির্বাচন করুন।' : 'Enter a valid Tenant ID or *.');
      return;
    }
    if (grantRoles.length === 0) {
      setErrorMsg(bn ? 'অন্তত একটি রোল নির্বাচন করুন।' : 'Select at least one role to grant.');
      return;
    }
    if (reason.length < 6) {
      setErrorMsg(bn ? 'কমপক্ষে ৬ অক্ষরের কারণ লিখুন।' : 'Reason must be at least 6 characters.');
      return;
    }

    setBusyKey('direct_grant');
    try {
      const binding = await grantServerRole({
        targetUid,
        tenantId,
        roles: grantRoles,
        reason,
        mfaRequired: grantMfaRequired,
        mfaAssertion,
      });
      setGrantReason('');
      setSuccessMsg(
        bn
          ? `সার্ভার রোল বাইন্ডিং ${binding.id} (${binding.roles.join(', ')}) সক্রিয় করা হয়েছে।`
          : `Server role binding ${binding.id} granted (${binding.roles.join(', ')}).`,
      );
      await loadGovernanceData();
      await onRefreshFoundation();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Direct role grant failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmRevokeBinding = async (binding: ServerRoleBindingRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const reason = revokeBindingReason.trim();
    if (reason.length < 6) {
      setErrorMsg(bn ? 'বাতিলের কারণ কমপক্ষে ৬ অক্ষর হতে হবে।' : 'Revocation reason must be at least 6 characters.');
      return;
    }
    setBusyKey(`revoke_binding_${binding.id}`);
    try {
      await revokeServerRole({
        bindingId: binding.id,
        reason,
        mfaAssertion,
      });
      setRevokingBindingId(null);
      setRevokeBindingReason('');
      setSuccessMsg(bn ? `বাইন্ডিং ${binding.id} বাতিল করা হয়েছে।` : `Role binding ${binding.id} revoked.`);
      await loadGovernanceData();
      await onRefreshFoundation();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Role revocation failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleIssueBreakGlass = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const targetUid = bgTargetUid.trim();
    const tenantId = resolveTenantValue(bgTenantChoice, bgCustomTenant);
    const ticket = bgTicketRef.trim();
    const reason = bgReason.trim();

    if (!targetUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) {
      setErrorMsg(bn ? 'সঠিক Target UID লিখুন।' : 'Enter a valid Target UID.');
      return;
    }
    if (!tenantId || !TENANT_ID_PATTERN.test(tenantId)) {
      setErrorMsg(bn ? 'সঠিক Tenant ID বা * নির্বাচন করুন।' : 'Enter a valid Tenant ID or *.');
      return;
    }
    if (bgRoles.length === 0) {
      setErrorMsg(bn ? 'অন্তত একটি ব্রেক-গ্লাস রোল নির্বাচন করুন।' : 'Select at least one break-glass role.');
      return;
    }
    if (ticket.length < 3) {
      setErrorMsg(bn ? 'কমপক্ষে ৩ অক্ষরের ইনসিডেন্ট টিকিট রেফারেন্স লিখুন।' : 'Incident ticket reference must be at least 3 characters.');
      return;
    }
    if (reason.length < 8) {
      setErrorMsg(bn ? 'ব্রেক-গ্লাসের কারণ কমপক্ষে ৮ অক্ষর হতে হবে।' : 'Break-glass reason must be at least 8 characters.');
      return;
    }
    const clampedTtl = Math.max(15, Math.min(240, Number(bgTtlMinutes) || 60));

    setBusyKey('issue_bg');
    try {
      const grant = await issueServerBreakGlass({
        targetUid,
        tenantId,
        roles: bgRoles,
        reason,
        incidentTicketRef: ticket,
        ttlMinutes: clampedTtl,
        mfaAssertion,
      });
      setBgTicketRef('');
      setBgReason('');
      setSuccessMsg(
        bn
          ? `জরুরি ব্রেক-গ্লাস গ্র্যান্ট ${grant.id} ইস্যু হয়েছে (মেয়াদ ${clampedTtl} মিনিট)।`
          : `Emergency break-glass grant ${grant.id} issued (${clampedTtl} min TTL).`,
      );
      await loadGovernanceData();
      await onRefreshFoundation();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Break-glass issuance rejected.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmRevokeBreakGlass = async (grant: ServerBreakGlassGrantRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const reason = revokeBgReason.trim() || 'Manual break-glass revocation';
    setBusyKey(`revoke_bg_${grant.id}`);
    try {
      await revokeServerBreakGlass({
        grantId: grant.id,
        reason,
        mfaAssertion,
      });
      setRevokingBgId(null);
      setRevokeBgReason('');
      setSuccessMsg(bn ? `ব্রেক-গ্লাস গ্র্যান্ট ${grant.id} বাতিল করা হয়েছে।` : `Break-glass grant ${grant.id} revoked.`);
      await loadGovernanceData();
      await onRefreshFoundation();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Break-glass revocation failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmReviewBreakGlass = async (grant: ServerBreakGlassGrantRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const notes = reviewBgNotes.trim();
    if (notes.length < 8) {
      setErrorMsg(bn ? 'পোস্ট-ইউজ রিভিউ নোট কমপক্ষে ৮ অক্ষর হতে হবে।' : 'Post-use review notes must be 8–500 characters.');
      return;
    }
    setBusyKey(`review_bg_${grant.id}`);
    try {
      await reviewServerBreakGlass({
        grantId: grant.id,
        reviewNotes: notes,
        mfaAssertion,
      });
      setReviewingBgId(null);
      setReviewBgNotes('');
      setSuccessMsg(bn ? `ব্রেক-গ্লাস পোস্ট-ইউজ রিভিউ সম্পন্ন হয়েছে (${grant.id})।` : `Post-use review recorded for ${grant.id}.`);
      await loadGovernanceData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Break-glass review failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const visibleRequests = useMemo(() => {
    if (requestFilter === 'ALL') return roleRequests;
    return roleRequests.filter((r) => r.status === requestFilter);
  }, [roleRequests, requestFilter]);

  const pendingApprovals = useMemo(() => {
    const list = governance?.roleRequests || roleRequests;
    return list.filter((r) => r.status === 'PENDING_APPROVAL');
  }, [governance, roleRequests]);

  return (
    <div className="space-y-6">
      <WorkflowGuidanceBanner
        title={bn ? 'সার্ভার-সাইড RBAC ও ফোর-আইজ অনুমোদন নীতি' : 'Server-Side RBAC & Four-Eyes Governance Workflow'}
        description={
          bn
            ? 'অনুরোধকারী নিজেই নিজের রোল অনুমোদন করতে পারেন না। আলাদা MFA-যাচাইকৃত প্ল্যাটফর্ম সুপার অ্যাডমিন অনুমোদন করলে রোল সাথে সাথে কার্যকর হয়।'
            : 'Self-approval and self-escalation are blocked server-side. Separate MFA-verified Platform Super Admins review requests or issue time-bounded break-glass access.'
        }
        steps={
          bn
            ? ['রোল অনুরোধ জমা', 'ফোর-আইজ অ্যাডমিন রিভিউ', 'সার্ভার রোল সক্রিয়করণ', 'SHA-256 অডিট রেকর্ড']
            : ['Submit Role Request', 'Four-Eyes Admin Review', 'Activate Server Binding', 'SHA-256 Audit Sealed']
        }
      />

      {/* Identity & MFA Governance Header */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--accent-primary)]">
              <KeyRound className="h-3.5 w-3.5" />
              <span>{bn ? 'সার্ভার-নিয়ন্ত্রিত RBAC, রিকোয়েস্ট ও ফোর-আইজ অনুমোদন' : 'SERVER-ENFORCED RBAC · ROLE REQUESTS & FOUR-EYES APPROVALS'}</span>
            </div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)] mt-1">
              {bn
                ? 'অনুমোদিত রোল সেটআপ, অনুরোধ জমা ও অ্যাডমিন অনুমোদন'
                : 'Authorised Role Assignment, Request Workflow & Break-Glass Control'}
            </h2>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadGovernanceData()}
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'গভর্নেন্স রিফ্রেশ' : 'Refresh Governance'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1">
            <div className="text-[11px] text-[var(--text-muted)]">Your Operator UID</div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[var(--text-primary)] truncate" title={currentUid}>
                {currentUid}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyUid()}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer shrink-0"
              >
                <Copy className="h-3 w-3" />
                <span>{copiedUid ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1">
            <div className="text-[11px] text-[var(--text-muted)]">Verified Account & Source</div>
            <div className="font-mono text-[var(--text-primary)] truncate">{currentEmail}</div>
            <div className="text-[11px] font-mono text-[var(--accent-primary)]">
              Source: {roleSource || 'SERVER_IDENTITY'}
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1">
            <div className="text-[11px] text-[var(--text-muted)]">Active Server Roles</div>
            <div className="font-mono text-[var(--status-success)] break-words">{currentRoles.join(' · ')}</div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1">
            <div className="text-[11px] text-[var(--text-muted)]">Privileged Approval Eligibility</div>
            <div className={`font-mono font-medium ${isPlatformAdmin ? 'text-[var(--status-success)]' : 'text-[var(--status-warning)]'}`}>
              {isPlatformAdmin
                ? bn
                  ? 'PLATFORM_SUPER_ADMIN (অনুমোদন সক্ষম)'
                  : 'PLATFORM_SUPER_ADMIN (Approver Eligible)'
                : bn
                  ? 'অনুরোধকারী (অনুমোদনের জন্য অ্যাডমিন প্রয়োজন)'
                  : 'Requester Only (Requires Admin Approver)'}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              MFA Verified: {mfaVerified ? 'TRUE' : 'STEP-UP MAY BE REQUIRED'}
            </div>
          </div>
        </div>

        {/* Optional In-Memory Step-Up MFA Assertion for Admin Mutations */}
        {isPlatformAdmin && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="flex items-start gap-2 text-xs">
              <Lock className="h-4 w-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  {bn
                    ? 'ইন-মেমোরি MFA স্টেপ-আপ অ্যাসারশন (ঐচ্ছিক / Strict মোডের জন্য)'
                    : 'In-Memory Privileged MFA Step-Up Assertion (Optional / Required in Strict MFA Mode)'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {bn
                    ? 'এটি কেবল মেমোরিতে থাকে এবং কখনোই ব্রাউজার স্টোরেজে সংরক্ষিত হয় না।'
                    : 'Sent strictly via X-GovShield-Mfa-Assertion header for admin mutations; never saved to browser storage.'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="password"
                autoComplete="off"
                value={mfaAssertion}
                onChange={(e) => setMfaAssertion(e.target.value)}
                placeholder={bn ? 'MFA স্টেপ-আপ অ্যাসারশন...' : 'Step-up MFA assertion...'}
                className="w-56 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              {mfaAssertion && (
                <button
                  type="button"
                  onClick={() => setMfaAssertion('')}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {bn ? 'মুছুন' : 'Clear'}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Local Feedback Banners */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="font-mono break-words">{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3.5 text-xs text-[var(--status-success)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* SECTION 1: Submit Authorised Role Request (Any Verified Signed-In User) */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>
                {bn ? '১. অনুমোদিত রোলের জন্য অনুরোধ জমা দিন' : '1. Submit Authorised Role Request'}
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {bn
                ? 'সকল যাচাইকৃত ইউজার নিজের বা টিম মেম্বারের জন্য রোল রিকোয়েস্ট করতে পারবেন। ফোর-আইজ নীতিতে আলাদা অ্যাডমিনের অনুমোদন ছাড়া রোল সক্রিয় হবে না।'
                : 'Any verified signed-in user may request a role binding for themselves or a colleague. Activation requires four-eyes approval by a separate MFA-verified Platform Super Admin.'}
            </p>
          </div>
          <span className="text-[11px] font-mono text-[var(--accent-primary)] shrink-0">FOUR-EYES · AUDITED</span>
        </div>

        <form onSubmit={(e) => void handleSubmitRoleRequest(e)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                {bn ? 'টার্গেট ইউজার UID' : 'Target User UID'}
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={reqTargetUid}
                  onChange={(e) => setReqTargetUid(e.target.value)}
                  placeholder="Firebase UID"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setReqTargetUid(currentUid)}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[11px] text-[var(--accent-primary)] hover:border-[var(--accent-primary)] shrink-0 cursor-pointer"
                >
                  {bn ? 'নিজের UID' : 'Use My UID'}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                {bn ? 'টেন্যান্ট স্কোপ' : 'Tenant Scope'}
              </label>
              <select
                value={reqTenantChoice}
                onChange={(e) => setReqTenantChoice(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {tenantOptions.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
                <option value="__CUSTOM__">
                  {bn ? 'কাস্টম টেন্যান্ট ID লিখুন...' : 'Enter custom Tenant ID...'}
                </option>
              </select>
              {reqTenantChoice === '__CUSTOM__' && (
                <input
                  type="text"
                  value={reqCustomTenant}
                  onChange={(e) => setReqCustomTenant(e.target.value)}
                  placeholder="tenant-custom-id"
                  className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              )}
            </div>

            <div className="space-y-1 flex flex-col justify-end">
              <label className="inline-flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={reqMfaRequired}
                  onChange={(e) => setReqMfaRequired(e.target.checked)}
                  className="accent-[var(--accent-primary)]"
                />
                <span>{bn ? 'MFA স্টেপ-আপ বাধ্যতামূলক (mfaRequired)' : 'Require MFA on activation'}</span>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              {bn ? 'প্রার্থিত রোলসমূহ (সর্বোচ্চ ৬টি)' : 'Requested Roles (select 1–6)'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {ASSIGNABLE_ROLES.map((role) => {
                const checked = reqRoles.includes(role);
                const disabled = !checked && reqRoles.length >= 6;
                return (
                  <label
                    key={role}
                    className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11px] font-mono cursor-pointer transition-colors ${
                      checked
                        ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleRoleInList(role, reqRoles, setReqRoles, 6)}
                      className="accent-[var(--accent-primary)]"
                    />
                    <span className="truncate">{role}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1 space-y-1">
              <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                {bn ? 'যৌক্তিকতা ও টিকিট রেফারেন্স (কমপক্ষে ৬ অক্ষর)' : 'Operational Justification (min 6 chars)'}
              </label>
              <input
                type="text"
                value={reqJustification}
                onChange={(e) => setReqJustification(e.target.value)}
                placeholder={
                  bn
                    ? 'যেমন: SOC Tier-2 ট্রায়াজের জন্য SOC_ANALYST অ্যাক্সেস প্রয়োজন (CHG-2026-104)'
                    : 'e.g. SOC Tier-2 shift triage access under ticket CHG-2026-104'
                }
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busyKey === 'submit_request'}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{bn ? 'রোল অনুরোধ জমা দিন' : 'Submit Role Request'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* SECTION 2: Admin Four-Eyes Pending Approvals Queue (Platform Super Admin Only) */}
      {isPlatformAdmin && (
        <section className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[var(--status-warning)]" />
                <span>
                  {bn
                    ? `২. পেন্ডিং ফোর-আইজ অনুমোদন কিউ (${pendingApprovals.length})`
                    : `2. Pending Four-Eyes Approval Queue (${pendingApprovals.length})`}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {bn
                  ? 'অনুরোধকারী এবং অনুমোদনকারী অবশ্যই ভিন্ন ব্যক্তি হতে হবে (সার্ভার-সাইডে ফোর-আইজ বাধ্যতামূলক)।'
                  : 'Four-eyes separation enforced server-side: you cannot approve or reject a request you submitted or one targeting your own UID.'}
              </p>
            </div>
            <span className="text-[11px] font-mono text-[var(--status-warning)] shrink-0">
              DUAL-CONTROL · MFA STEP-UP
            </span>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              {bn ? 'বর্তমানে কোনো পেন্ডিং রোল অনুমোদন বাকি নেই।' : 'No pending role requests awaiting approval.'}
            </div>
          ) : (
            <div className="space-y-3">
              {pendingApprovals.map((req) => {
                const selfBlocked = req.requestedByUid === currentUid || req.targetUid === currentUid;
                return (
                  <div
                    key={req.id}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[var(--status-warning)] font-semibold">{req.id}</span>
                        <span className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 font-mono text-[10px] text-[var(--status-warning)]">
                          PENDING_APPROVAL
                        </span>
                        <span className="font-mono text-[var(--accent-primary)]">{req.roles.join(' · ')}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {new Date(req.requestedAtIso).toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] font-mono text-[var(--text-secondary)]">
                      <div className="truncate">Target UID: {req.targetUid}</div>
                      <div className="truncate">Tenant: {req.tenantId}</div>
                      <div className="truncate">
                        Requested By: {req.requestedByUid} ({req.requestedByDisplayLabel || 'Verified'})
                      </div>
                    </div>

                    <div className="text-[var(--text-primary)] bg-[var(--surface)] rounded border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[var(--text-muted)] font-mono mr-1.5">Justification:</span>
                      {req.justification}
                    </div>

                    {selfBlocked ? (
                      <div className="flex items-center gap-2 rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-[11px] text-[var(--status-warning)]">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>
                          {bn
                            ? 'ফোর-আইজ ব্লক: নিজের রিকোয়েস্ট বা নিজের UID-এর রোল নিজে অনুমোদন/প্রত্যাখ্যান করা যাবে না। অন্য একজন Platform Super Admin-কে অনুমোদন করতে হবে।'
                            : 'Four-eyes lock: you are the requester or target UID. Another MFA-verified Platform Super Admin must decide this request.'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={decisionNotesMap[req.id] || ''}
                          onChange={(e) =>
                            setDecisionNotesMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder={
                            bn
                              ? 'অ্যাপ্রুভ/রিজেক্ট রিভিউ নোট (কমপক্ষে ৬ অক্ষর)...'
                              : 'Reviewer decision notes (min 6 chars)...'
                          }
                          className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busyKey === `decide_${req.id}`}
                          onClick={() => void handleDecideRequest(req, 'APPROVE')}
                          className="inline-flex items-center justify-center gap-1 rounded bg-[var(--status-success)] px-3 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{bn ? 'অনুমোদন ও সক্রিয় করুন' : 'Approve & Activate'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `decide_${req.id}`}
                          onClick={() => void handleDecideRequest(req, 'REJECT')}
                          className="inline-flex items-center justify-center gap-1 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>{bn ? 'প্রত্যাখ্যান' : 'Reject'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 3: Visible Role Requests History (Scoped to Caller unless Admin) */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>
                {bn ? '৩. রোল অনুরোধের তালিকা ও স্ট্যাটাস' : '3. Role Requests Ledger'}
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {isPlatformAdmin
                ? bn
                  ? 'প্ল্যাটফর্ম অ্যাডমিন ভিউ: সকল টেন্যান্টের রোল রিকোয়েস্ট প্রদর্শিত হচ্ছে।'
                  : 'Admin scope: showing all submitted role requests across the platform.'
                : bn
                  ? 'আপনার জমা দেওয়া বা আপনার UID-সংশ্লিষ্ট রোল রিকোয়েস্টসমূহ প্রদর্শিত হচ্ছে।'
                  : 'Showing role requests submitted by you or targeting your UID.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setRequestFilter(status)}
                className={`rounded px-2.5 py-1 text-[11px] font-mono cursor-pointer border ${
                  requestFilter === status
                    ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : visibleRequests.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--text-muted)]">
            {bn ? 'কোনো রোল রিকোয়েস্ট পাওয়া যায়নি।' : 'No role requests found for this filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                <tr>
                  <th scope="col" className="py-2 pr-3">Request ID</th>
                  <th scope="col" className="py-2 pr-3">Target UID · Tenant</th>
                  <th scope="col" className="py-2 pr-3">Roles</th>
                  <th scope="col" className="py-2 pr-3">Status</th>
                  <th scope="col" className="py-2 pr-3">Requester & Justification</th>
                  <th scope="col" className="py-2">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {visibleRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-[var(--surface-secondary)] align-top">
                    <td className="py-2.5 pr-3 font-mono text-[var(--text-primary)] whitespace-nowrap">{req.id}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      <div className="text-[var(--text-primary)]">{req.targetUid}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{req.tenantId}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[var(--accent-primary)]">{req.roles.join(', ')}</td>
                    <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                      <span
                        className={
                          req.status === 'APPROVED'
                            ? 'text-[var(--status-success)]'
                            : req.status === 'REJECTED'
                              ? 'text-[var(--status-danger)]'
                              : 'text-[var(--status-warning)]'
                        }
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 max-w-xs">
                      <div className="text-[var(--text-primary)]">{req.justification}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                        By {req.requestedByUid} · {new Date(req.requestedAtIso).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-2.5 text-[11px]">
                      {req.decidedByUid ? (
                        <div>
                          <div className="text-[var(--text-primary)]">{req.reviewNotes}</div>
                          <div className="font-mono text-[var(--text-muted)] mt-0.5">
                            By {req.decidedByUid}
                            {req.resultingBindingId ? ` · Binding ${req.resultingBindingId}` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="font-mono text-[var(--text-muted)]">Awaiting Admin Review</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SECTION 4 (Admin Only): Direct Server Role Grant & Active Role Bindings */}
      {isPlatformAdmin && governance && (
        <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--status-success)]" />
                <span>
                  {bn
                    ? '৪. সরাসরি সার্ভার রোল প্রদান ও সক্রিয় বাইন্ডিং'
                    : '4. Direct Server Role Grant & Active Role Bindings'}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {bn
                  ? 'অন্য ইউজারকে সরাসরি রোল প্রদান বা বিদ্যমান অ্যাক্সেস বাতিল করুন। প্রতিটি পরিবর্তন SHA-256 অডিট লেজারে সংরক্ষিত হয়।'
                  : 'Directly grant or revoke authoritative server role bindings. Self-grant escalation is blocked server-side.'}
              </p>
            </div>
            <span className="text-[11px] font-mono text-[var(--status-success)] shrink-0">
              {governance.roleBindings.filter((b) => b.status === 'ACTIVE').length} ACTIVE
            </span>
          </div>

          <form
            onSubmit={(e) => void handleDirectGrant(e)}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] text-[var(--text-secondary)]">Target User UID</label>
                <input
                  type="text"
                  value={grantTargetUid}
                  onChange={(e) => setGrantTargetUid(e.target.value)}
                  placeholder="Target Firebase UID"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-[var(--text-secondary)]">Tenant Boundary</label>
                <select
                  value={grantTenantChoice}
                  onChange={(e) => setGrantTenantChoice(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {tenantOptions.map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                  <option value="__CUSTOM__">Custom Tenant ID...</option>
                </select>
                {grantTenantChoice === '__CUSTOM__' && (
                  <input
                    type="text"
                    value={grantCustomTenant}
                    onChange={(e) => setGrantCustomTenant(e.target.value)}
                    placeholder="tenant-id"
                    className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                )}
              </div>

              <div className="flex items-end">
                <label className="inline-flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] cursor-pointer w-full">
                  <input
                    type="checkbox"
                    checked={grantMfaRequired}
                    onChange={(e) => setGrantMfaRequired(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>{bn ? 'MFA বাধ্যতামূলক' : 'Require MFA'}</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {ASSIGNABLE_ROLES.map((role) => {
                const checked = grantRoles.includes(role);
                const disabled = !checked && grantRoles.length >= 6;
                return (
                  <label
                    key={role}
                    className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11px] font-mono cursor-pointer ${
                      checked
                        ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)]'
                    } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleRoleInList(role, grantRoles, setGrantRoles, 6)}
                      className="accent-[var(--accent-primary)]"
                    />
                    <span className="truncate">{role}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                placeholder={bn ? 'রোল প্রদানের কারণ (কমপক্ষে ৬ অক্ষর)...' : 'Authorization reason / ticket reference (min 6 chars)...'}
                className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busyKey === 'direct_grant'}
                className="rounded bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer shrink-0"
              >
                {bn ? 'সার্ভার রোল প্রদান করুন' : 'Grant Server Role'}
              </button>
            </div>
          </form>

          {/* Bindings Table */}
          {governance.roleBindings.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              {bn ? 'এখনো কোনো সার্ভার রোল বাইন্ডিং রেকর্ড করা হয়নি।' : 'No server role bindings recorded yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                  <tr>
                    <th scope="col" className="py-2 pr-3">Binding ID</th>
                    <th scope="col" className="py-2 pr-3">Target UID · Tenant</th>
                    <th scope="col" className="py-2 pr-3">Roles</th>
                    <th scope="col" className="py-2 pr-3">Status · MFA</th>
                    <th scope="col" className="py-2 pr-3">Provenance & Reason</th>
                    <th scope="col" className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {governance.roleBindings.map((b) => (
                    <tr key={b.id} className="hover:bg-[var(--surface-secondary)] align-top">
                      <td className="py-2.5 pr-3 font-mono text-[var(--text-primary)] whitespace-nowrap">{b.id}</td>
                      <td className="py-2.5 pr-3 font-mono">
                        <div className="text-[var(--text-primary)]">{b.uid}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{b.tenantId}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[var(--accent-primary)]">{b.roles.join(', ')}</td>
                      <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                        <span className={b.status === 'ACTIVE' ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}>
                          {b.status}
                        </span>
                        <span className="text-[var(--text-muted)]"> · MFA:{b.mfaRequired ? 'Y' : 'N'}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="text-[var(--text-primary)]">{b.reason}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          Granted by {b.grantedByUid}
                          {b.revokedByUid ? ` · Revoked by ${b.revokedByUid}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {b.status === 'ACTIVE' && (
                          revokingBindingId === b.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="text"
                                value={revokeBindingReason}
                                onChange={(e) => setRevokeBindingReason(e.target.value)}
                                placeholder="Revoke reason (6+)"
                                className="w-40 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                              />
                              <button
                                type="button"
                                disabled={busyKey === `revoke_binding_${b.id}`}
                                onClick={() => void handleConfirmRevokeBinding(b)}
                                className="rounded bg-[var(--status-danger)] px-2 py-1 text-[11px] font-semibold text-[var(--status-danger-fg)] hover:opacity-90 cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRevokingBindingId(null);
                                  setRevokeBindingReason('');
                                }}
                                className="rounded border border-[var(--border-strong)] px-2 py-1 text-[11px] text-[var(--text-secondary)] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setRevokingBindingId(b.id);
                                setRevokeBindingReason('');
                              }}
                              className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-[11px] text-[var(--status-danger)] hover:opacity-90 cursor-pointer"
                            >
                              {bn ? 'বাতিল করুন' : 'Revoke'}
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SECTION 5 (Admin Only): Emergency Break-Glass Management */}
      {isPlatformAdmin && governance && (
        <section className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[var(--status-danger)]" />
                <span>
                  {bn
                    ? '৫. জরুরি ব্রেক-গ্লাস অ্যাক্সেস ও পোস্ট-ইউজ রিভিউ'
                    : '5. Emergency Break-Glass Grants & Post-Use Review'}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {bn
                  ? '১৫–২৪০ মিনিটের সময়সীমাবদ্ধ জরুরি অ্যাক্সেস। স্ব-ইস্যু ও স্ব-রিভিউ সার্ভার-সাইডে নিষিদ্ধ।'
                  : 'Time-bounded emergency access (15–240 min TTL). Self-issuance and self-review are blocked server-side.'}
              </p>
            </div>
            <span className="text-[11px] font-mono text-[var(--status-danger)] shrink-0">BREAK-GLASS · TTL ENFORCED</span>
          </div>

          <form
            onSubmit={(e) => void handleIssueBreakGlass(e)}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] text-[var(--text-secondary)]">Target Responder UID</label>
                <input
                  type="text"
                  value={bgTargetUid}
                  onChange={(e) => setBgTargetUid(e.target.value)}
                  placeholder="Responder UID"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-[var(--text-secondary)]">Tenant Scope</label>
                <select
                  value={bgTenantChoice}
                  onChange={(e) => setBgTenantChoice(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {tenantOptions.map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                  <option value="__CUSTOM__">Custom Tenant ID...</option>
                </select>
                {bgTenantChoice === '__CUSTOM__' && (
                  <input
                    type="text"
                    value={bgCustomTenant}
                    onChange={(e) => setBgCustomTenant(e.target.value)}
                    placeholder="tenant-id"
                    className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-[var(--text-secondary)]">Incident Ticket Ref</label>
                <input
                  type="text"
                  value={bgTicketRef}
                  onChange={(e) => setBgTicketRef(e.target.value)}
                  placeholder="INC-2026-0042"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-[var(--text-secondary)]">TTL Minutes (15–240)</label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  value={bgTtlMinutes}
                  onChange={(e) => setBgTtlMinutes(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {ASSIGNABLE_ROLES.map((role) => {
                const checked = bgRoles.includes(role);
                const disabled = !checked && bgRoles.length >= 4;
                return (
                  <label
                    key={role}
                    className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11px] font-mono cursor-pointer ${
                      checked
                        ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)]'
                    } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleRoleInList(role, bgRoles, setBgRoles, 4)}
                      className="accent-[var(--status-danger)]"
                    />
                    <span className="truncate">{role}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={bgReason}
                onChange={(e) => setBgReason(e.target.value)}
                placeholder={bn ? 'জরুরি ব্রেক-গ্লাসের কারণ (কমপক্ষে ৮ অক্ষর)...' : 'Emergency justification (min 8 chars)...'}
                className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busyKey === 'issue_bg'}
                className="min-h-[44px] sm:min-h-[36px] rounded bg-[var(--status-danger)] px-4 py-1.5 text-xs font-semibold text-[var(--status-danger-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {bn ? 'ব্রেক-গ্লাস ইস্যু করুন' : 'Issue Break-Glass Grant'}
              </button>
            </div>
          </form>

          {governance.breakGlassGrants.length > 0 && (
            <div className="space-y-2.5">
              {governance.breakGlassGrants.map((grant) => {
                const selfReviewBlocked = grant.uid === currentUid;
                return (
                  <div
                    key={grant.id}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        <span className="text-[var(--text-primary)] font-semibold">{grant.id}</span>
                        <span
                          className={
                            grant.status === 'ACTIVE'
                              ? 'text-[var(--status-danger)]'
                              : grant.status === 'REVOKED'
                                ? 'text-[var(--status-warning)]'
                                : 'text-[var(--text-muted)]'
                          }
                        >
                          {grant.status}
                        </span>
                        <span className="text-[var(--accent-primary)]">{grant.roles.join(', ')}</span>
                        <span className="text-[var(--text-muted)]">Ticket: {grant.incidentTicketRef}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        Expires: {new Date(grant.expiresAtIso).toLocaleString()}
                      </span>
                    </div>

                    <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                      Target: {grant.uid} · Tenant: {grant.tenantId} · Issued By: {grant.issuedByUid}
                    </div>
                    <div className="text-[var(--text-primary)]">{grant.reason}</div>

                    {grant.reviewedByUid && (
                      <div className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1.5 text-[11px] text-[var(--status-success)]">
                        Post-Use Reviewed by {grant.reviewedByUid}: {grant.reviewNotes}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {grant.status === 'ACTIVE' && (
                        revokingBgId === grant.id ? (
                          <>
                            <input
                              type="text"
                              value={revokeBgReason}
                              onChange={(e) => setRevokeBgReason(e.target.value)}
                              placeholder="Revocation reason..."
                              className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              disabled={busyKey === `revoke_bg_${grant.id}`}
                              onClick={() => void handleConfirmRevokeBreakGlass(grant)}
                              className="rounded bg-[var(--status-danger)] px-2.5 py-1 text-[11px] font-semibold text-[var(--status-danger-fg)] cursor-pointer"
                            >
                              Confirm Revoke
                            </button>
                            <button
                              type="button"
                              onClick={() => setRevokingBgId(null)}
                              className="rounded border border-[var(--border-strong)] px-2 py-1 text-[11px] text-[var(--text-secondary)] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRevokingBgId(grant.id);
                              setRevokeBgReason('');
                            }}
                            className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-[11px] text-[var(--status-danger)] cursor-pointer"
                          >
                            {bn ? 'জরুরি অ্যাক্সেস বাতিল' : 'Revoke Grant'}
                          </button>
                        )
                      )}

                      {!grant.reviewedByUid && !selfReviewBlocked && (
                        reviewingBgId === grant.id ? (
                          <>
                            <input
                              type="text"
                              value={reviewBgNotes}
                              onChange={(e) => setReviewBgNotes(e.target.value)}
                              placeholder="Post-use review notes (8+ chars)..."
                              className="w-60 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              disabled={busyKey === `review_bg_${grant.id}`}
                              onClick={() => void handleConfirmReviewBreakGlass(grant)}
                              className="rounded bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer"
                            >
                              Submit Review
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewingBgId(null)}
                              className="rounded border border-[var(--border-strong)] px-2 py-1 text-[11px] text-[var(--text-secondary)] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingBgId(grant.id);
                              setReviewBgNotes('');
                            }}
                            className="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-2.5 py-1 text-[11px] text-[var(--accent-primary)] cursor-pointer"
                          >
                            {bn ? 'পোস্ট-ইউজ রিভিউ' : 'Post-Use Review'}
                          </button>
                        )
                      )}

                      {!grant.reviewedByUid && selfReviewBlocked && (
                        <span className="text-[11px] text-[var(--status-warning)]">
                          {bn ? 'নিজের ব্রেক-গ্লাস গ্র্যান্ট নিজে রিভিউ করা যাবে না।' : 'Four-eyes: separate admin required for post-use review.'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 6 (Admin Only): Identity Governance Immutable Audit Log */}
      {isPlatformAdmin && governance && (
        <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? '৬. আইডেন্টিটি গভর্নেন্স SHA-256 অডিট লগ' : '6. Identity Governance Immutable Audit Trail'}
            </h3>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {governance.recentAuditEvents.length} recent events
            </span>
          </div>

          {governance.recentAuditEvents.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">No identity governance audit events yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                  <tr>
                    <th scope="col" className="py-2 pr-3">Timestamp</th>
                    <th scope="col" className="py-2 pr-3">Event</th>
                    <th scope="col" className="py-2 pr-3">Actor → Target</th>
                    <th scope="col" className="py-2 pr-3">Tenant</th>
                    <th scope="col" className="py-2 pr-3">Detail</th>
                    <th scope="col" className="py-2">Entry Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {governance.recentAuditEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[var(--surface-secondary)]">
                      <td className="py-2 pr-3 font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                        {new Date(ev.timestampIso).toLocaleString()}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[var(--accent-primary)] whitespace-nowrap">{ev.eventType}</td>
                      <td className="py-2 pr-3 font-mono text-[var(--text-primary)] whitespace-nowrap">
                        {ev.actorUid.slice(0, 10)}… → {ev.targetUid.slice(0, 10)}…
                      </td>
                      <td className="py-2 pr-3 font-mono text-[var(--text-secondary)]">{ev.tenantId}</td>
                      <td className="py-2 pr-3 text-[var(--text-primary)]">{ev.detail}</td>
                      <td className="py-2 font-mono text-[11px] text-[var(--status-success)]" title={ev.entryHash}>
                        {ev.entryHash.slice(0, 14)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
