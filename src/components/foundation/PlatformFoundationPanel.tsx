import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ShieldCheck,
  Building2,
  Users,
  Activity,
  Sparkles,
  RefreshCw,
  Plus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lock,
  Trash2,
  Copy,
} from 'lucide-react';
import { ServerRbacGovernanceTab } from './ServerRbacGovernanceTab';
import {
  AiInvocationRecord,
  AuditEventRecord,
  AuditVerifyResult,
  ClassificationBoundary,
  createSovereignTenant,
  createTenantOrganization,
  DEFAULT_PILOT_TENANT_ID,
  deleteTenantOrganization,
  fetchPlatformReadiness,
  fetchVerifiedSession,
  listAiInvocations,
  listAccessibleTenants,
  listAuditEvents,
  listRawAuditEvents,
  listTenantMemberships,
  listTenantOrganizations,
  OrganizationRecord,
  OrgType,
  OrgVerificationStatus,
  PlatformReadinessResponse,
  recordWormTamperIncident,
  reviewAiInvocation,
  TenantMembershipRecord,
  TenantRecord,
  TenantRole,
  updateOrganizationVerification,
  upsertTenantMembership,
  VerifiedSessionResponse,
  verifyTenantAuditChain,
  reconcileTenantAuditChain,
} from '../../lib/foundationStore';
import { fetchLiveRuntimeStack, LiveRuntimeStackResult } from '../../lib/liveOpsClient';
import { auth, requireVerifiedAuthUid } from '../../lib/firebase';
import { LoadingSkeleton, WorkflowGuidanceBanner } from '../ui/PlatformPrimitives';

export type FoundationSubTab = 'session' | 'orgs_rbac' | 'server_rbac' | 'audit' | 'ai_governance';

interface PlatformFoundationPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: FoundationSubTab;
}

const TENANT_ROLES: TenantRole[] = [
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

const ORG_TYPES: OrgType[] = [
  'ministry',
  'department',
  'agency',
  'bank',
  'nbfi',
  'telecom',
  'energy',
  'utility',
  'healthcare',
  'university',
  'transport',
  'private',
  'other',
];

export const PlatformFoundationPanel: React.FC<PlatformFoundationPanelProps> = ({
  locale,
  initialSubTab = 'session',
}) => {
  const bn = locale === 'bn';

  const [subTab, setSubTab] = useState<FoundationSubTab>(initialSubTab);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [copiedSessionUid, setCopiedSessionUid] = useState(false);
  const [copiedForensicDiffSeq, setCopiedForensicDiffSeq] = useState<number | null>(null);

  const [sessionInfo, setSessionInfo] = useState<VerifiedSessionResponse | null>(null);
  const [readiness, setReadiness] = useState<PlatformReadinessResponse | null>(null);
  const [runtimeStack, setRuntimeStack] = useState<LiveRuntimeStackResult | null>(null);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string>('');

  const [memberships, setMemberships] = useState<TenantMembershipRecord[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventRecord[]>([]);
  const [auditVerify, setAuditVerify] = useState<AuditVerifyResult | null>(null);
  const [aiInvocations, setAiInvocations] = useState<AiInvocationRecord[]>([]);

  // Form states: Create Tenant
  const [newTenantSlug, setNewTenantSlug] = useState('');
  const [newTenantNameEn, setNewTenantNameEn] = useState('');
  const [newTenantNameBn, setNewTenantNameBn] = useState('');
  const [newTenantBoundary, setNewTenantBoundary] = useState<ClassificationBoundary>('CONFIDENTIAL');

  // Form states: Register Candidate Organization
  const [orgCode, setOrgCode] = useState('');
  const [orgNameEn, setOrgNameEn] = useState('');
  const [orgNameBn, setOrgNameBn] = useState('');
  const [orgType, setOrgType] = useState<OrgType>('ministry');
  const [orgSector, setOrgSector] = useState('government');
  const [orgIsCii, setOrgIsCii] = useState(true);
  const [confirmDeleteOrgId, setConfirmDeleteOrgId] = useState<string | null>(null);

  // Form states: Role Assignment
  const [memberUidInput, setMemberUidInput] = useState('');
  const [memberLabelInput, setMemberLabelInput] = useState('');
  const [memberRoleInput, setMemberRoleInput] = useState<TenantRole>('SOC_ANALYST');
  const [memberReasonInput, setMemberReasonInput] = useState('');

  // Form states: AI Review Notes
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});

  useEffect(() => {
    setSubTab((prev) => (prev === initialSubTab ? prev : initialSubTab));
  }, [initialSubTab]);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const loadTenantDetails = useCallback(
    async (tenantId: string, isAdmin: boolean, expectedSeq?: number) => {
      const uid = await requireVerifiedAuthUid();
      if (!uid || !tenantId || !mountedRef.current) {
        if (mountedRef.current) {
          setMemberships([]);
          setOrganizations([]);
          setAuditEvents([]);
          setAiInvocations([]);
        }
        return;
      }

      const [orgsRes, auditsRes, aiRes] = await Promise.all([
        listTenantOrganizations(tenantId),
        listAuditEvents(tenantId),
        listAiInvocations(tenantId),
      ]);
      if (
        !mountedRef.current ||
        (expectedSeq !== undefined && expectedSeq !== requestSeqRef.current) ||
        !(await requireVerifiedAuthUid())
      ) {
        return;
      }
      setOrganizations(orgsRes);
      setAuditEvents(auditsRes);
      setAiInvocations(aiRes);
      setAuditVerify(null);

      if (isAdmin) {
        try {
          const memRes = await listTenantMemberships(tenantId);
          if (
            mountedRef.current &&
            (expectedSeq === undefined || expectedSeq === requestSeqRef.current)
          ) {
            setMemberships(memRes);
          }
        } catch {
          if (
            mountedRef.current &&
            (expectedSeq === undefined || expectedSeq === requestSeqRef.current)
          ) {
            setMemberships([]);
          }
        }
      } else {
        setMemberships([]);
      }
    },
    [],
  );

  const activeTenantIdRef = useRef<string>(activeTenantId);
  activeTenantIdRef.current = activeTenantId;

  const refreshAll = useCallback(async () => {
    const reqSeq = ++requestSeqRef.current;
    const uid = await requireVerifiedAuthUid();
    if (!uid || !mountedRef.current) {
      if (mountedRef.current) {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    setErrorBanner(null);
    try {
      const [sess, ready, stack] = await Promise.all([
        fetchVerifiedSession(),
        fetchPlatformReadiness(),
        fetchLiveRuntimeStack().catch(() => null),
      ]);
      if (!mountedRef.current || reqSeq !== requestSeqRef.current || !(await requireVerifiedAuthUid())) {
        return;
      }
      setSessionInfo(sess);
      setReadiness(ready);
      setRuntimeStack(stack);

      const accessible = await listAccessibleTenants(sess.identity.isPlatformAdmin);
      if (!mountedRef.current || reqSeq !== requestSeqRef.current || !(await requireVerifiedAuthUid())) {
        return;
      }
      setTenants(accessible);

      const currentSelected = activeTenantIdRef.current;
      const nextTenant =
        currentSelected && accessible.some((t) => t.tenantId === currentSelected)
          ? currentSelected
          : accessible[0]?.tenantId || '';
      setActiveTenantId(nextTenant);

      if (nextTenant) {
        await loadTenantDetails(nextTenant, sess.identity.isPlatformAdmin, reqSeq);
      } else {
        setMemberships([]);
        setOrganizations([]);
        setAuditEvents([]);
        setAiInvocations([]);
      }
    } catch (err: unknown) {
      if (mountedRef.current && reqSeq === requestSeqRef.current && auth.currentUser?.uid) {
        setErrorBanner(err instanceof Error ? err.message : 'Failed to load Phase 1 Foundation data.');
      }
    } finally {
      if (mountedRef.current && reqSeq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [loadTenantDetails]);

  useEffect(() => {
    mountedRef.current = true;
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!mountedRef.current) return;
      if (!u || !u.emailVerified) {
        requestSeqRef.current += 1;
        setSessionInfo(null);
        setTenants([]);
        setActiveTenantId('');
        setMemberships([]);
        setOrganizations([]);
        setAuditEvents([]);
        setAiInvocations([]);
        setLoading(false);
        return;
      }
      void refreshAll();
    });
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
      unsub();
    };
  }, [refreshAll]);

  const handleSelectTenant = async (tenantId: string) => {
    setActiveTenantId(tenantId);
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      await loadTenantDetails(tenantId, Boolean(sessionInfo?.identity.isPlatformAdmin));
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load tenant records.');
    }
  };

  const handleBootstrapPilotTenant = async () => {
    if (!sessionInfo) return;
    setBusyAction('bootstrap_pilot');
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      const created = await createSovereignTenant({
        tenantId: DEFAULT_PILOT_TENANT_ID,
        slug: 'bd-sovereign-pilot',
        nameEn: 'Bangladesh Sovereign SOC Pilot Enclave',
        nameBn: 'বাংলাদেশ সভরেন এসওসি পাইলট এনক্লেভ',
        classificationBoundary: 'CONFIDENTIAL',
        actorDisplayLabel: sessionInfo.identity.displayName || 'Platform Admin',
      });
      setTenants((prev) => [...prev.filter((t) => t.tenantId !== created.tenantId), created]);
      setActiveTenantId(created.tenantId);
      await loadTenantDetails(created.tenantId, sessionInfo.identity.isPlatformAdmin);
      setSuccessBanner(
        bn
          ? 'সভরেন পাইলট টেন্যান্ট এবং জেনেসিস SHA-256 অডিট লেজার তৈরি হয়েছে।'
          : 'Sovereign pilot tenant and Genesis SHA-256 audit ledger initialized.',
      );
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to initialize pilot tenant.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionInfo) return;
    const cleanSlug = newTenantSlug.trim().toLowerCase().replace(/[^a-z0-9\-]/g, '-');
    if (cleanSlug.length < 2 || newTenantNameEn.trim().length < 2 || newTenantNameBn.trim().length < 2) {
      setErrorBanner(bn ? 'সঠিক টেন্যান্ট স্লাগ ও দ্বিভাষিক নাম লিখুন।' : 'Enter a valid slug and bilingual tenant names.');
      return;
    }
    setBusyAction('create_tenant');
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      const tenantId = `tenant-${cleanSlug}`;
      const created = await createSovereignTenant({
        tenantId,
        slug: cleanSlug,
        nameEn: newTenantNameEn,
        nameBn: newTenantNameBn,
        classificationBoundary: newTenantBoundary,
        actorDisplayLabel: sessionInfo.identity.displayName || 'Platform Admin',
      });
      setNewTenantSlug('');
      setNewTenantNameEn('');
      setNewTenantNameBn('');
      setTenants((prev) => [...prev, created]);
      setActiveTenantId(created.tenantId);
      await loadTenantDetails(created.tenantId, sessionInfo.identity.isPlatformAdmin);
      setSuccessBanner(bn ? 'নতুন টেন্যান্ট তৈরি ও অডিট লগ হয়েছে।' : `Tenant ${created.slug} created and audited.`);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Tenant creation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !sessionInfo) return;
    if (orgCode.trim().length < 2 || orgNameEn.trim().length < 2 || orgNameBn.trim().length < 2) {
      setErrorBanner(bn ? 'প্রতিষ্ঠানের কোড এবং বাংলা/ইংরেজি নাম আবশ্যক।' : 'Organization code and bilingual names are required.');
      return;
    }
    setBusyAction('create_org');
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      await createTenantOrganization({
        tenantId: activeTenantId,
        code: orgCode,
        nameEn: orgNameEn,
        nameBn: orgNameBn,
        orgType,
        sector: orgSector,
        isCii: orgIsCii,
        provenance: 'REAL',
        actorRole: sessionInfo.identity.roles[0] || 'ORG_ADMIN',
      });
      setOrgCode('');
      setOrgNameEn('');
      setOrgNameBn('');
      await loadTenantDetails(activeTenantId, sessionInfo.identity.isPlatformAdmin);
      setSuccessBanner(
        bn
          ? 'নতুন সংস্থা CANDIDATE হিসেবে নিবন্ধিত হয়েছে (মনিটরিং অনুমোদনের আগে যাচাই আবশ্যক)।'
          : 'Organization registered as CANDIDATE (verification required before any monitoring authorization).',
      );
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to register organization.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateOrgStatus = async (org: OrganizationRecord, nextStatus: OrgVerificationStatus) => {
    if (!activeTenantId || !sessionInfo) return;
    setBusyAction(`org_${org.id}`);
    setErrorBanner(null);
    try {
      await updateOrganizationVerification({
        tenantId: activeTenantId,
        orgId: org.id,
        code: org.code,
        verificationStatus: nextStatus,
        actorRole: sessionInfo.identity.roles[0] || 'ORG_ADMIN',
      });
      await loadTenantDetails(activeTenantId, sessionInfo.identity.isPlatformAdmin);
      setSuccessBanner(`${org.code} -> ${nextStatus}`);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update organization status.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteOrganization = async (org: OrganizationRecord) => {
    if (!activeTenantId || !sessionInfo) return;
    setBusyAction(`org_${org.id}`);
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      await deleteTenantOrganization({
        tenantId: activeTenantId,
        orgId: org.id,
        code: org.code,
        verificationStatus: org.verificationStatus,
        actorRole: sessionInfo.identity.roles[0] || 'ORG_ADMIN',
      });
      setConfirmDeleteOrgId(null);
      await loadTenantDetails(activeTenantId, sessionInfo.identity.isPlatformAdmin);
      setSuccessBanner(
        bn
          ? `${org.code} (${org.nameBn}) টেন্যান্ট তালিকা থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে।`
          : `Deleted organization ${org.code} (${org.nameEn}) from tenant registry.`,
      );
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to delete organization.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !sessionInfo) return;
    if (memberUidInput.trim().length < 3 || memberLabelInput.trim().length < 2 || memberReasonInput.trim().length < 4) {
      setErrorBanner(
        bn
          ? 'সঠিক UID, ডিসপ্লে লেবেল এবং কমপক্ষে ৪ অক্ষরের কারণ উল্লেখ করুন।'
          : 'Provide a valid operator UID, display label, and audit reason (4+ characters).',
      );
      return;
    }
    setBusyAction('assign_role');
    setErrorBanner(null);
    try {
      await upsertTenantMembership({
        tenantId: activeTenantId,
        memberUid: memberUidInput,
        displayLabel: memberLabelInput,
        role: memberRoleInput,
        status: 'ACTIVE',
        reason: memberReasonInput,
        actorRole: sessionInfo.identity.roles[0] || 'PLATFORM_SUPER_ADMIN',
      });
      setMemberUidInput('');
      setMemberLabelInput('');
      setMemberReasonInput('');
      await loadTenantDetails(activeTenantId, sessionInfo.identity.isPlatformAdmin);
      setSuccessBanner(bn ? 'RBAC রোল বাইন্ডিং সংরক্ষিত ও অডিট হয়েছে।' : 'RBAC role binding saved and audited.');
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Role assignment failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeMember = async (m: TenantMembershipRecord) => {
    if (!activeTenantId || !sessionInfo) return;
    setBusyAction(`revoke_${m.memberUid}`);
    setErrorBanner(null);
    try {
      await upsertTenantMembership({
        tenantId: activeTenantId,
        memberUid: m.memberUid,
        displayLabel: m.displayLabel,
        role: m.role,
        status: m.status === 'ACTIVE' ? 'REVOKED' : 'ACTIVE',
        reason: m.status === 'ACTIVE' ? 'Revoked by administrator during Phase 1 governance review' : 'Reinstated by administrator',
        actorRole: sessionInfo.identity.roles[0] || 'PLATFORM_SUPER_ADMIN',
      });
      await loadTenantDetails(activeTenantId, sessionInfo.identity.isPlatformAdmin);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update membership status.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAuditVerification = async () => {
    if (!activeTenantId) return;
    setBusyAction('verify_audit');
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      // Send complete raw Firestore events so the server verifier inspects all forks & digests
      const rawEvents = await listRawAuditEvents(activeTenantId);
      const result = await verifyTenantAuditChain(activeTenantId, rawEvents);
      setAuditVerify(result);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Audit chain verification failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReconcileAuditChain = async () => {
    if (!activeTenantId) return;
    setBusyAction('reconcile_audit');
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      const result = await reconcileTenantAuditChain(activeTenantId);
      setAuditVerify(result);
      const freshEvents = await listAuditEvents(activeTenantId);
      setAuditEvents(freshEvents);
      if (result.status === 'VERIFIED') {
        setSuccessBanner(
          bn
            ? 'অরফান ডুপ্লিকেট ফর্ক বাদ দিয়ে অডিট চেইন সার্ভার-কর্তৃক যাচাইকৃত হয়েছে।'
            : 'Duplicate concurrent fork branches resolved and chain strictly verified by server.',
        );
      } else {
        setErrorBanner(
          bn
            ? `সতর্কতা: ${result.brokenSequences.length}টি অখণ্ডতা লঙ্ঘন এখনো বিদ্যমান। WORM নীতি অনুযায়ী কোনো ঐতিহাসিক এন্ট্রি পরিবর্তন বা গোপন করা হয়নি।`
            : `Strict verification failed closed: ${result.brokenSequences.length} integrity violation(s) remain. Historical WORM rows are preserved untouched.`,
        );
      }
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Audit chain reconciliation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRecordTamperIncident = async () => {
    if (!activeTenantId || !sessionInfo || !auditVerify || auditVerify.status !== 'TAMPER_DETECTED') return;
    setBusyAction('record_tamper_incident');
    setErrorBanner(null);
    setSuccessBanner(null);
    try {
      const recorded = await recordWormTamperIncident({
        tenantId: activeTenantId,
        actorRole: sessionInfo.identity.roles[0] || 'AUDITOR',
        verifyResult: auditVerify,
      });
      const freshEvents = await listAuditEvents(activeTenantId);
      setAuditEvents(freshEvents);
      setSuccessBanner(
        bn
          ? `WORM নীতি অনুযায়ী অপরিবর্তনীয় ফরেনসিক ইনসিডেন্ট এন্ট্রি #${recorded.sequence} যুক্ত হয়েছে (ঐতিহাসিক এন্ট্রি অপরিবর্তিত)।`
          : `Appended immutable WORM tamper incident entry #${recorded.sequence} with forensic snapshot digest (historical rows preserved untouched).`,
      );
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to append WORM tamper incident.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReviewAi = async (inv: AiInvocationRecord, decision: 'APPROVED' | 'REJECTED') => {
    if (!activeTenantId || !sessionInfo) return;
    const notes = (reviewNotesMap[inv.id] || '').trim() || (decision === 'APPROVED' ? 'Verified by analyst' : 'Rejected by analyst');
    setBusyAction(`ai_${inv.id}`);
    setErrorBanner(null);
    try {
      await reviewAiInvocation({
        tenantId: activeTenantId,
        invocationId: inv.id,
        decision,
        reviewNotes: notes,
        actorRole: sessionInfo.identity.roles[0] || 'SOC_ANALYST',
      });
      await loadTenantDetails(activeTenantId, sessionInfo.identity.isPlatformAdmin);
      setSuccessBanner(`AI invocation ${inv.id} marked ${decision}.`);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'AI review decision failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const isAdmin = Boolean(sessionInfo?.identity.isPlatformAdmin);
  const activeTenant = tenants.find((t) => t.tenantId === activeTenantId) || null;

  return (
    <div className="space-y-6">
      {/* Header & Tenant Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="text-xs font-mono text-[var(--status-success)]">
            REAL · PHASE 1 PLATFORM FOUNDATION · LIVE PERSISTENCE
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
            {bn
              ? 'সভরেন প্ল্যাটফর্ম ফাউন্ডেশন ও গভর্নেন্স'
              : 'Sovereign Platform Foundation & Governance'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {bn
              ? 'ক্রিপ্টোগ্রাফিক সেশন যাচাই, টেন্যান্ট আইসোলেশন, RBAC, SHA-256 WORM অডিট চেইন এবং AI সাইন-অফ।'
              : 'Server-verified identity, tenant isolation, RBAC bindings, SHA-256 WORM audit ledger, and AI review governance.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tenants.length > 0 && (
            <select
              aria-label="Active Sovereign Tenant"
              value={activeTenantId}
              onChange={(e) => void handleSelectTenant(e.target.value)}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              {tenants.map((t) => (
                <option key={t.tenantId} value={t.tenantId}>
                  {t.slug} ({t.classificationBoundary})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshAll()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'ফাউন্ডেশন ও আইডেন্টিটি গভর্নেন্স প্রবাহ' : 'Foundation & Identity Governance Workflow'}
        description={
          bn
            ? 'প্রতিটি টেন্যান্ট সীমা, সংস্থা যাচাইকরণ, RBAC রোল এবং AI আউটপুট WORM অডিট চেইনের মাধ্যমে সার্ভার-যাচাইকৃত।'
            : 'Every tenant enclave, organization verification, RBAC binding, and AI sign-off is verified server-side and sealed in the SHA-256 WORM ledger.'
        }
        steps={
          bn
            ? ['সেশন ও টেন্যান্ট যাচাই', 'সংস্থা নিবন্ধন (CANDIDATE)', 'রোল ও অনুমোদন নির্ধারণ', 'WORM অডিট যাচাই']
            : ['Verify Session & Tenant', 'Register Orgs (Candidate)', 'Manage RBAC & Approvals', 'Verify WORM Chain']
        }
      />

      {/* Feedback Banners */}
      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="font-mono break-all">{errorBanner}</span>
        </div>
      )}

      {successBanner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3.5 text-xs text-[var(--status-success)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* Sub-Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            ['session', bn ? 'সেশন ও টেন্যান্ট' : 'Session & Tenants', ShieldCheck],
            ['orgs_rbac', bn ? 'সংস্থা ও RBAC' : 'Organizations & RBAC', Building2],
            ['server_rbac', bn ? 'অ্যাডমিন RBAC ও অনুমোদন' : 'Admin RBAC & Approvals', Users],
            ['audit', bn ? 'WORM অডিট চেইন' : 'WORM Audit Ledger', Activity],
            ['ai_governance', bn ? 'AI গেটওয়ে রিভিউ' : 'AI Gateway Reviews', Sparkles],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] border border-transparent'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* Empty Tenant Bootstrap Prompt */}
          {tenants.length === 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-3">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'কোনো সক্রিয় সভরেন টেন্যান্ট পাওয়া যায়নি' : 'No Sovereign Tenant Initialized Yet'}
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                {isAdmin
                  ? bn
                    ? 'আপনি প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেটর হিসেবে যাচাইকৃত। নিচের বোতামে ক্লিক করে প্রথম সভরেন পাইলট টেন্যান্ট এবং জেনেসিস SHA-256 অডিট চেইন তৈরি করুন।'
                    : 'You are verified as Platform Administrator. Click below to explicitly initialize the Bangladesh Sovereign Pilot tenant and its Genesis SHA-256 audit entry.'
                  : bn
                    ? 'আপনার অ্যাকাউন্টটি এখনো কোনো টেন্যান্টে যুক্ত নয়। প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেটরের মাধ্যমে আপনার UID যুক্ত করুন।'
                    : 'Your verified account is not yet bound to a tenant. Share your UID from Session Details with a Platform Administrator to receive a least-privilege role binding.'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  disabled={busyAction === 'bootstrap_pilot'}
                  onClick={() => void handleBootstrapPilotTenant()}
                  className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>
                    {busyAction === 'bootstrap_pilot'
                      ? bn
                        ? 'তৈরি হচ্ছে...'
                        : 'Initializing...'
                      : bn
                        ? 'সভরেন পাইলট টেন্যান্ট তৈরি করুন'
                        : 'Initialize Sovereign Pilot Tenant'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* TAB 1: SESSION & TENANTS */}
          {subTab === 'session' && sessionInfo && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {bn ? 'সার্ভার-যাচাইকৃত অপারেটর সেশন' : 'Server-Verified Operator Identity'}
                  </h2>
                  <span className="text-[11px] font-mono text-[var(--status-success)]">REAL</span>
                </div>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
                    <dt className="text-[var(--text-muted)]">Operator UID</dt>
                    <dd className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[var(--text-primary)] truncate">{sessionInfo.identity.uid}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard
                            .writeText(sessionInfo.identity.uid)
                            .then(() => {
                              setCopiedSessionUid(true);
                              setTimeout(() => setCopiedSessionUid(false), 1800);
                            })
                            .catch(() => undefined);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-0.5 text-[11px] font-mono text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer shrink-0"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedSessionUid ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
                      </button>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
                    <dt className="text-[var(--text-muted)]">Verified Email</dt>
                    <dd className="font-mono text-[var(--text-primary)] truncate">{sessionInfo.identity.email}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
                    <dt className="text-[var(--text-muted)]">Server Roles</dt>
                    <dd className="font-mono text-[var(--accent-primary)]">{sessionInfo.identity.roles.join(' · ')}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
                    <dt className="text-[var(--text-muted)]">Role Source & MFA</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {sessionInfo.identity.roleSource || 'SERVER_IDENTITY'} ·{' '}
                      {sessionInfo.identity.mfaVerified ? 'MFA_VERIFIED' : 'STANDARD_SESSION'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
                    <dt className="text-[var(--text-muted)]">Trust Zone</dt>
                    <dd className="font-mono text-[var(--text-primary)]">{sessionInfo.trustZone}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
                    <dt className="text-[var(--text-muted)]">Correlation ID</dt>
                    <dd className="font-mono text-[var(--text-secondary)] truncate">{sessionInfo.correlationId}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1">
                    <dt className="text-[var(--text-muted)]">Token Expiry</dt>
                    <dd className="font-mono tabular-nums text-[var(--text-secondary)]">
                      {new Date(sessionInfo.identity.expiresAtIso).toLocaleString()}
                    </dd>
                  </div>
                </dl>
                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {bn
                      ? 'নতুন রোল চাইতে বা পেন্ডিং রিকোয়েস্ট অনুমোদন করতে RBAC প্যানেল খুলুন।'
                      : 'Submit a role request or approve pending team requests in Admin RBAC & Approvals.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubTab('server_rbac')}
                    className="inline-flex items-center gap-1.5 rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary)] hover:opacity-90 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>{bn ? 'রোল রিকোয়েস্ট ও অনুমোদন' : 'Role Requests & Approvals'}</span>
                  </button>
                </div>
              </section>

              <section className="lg:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {bn ? 'ফেজ ১ নিরাপত্তা নিয়ন্ত্রণ ও গেট স্ট্যাটাস' : 'Phase 1 Controls & Roadmap Gates'}
                  </h2>
                  <span className="text-[11px] font-mono text-[var(--status-info)]">
                    {readiness?.aiProviderConfigured ? 'AI KEY ACTIVE' : 'AI KEY NOT SET'}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {readiness?.activeControls.map((ctrl) => (
                    <div
                      key={ctrl.id}
                      className="flex items-start justify-between gap-3 py-1.5 border-b border-[var(--border-subtle)]"
                    >
                      <div>
                        <div className="font-mono text-[var(--text-primary)]">{ctrl.id}</div>
                        <div className="text-[var(--text-secondary)] text-[11px] mt-0.5">{ctrl.detail}</div>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--status-success)] shrink-0">
                        {ctrl.status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {runtimeStack && (
                <section className="lg:col-span-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {bn
                          ? 'সভরেন আর্কিটেকচার স্ট্যাক (লাইভ রানটাইম বনাম অন-প্রেম আর্টিফ্যাক্ট)'
                          : 'Sovereign Architecture Stack (Live Runtime vs On-Premises Artifacts)'}
                      </h2>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono">
                        AI Mode: {runtimeStack.activeRuntime.aiProviderMode} ({runtimeStack.activeRuntime.aiModel}) · DB: {runtimeStack.activeRuntime.databaseEngine}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--status-info)]">
                      {bn ? 'রিয়েল ডিস্ক ও রানটাইম ইন্সপেকশন' : 'VERIFIED STACK MATRIX'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {runtimeStack.layers.map((layer) => (
                      <div
                        key={layer.layerId}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {bn ? layer.titleBn : layer.titleEn}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 ${
                              layer.status === 'LIVE_ACTIVE'
                                ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                                : layer.status === 'REPO_ARTIFACTS_READY'
                                  ? 'bg-[var(--status-info-bg)] text-[var(--status-info)] border-[var(--status-info-border)]'
                                  : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]'
                            }`}
                          >
                            {layer.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          <span className="font-mono text-[var(--text-muted)]">RUNTIME: </span>
                          {layer.activeStackSummary}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          <span className="font-mono text-[var(--text-muted)]">ON-PREM REPO: </span>
                          {layer.repoArtifactsSummary}
                        </div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                          {layer.verifiedPaths.join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Create New Tenant (Platform Admin Only) */}
              {isAdmin && (
                <section className="lg:col-span-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {bn ? 'নতুন সভরেন টেন্যান্ট তৈরি করুন' : 'Create New Sovereign Tenant Boundary'}
                  </h2>
                  <form onSubmit={(e) => void handleCreateTenant(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <input
                      type="text"
                      value={newTenantSlug}
                      onChange={(e) => setNewTenantSlug(e.target.value)}
                      placeholder="slug (e.g. bb-soc)"
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newTenantNameEn}
                      onChange={(e) => setNewTenantNameEn(e.target.value)}
                      placeholder="Tenant Name (English)"
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newTenantNameBn}
                      onChange={(e) => setNewTenantNameBn(e.target.value)}
                      placeholder="টেন্যান্টের নাম (বাংলা)"
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <select
                      value={newTenantBoundary}
                      onChange={(e) => setNewTenantBoundary(e.target.value as ClassificationBoundary)}
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      <option value="PUBLIC">PUBLIC</option>
                      <option value="OFFICIAL">OFFICIAL</option>
                      <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                      <option value="RESTRICTED">RESTRICTED</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busyAction === 'create_tenant'}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{bn ? 'টেন্যান্ট তৈরি' : 'Create Tenant'}</span>
                    </button>
                  </form>
                </section>
              )}
            </div>
          )}

          {/* TAB 2: ORGANIZATIONS & RBAC */}
          {subTab === 'orgs_rbac' && activeTenant && (
            <div className="space-y-6">
              {/* Organizations */}
              <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {bn ? 'টেন্যান্টভুক্ত সংস্থাসমূহ (CANDIDATE-প্রথম)' : 'Tenant Organizations (Candidate-First)'}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {bn
                        ? 'প্রতিটি নতুন সংস্থা CANDIDATE হিসেবে শুরু হয় এবং যাচাই ছাড়া কোনো স্ক্যানিং অনুমোদিত নয়।'
                        : 'Every new organization enters as CANDIDATE. Verification is audited in the WORM ledger.'}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {organizations.length} {bn ? 'টি রেকর্ড' : 'records'}
                  </span>
                </div>

                {isAdmin && (
                  <form
                    onSubmit={(e) => void handleCreateOrganization(e)}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 bg-[var(--surface-secondary)] p-3.5 rounded-md border border-[var(--border-subtle)]"
                  >
                    <input
                      type="text"
                      value={orgCode}
                      onChange={(e) => setOrgCode(e.target.value)}
                      placeholder="CODE (e.g. BB-CORE)"
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={orgNameEn}
                      onChange={(e) => setOrgNameEn(e.target.value)}
                      placeholder="Organization Name (EN)"
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={orgNameBn}
                      onChange={(e) => setOrgNameBn(e.target.value)}
                      placeholder="প্রতিষ্ঠানের নাম (বাংলা)"
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <select
                      value={orgType}
                      onChange={(e) => setOrgType(e.target.value as OrgType)}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      {ORG_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={orgSector}
                        onChange={(e) => setOrgSector(e.target.value)}
                        placeholder="Sector"
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                      <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={orgIsCii}
                          onChange={(e) => setOrgIsCii(e.target.checked)}
                          className="accent-[var(--accent-primary)]"
                        />
                        CII
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={busyAction === 'create_org'}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{bn ? 'নিবন্ধন' : 'Register'}</span>
                    </button>
                  </form>
                )}

                {organizations.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                    {bn
                      ? 'এই টেন্যান্টে এখনো কোনো সংস্থা নিবন্ধিত হয়নি।'
                      : 'No organizations registered in this tenant yet.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                        <tr>
                          <th scope="col" className="py-2.5 pr-4">Code</th>
                          <th scope="col" className="py-2.5 pr-4">Organization</th>
                          <th scope="col" className="py-2.5 pr-4">Type · Sector</th>
                          <th scope="col" className="py-2.5 pr-4">Provenance</th>
                          <th scope="col" className="py-2.5 pr-4">Verification</th>
                          {isAdmin && <th scope="col" className="py-2.5 text-right">{bn ? 'অ্যাকশন' : 'Workflow'}</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {organizations.map((org) => (
                          <tr key={org.id} className="hover:bg-[var(--surface-secondary)]">
                            <td className="py-3 pr-4 font-mono text-[var(--accent-primary)]">{org.code}</td>
                            <td className="py-3 pr-4">
                              <div className="font-medium text-[var(--text-primary)]">{bn ? org.nameBn : org.nameEn}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">{bn ? org.nameEn : org.nameBn}</div>
                            </td>
                            <td className="py-3 pr-4 font-mono text-[var(--text-secondary)]">
                              {org.orgType} · {org.sector} {org.isCii ? '· CII' : ''}
                            </td>
                            <td className="py-3 pr-4 font-mono text-[var(--status-success)]">{org.provenance}</td>
                            <td className="py-3 pr-4 font-mono">
                              <span
                                className={
                                  org.verificationStatus === 'VERIFIED'
                                    ? 'text-[var(--status-success)]'
                                    : org.verificationStatus === 'DISPUTED'
                                      ? 'text-[var(--status-danger)]'
                                      : 'text-[var(--status-warning)]'
                                }
                              >
                                {org.verificationStatus}
                              </span>
                            </td>
                            {isAdmin && (
                              <td className="py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {org.verificationStatus !== 'VERIFIED' && (
                                    <button
                                      type="button"
                                      disabled={busyAction === `org_${org.id}`}
                                      onClick={() => void handleUpdateOrgStatus(org, 'VERIFIED')}
                                      className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-1 text-[11px] font-medium text-[var(--status-success)] hover:opacity-85 cursor-pointer"
                                    >
                                      {bn ? 'যাচাইকৃত' : 'Verify'}
                                    </button>
                                  )}
                                  {org.verificationStatus !== 'DISPUTED' && (
                                    <button
                                      type="button"
                                      disabled={busyAction === `org_${org.id}`}
                                      onClick={() => void handleUpdateOrgStatus(org, 'DISPUTED')}
                                      className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-1 text-[11px] font-medium text-[var(--status-warning)] hover:opacity-85 cursor-pointer"
                                    >
                                      {bn ? 'বিতর্কিত' : 'Dispute'}
                                    </button>
                                  )}
                                  {confirmDeleteOrgId === org.id ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busyAction === `org_${org.id}`}
                                        onClick={() => void handleDeleteOrganization(org)}
                                        className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--status-danger)] hover:opacity-85 disabled:opacity-50 cursor-pointer"
                                      >
                                        {bn ? 'নিশ্চিত করুন' : 'Confirm'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyAction === `org_${org.id}`}
                                        onClick={() => setConfirmDeleteOrgId(null)}
                                        className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
                                      >
                                        {bn ? 'বাতিল' : 'Cancel'}
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busyAction === `org_${org.id}`}
                                      onClick={() => setConfirmDeleteOrgId(org.id)}
                                      title={bn ? 'সংস্থা মুছুন' : 'Delete organization'}
                                      className="inline-flex items-center gap-1 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-1 text-[11px] font-medium text-[var(--status-danger)] hover:opacity-85 disabled:opacity-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>{bn ? 'মুছুন' : 'Delete'}</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* RBAC Memberships */}
              <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {bn ? 'টেন্যান্ট RBAC রোল বাইন্ডিং' : 'Tenant RBAC Role Bindings'}
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-[var(--text-muted)]">
                    {activeTenant.slug}
                  </span>
                </div>

                {isAdmin && (
                  <form
                    onSubmit={(e) => void handleAssignRole(e)}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-[var(--surface-secondary)] p-3.5 rounded-md border border-[var(--border-subtle)]"
                  >
                    <input
                      type="text"
                      value={memberUidInput}
                      onChange={(e) => setMemberUidInput(e.target.value)}
                      placeholder="Operator Firebase UID"
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={memberLabelInput}
                      onChange={(e) => setMemberLabelInput(e.target.value)}
                      placeholder="Display Label (Non-PII)"
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <select
                      value={memberRoleInput}
                      onChange={(e) => setMemberRoleInput(e.target.value as TenantRole)}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      {TENANT_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={memberReasonInput}
                      onChange={(e) => setMemberReasonInput(e.target.value)}
                      placeholder="Audit Justification"
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'assign_role'}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{bn ? 'রোল নির্ধারণ' : 'Assign Role'}</span>
                    </button>
                  </form>
                )}

                {memberships.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    {isAdmin
                      ? bn
                        ? 'কোনো মেম্বারশিপ তালিকাভুক্ত নেই।'
                        : 'No memberships recorded for this tenant.'
                      : bn
                        ? 'মেম্বারশিপ তালিকা শুধুমাত্র টেন্যান্ট অ্যাডমিনের জন্য দৃশ্যমান।'
                        : 'Membership directory is restricted to Tenant Administrators.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                        <tr>
                          <th scope="col" className="py-2 pr-4">Label</th>
                          <th scope="col" className="py-2 pr-4">UID</th>
                          <th scope="col" className="py-2 pr-4">Role</th>
                          <th scope="col" className="py-2 pr-4">Status</th>
                          <th scope="col" className="py-2 pr-4">Audit Reason</th>
                          {isAdmin && <th scope="col" className="py-2 text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {memberships.map((m) => (
                          <tr key={m.memberUid} className="hover:bg-[var(--surface-secondary)]">
                            <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">{m.displayLabel}</td>
                            <td className="py-2.5 pr-4 font-mono text-[var(--text-muted)]">{m.memberUid.slice(0, 14)}…</td>
                            <td className="py-2.5 pr-4 font-mono text-[var(--accent-primary)]">{m.role}</td>
                            <td className="py-2.5 pr-4 font-mono">
                              <span className={m.status === 'ACTIVE' ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}>
                                {m.status}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 text-[var(--text-secondary)] max-w-xs truncate">{m.reason}</td>
                            {isAdmin && (
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  disabled={busyAction === `revoke_${m.memberUid}` || m.memberUid === sessionInfo?.identity.uid}
                                  onClick={() => void handleRevokeMember(m)}
                                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--status-warning)] hover:text-[var(--status-warning)] disabled:opacity-40 cursor-pointer"
                                >
                                  {m.status === 'ACTIVE' ? (bn ? 'বাতিল' : 'Revoke') : bn ? 'পুনঃসক্রিয়' : 'Reinstate'}
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: WORM AUDIT LEDGER & VERIFIER */}
          {subTab === 'audit' && activeTenant && (
            <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {bn
                      ? 'WORM SHA-256 অডিট লেজার ও সার্ভার ভেরিফায়ার'
                      : 'WORM SHA-256 Audit Ledger & Server Verifier'}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {bn
                      ? 'প্রতিটি এন্ট্রি অপরিবর্তনীয় (update/delete নিষিদ্ধ) এবং সার্ভার থেকে ক্রিপ্টোগ্রাফিকভাবে যাচাইযোগ্য।'
                      : 'Strict append-only WORM ledger (updates and deletions denied). Recompute cryptographic hash-chain links server-side on demand.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction === 'verify_audit' || auditEvents.length === 0}
                    onClick={() => void handleRunAuditVerification()}
                    className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {busyAction === 'verify_audit'
                        ? bn
                          ? 'সার্ভারে যাচাই হচ্ছে...'
                          : 'Verifying on Server...'
                        : bn
                          ? 'SHA-256 চেইন যাচাই করুন'
                          : 'Verify SHA-256 Chain'}
                    </span>
                  </button>

                  {auditVerify?.status === 'TAMPER_DETECTED' && (
                    <>
                      <button
                        type="button"
                        disabled={busyAction === 'record_tamper_incident'}
                        onClick={() => void handleRecordTamperIncident()}
                        className="inline-flex items-center gap-2 rounded-md bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] px-3.5 py-2 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <AlertTriangle className="h-4 w-4" />
                        <span>
                          {busyAction === 'record_tamper_incident'
                            ? bn
                              ? 'ইনসিডেন্ট লগ হচ্ছে...'
                              : 'Logging Incident...'
                            : bn
                              ? 'WORM ট্যাম্পার ইনসিডেন্ট লগ করুন'
                              : 'Log WORM Tamper Incident'}
                        </span>
                      </button>

                      {(auditVerify.orphanedDuplicatesCount ?? 0) > 0 && (
                        <button
                          type="button"
                          disabled={busyAction === 'reconcile_audit'}
                          onClick={() => void handleReconcileAuditChain()}
                          className="inline-flex items-center gap-2 rounded-md bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] px-3.5 py-2 text-xs font-semibold text-[var(--status-warning)] hover:bg-[var(--surface-hover)] disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <RefreshCw className={`h-4 w-4 ${busyAction === 'reconcile_audit' ? 'animate-spin' : ''}`} />
                          <span>
                            {busyAction === 'reconcile_audit'
                              ? bn
                                ? 'যাচাই হচ্ছে...'
                                : 'Checking Forks...'
                              : bn
                                ? 'ডুপ্লিকেট ফর্ক পুনর্মিলন'
                                : 'Strict Fork Reconcile'}
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {auditVerify && (
                <div
                  className={`rounded-md border p-4 text-xs space-y-2.5 ${
                    auditVerify.status === 'VERIFIED'
                      ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                      : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono font-semibold">
                    <span>
                      {auditVerify.status === 'VERIFIED'
                        ? `VERIFIED · ${auditVerify.checkedCount} sequential entries unbroken`
                        : `TAMPER_DETECTED · ${auditVerify.brokenSequences.length} integrity violation(s)`}
                    </span>
                    <span className="tabular-nums text-[11px] opacity-80">{auditVerify.correlationId}</span>
                  </div>
                  <div className="font-mono text-[11px] opacity-90 break-all">
                    Checkpoint Root SHA-256: {auditVerify.checkpointRootSha256}
                  </div>
                  {auditVerify.brokenSequences.length > 0 && (
                    <ul className="list-disc list-inside pt-1">
                      {auditVerify.brokenSequences.map((b, idx) => (
                        <li key={idx}>
                          Seq #{b.sequence}: {b.reason}
                        </li>
                      ))}
                    </ul>
                  )}

                  {auditVerify.forensicDiffs && auditVerify.forensicDiffs.length > 0 && (
                    <div className="pt-2 border-t border-[var(--status-danger-border)]/50 space-y-3">
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-wide">
                        Forensic Diff Snapshot (Read-Only · Historical WORM Rows Preserved)
                      </div>
                      {auditVerify.forensicDiffs.map((diff, idx) => (
                        <div
                          key={`${diff.sequence}-${idx}`}
                          className="rounded border border-[var(--status-danger-border)]/60 bg-[var(--surface)] p-3 text-[11px] font-mono text-[var(--text-primary)] space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--status-danger)]">
                              Seq #{diff.sequence} · {diff.diagnosticVerdict}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard
                                  .writeText(JSON.stringify(diff, null, 2))
                                  .then(() => {
                                    setCopiedForensicDiffSeq(diff.sequence);
                                    setTimeout(() => setCopiedForensicDiffSeq(null), 2000);
                                  })
                                  .catch(() => undefined);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-0.5 text-[10px] text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                              <span>
                                {copiedForensicDiffSeq === diff.sequence ? 'Copied Diff JSON' : 'Copy Diff JSON'}
                              </span>
                            </button>
                          </div>
                          <div className="font-sans text-[11px] text-[var(--text-secondary)]">
                            {diff.driftHint}
                          </div>
                          <div className="break-all">
                            <span className="text-[var(--text-muted)]">Stored entryHash:     </span>
                            <span className="text-[var(--status-danger)]">{diff.storedEntryHash}</span>
                          </div>
                          <div className="break-all">
                            <span className="text-[var(--text-muted)]">Recomputed entryHash: </span>
                            <span className="text-[var(--status-success)]">{diff.recomputedEntryHash}</span>
                          </div>
                          <div className="break-all">
                            <span className="text-[var(--text-muted)]">
                              Linkage (Seq #{diff.prevSequence ?? 'GENESIS'} → #{diff.sequence} → #{diff.nextSequence ?? 'HEAD'}):{' '}
                            </span>
                            <span>
                              prevMatch={String(diff.storedPrevHash === diff.expectedPrevHash)} · nextLinksToStoredHash=
                              {String(diff.nextLinksToStoredHash)}
                            </span>
                          </div>
                          <details className="pt-1">
                            <summary className="cursor-pointer text-[var(--accent-primary)]">
                              Inspect Canonical Hashed Payload (Snapshot SHA-256: {diff.forensicSnapshotSha256.slice(0, 16)}…)
                            </summary>
                            <pre
                              tabIndex={0}
                              aria-label="Canonical hashed payload"
                              className="mt-1.5 overflow-x-auto whitespace-pre-wrap break-all rounded bg-[var(--surface-secondary)] p-2 text-[10px] text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                            >
                              {diff.canonicalPayload}
                            </pre>
                          </details>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {auditEvents.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  {bn ? 'কোনো অডিট ইভেন্ট এখনো নথিভুক্ত হয়নি।' : 'No audit events recorded for this tenant yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                      <tr>
                        <th scope="col" className="py-2 pr-3">Seq</th>
                        <th scope="col" className="py-2 pr-3">Action</th>
                        <th scope="col" className="py-2 pr-3">Decision</th>
                        <th scope="col" className="py-2 pr-3">Actor Role</th>
                        <th scope="col" className="py-2 pr-3">Summary</th>
                        <th scope="col" className="py-2">Entry Hash (SHA-256)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
                      {[...auditEvents].reverse().map((ev) => (
                        <tr key={ev.id} className="hover:bg-[var(--surface-secondary)]">
                          <td className="py-2.5 pr-3 tabular-nums text-[var(--text-muted)]">#{ev.sequence}</td>
                          <td className="py-2.5 pr-3 text-[var(--accent-primary)]">{ev.action}</td>
                          <td className="py-2.5 pr-3">
                            <span className={ev.decision === 'ALLOW' ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}>
                              {ev.decision}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{ev.actorRole}</td>
                          <td className="py-2.5 pr-3 font-sans text-[var(--text-secondary)] max-w-md">{ev.summary}</td>
                          <td className="py-2.5 text-[var(--text-muted)] tabular-nums">
                            {ev.entryHash.slice(0, 14)}…{ev.entryHash.slice(-8)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TAB 4: AI GATEWAY GOVERNANCE QUEUE */}
          {subTab === 'ai_governance' && activeTenant && (
            <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {bn
                      ? 'সভরেন AI ইনভোকেশন ও হিউম্যান সাইন-অফ কিউ'
                      : 'Sovereign AI Invocations & Human Sign-Off Queue'}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {bn
                      ? 'প্রতিটি AI বিশ্লেষণের SHA-256 প্রোভেন্যান্স, PII রিডাকশন কাউন্ট এবং অ্যানালিস্ট অনুমোদন।'
                      : 'Every AI output records input/output SHA-256 digests, redaction count, and mandatory non-self human review.'}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {aiInvocations.length} {bn ? 'টি ইনভোকেশন' : 'invocations'}
                </span>
              </div>

              {aiInvocations.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)] space-y-2">
                  <Lock className="h-6 w-6 text-[var(--text-muted)] mx-auto" />
                  <div>
                    {bn
                      ? 'এখনো কোনো AI ইনভোকেশন রেকর্ড হয়নি। AI ফরেনসিক স্টুডিও থেকে একটি বিশ্লেষণ চালালে তা এখানে রিভিউর জন্য যুক্ত হবে।'
                      : 'No AI invocations logged yet. Run an analysis in the AI Forensic Studio to record a governed invocation here.'}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {aiInvocations.map((inv) => {
                    const isSelf = inv.actorUid === sessionInfo?.identity.uid;
                    const canReview = inv.reviewStatus === 'PENDING_REVIEW' && (!isSelf || isAdmin);
                    return (
                      <div
                        key={inv.id}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[var(--accent-primary)] font-semibold">{inv.mode}</span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--text-primary)]">{inv.scenarioKey}</span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--status-warning)]">{inv.classificationTier}</span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--text-muted)] tabular-nums">
                              Redacted: {inv.redactedCount}
                            </span>
                          </div>
                          <span
                            className={`font-semibold ${
                              inv.reviewStatus === 'APPROVED'
                                ? 'text-[var(--status-success)]'
                                : inv.reviewStatus === 'REJECTED'
                                  ? 'text-[var(--status-danger)]'
                                  : 'text-[var(--status-warning)]'
                            }`}
                          >
                            {inv.reviewStatus}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                          <div className="truncate">Model: {inv.modelId} ({inv.promptVersion})</div>
                          <div className="truncate">Input SHA-256: {inv.inputSha256}</div>
                          <div className="truncate">Output SHA-256: {inv.outputSha256}</div>
                          <div className="truncate">
                            Created: {new Date(inv.createdAtMs).toLocaleString()}
                          </div>
                        </div>

                        {inv.reviewStatus !== 'PENDING_REVIEW' ? (
                          <div className="text-xs text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                            <span className="font-mono text-[var(--text-muted)]">Reviewed By {inv.reviewedBy.slice(0, 12)}…:</span>{' '}
                            {inv.reviewNotes}
                          </div>
                        ) : canReview ? (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                            <input
                              type="text"
                              value={reviewNotesMap[inv.id] || ''}
                              onChange={(e) =>
                                setReviewNotesMap((prev) => ({ ...prev, [inv.id]: e.target.value }))
                              }
                              placeholder={bn ? 'অ্যানালিস্ট রিভিউ নোট লিখুন...' : 'Enter analyst sign-off rationale...'}
                              className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busyAction === `ai_${inv.id}`}
                              onClick={() => void handleReviewAi(inv, 'APPROVED')}
                              className="inline-flex items-center justify-center gap-1 rounded bg-[var(--status-success)] px-3 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{bn ? 'অনুমোদন' : 'Approve'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `ai_${inv.id}`}
                              onClick={() => void handleReviewAi(inv, 'REJECTED')}
                              className="inline-flex items-center justify-center gap-1 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>{bn ? 'প্রত্যাখ্যান' : 'Reject'}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="text-[11px] text-[var(--status-warning)] pt-2 border-t border-[var(--border-subtle)]">
                            {bn
                              ? 'ফোর-আইজ নীতি: নিজের তৈরি AI আউটপুট অন্য একজন অনুমোদিত অ্যানালিস্ট দ্বারা রিভিউ করতে হবে।'
                              : 'Four-eyes separation: another authorized reviewer must approve this invocation.'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 5: SERVER RBAC, ROLE REQUESTS & FOUR-EYES APPROVALS */}
          {subTab === 'server_rbac' && sessionInfo && (
            <ServerRbacGovernanceTab
              locale={locale}
              currentUid={sessionInfo.identity.uid}
              currentEmail={sessionInfo.identity.email}
              isPlatformAdmin={isAdmin}
              currentRoles={sessionInfo.identity.roles}
              roleSource={sessionInfo.identity.roleSource}
              mfaVerified={sessionInfo.identity.mfaVerified}
              tenants={tenants}
              activeTenantId={activeTenantId}
              onRefreshFoundation={refreshAll}
            />
          )}
        </>
      )}
    </div>
  );
};
