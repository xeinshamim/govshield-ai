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
} from 'lucide-react';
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
  listTenantMemberships,
  listTenantOrganizations,
  OrganizationRecord,
  OrgType,
  OrgVerificationStatus,
  PlatformReadinessResponse,
  reviewAiInvocation,
  TenantMembershipRecord,
  TenantRecord,
  TenantRole,
  updateOrganizationVerification,
  upsertTenantMembership,
  VerifiedSessionResponse,
  verifyTenantAuditChain,
} from '../../lib/foundationStore';
import { fetchLiveRuntimeStack, LiveRuntimeStackResult } from '../../lib/liveOpsClient';
import { auth, requireVerifiedAuthUid } from '../../lib/firebase';

type FoundationSubTab = 'session' | 'orgs_rbac' | 'audit' | 'ai_governance';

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
    try {
      const result = await verifyTenantAuditChain(activeTenantId, auditEvents);
      setAuditVerify(result);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Audit chain verification failed.');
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="text-xs font-mono text-emerald-400">
            REAL · PHASE 1 PLATFORM FOUNDATION · LIVE PERSISTENCE
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100 mt-1">
            {bn
              ? 'সভরেন প্ল্যাটফর্ম ফাউন্ডেশন ও গভর্নেন্স'
              : 'Sovereign Platform Foundation & Governance'}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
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
              className="rounded-md border border-slate-700 bg-[#0B1220] px-3 py-1.5 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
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
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111C2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500 hover:text-cyan-300 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-red-500/40 bg-red-950/30 p-3.5 text-xs text-red-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <span className="font-mono break-all">{errorBanner}</span>
        </div>
      )}

      {successBanner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 p-3.5 text-xs text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* Sub-Navigation */}
      <div className="flex flex-wrap gap-1 border-b border-slate-800 pb-3">
        {(
          [
            ['session', bn ? 'সেশন ও টেন্যান্ট' : 'Session & Tenants', ShieldCheck],
            ['orgs_rbac', bn ? 'সংস্থা ও RBAC' : 'Organizations & RBAC', Building2],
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
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-[#111C2E] border border-transparent'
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <div className="h-44 rounded-lg border border-slate-800 bg-[#111C2E]" />
          <div className="h-44 rounded-lg border border-slate-800 bg-[#111C2E]" />
        </div>
      ) : (
        <>
          {/* Empty Tenant Bootstrap Prompt */}
          {tenants.length === 0 && (
            <div className="rounded-lg border border-slate-800 bg-[#111C2E] p-6 space-y-3">
              <div className="text-sm font-semibold text-slate-100">
                {bn ? 'কোনো সক্রিয় সভরেন টেন্যান্ট পাওয়া যায়নি' : 'No Sovereign Tenant Initialized Yet'}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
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
                  className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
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
              <section className="lg:col-span-6 rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h2 className="text-sm font-semibold text-slate-100">
                    {bn ? 'সার্ভার-যাচাইকৃত সেশন (/api/v1/me)' : 'Server-Verified Identity (/api/v1/me)'}
                  </h2>
                  <span className="text-[11px] font-mono text-emerald-400">REAL</span>
                </div>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-800/70">
                    <dt className="text-slate-400">Operator UID</dt>
                    <dd className="font-mono text-slate-200 truncate">{sessionInfo.identity.uid}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-800/70">
                    <dt className="text-slate-400">Verified Email</dt>
                    <dd className="font-mono text-slate-200 truncate">{sessionInfo.identity.email}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-800/70">
                    <dt className="text-slate-400">Server Roles</dt>
                    <dd className="font-mono text-cyan-300">{sessionInfo.identity.roles.join(' · ')}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-800/70">
                    <dt className="text-slate-400">Trust Zone</dt>
                    <dd className="font-mono text-slate-200">{sessionInfo.trustZone}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-800/70">
                    <dt className="text-slate-400">Correlation ID</dt>
                    <dd className="font-mono text-slate-300 truncate">{sessionInfo.correlationId}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1">
                    <dt className="text-slate-400">Token Expiry</dt>
                    <dd className="font-mono tabular-nums text-slate-300">
                      {new Date(sessionInfo.identity.expiresAtIso).toLocaleString()}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="lg:col-span-6 rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h2 className="text-sm font-semibold text-slate-100">
                    {bn ? 'ফেজ ১ নিরাপত্তা নিয়ন্ত্রণ ও গেট স্ট্যাটাস' : 'Phase 1 Controls & Roadmap Gates'}
                  </h2>
                  <span className="text-[11px] font-mono text-cyan-400">
                    {readiness?.aiProviderConfigured ? 'AI KEY ACTIVE' : 'AI KEY NOT SET'}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {readiness?.activeControls.map((ctrl) => (
                    <div
                      key={ctrl.id}
                      className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-800/60"
                    >
                      <div>
                        <div className="font-mono text-slate-200">{ctrl.id}</div>
                        <div className="text-slate-400 text-[11px] mt-0.5">{ctrl.detail}</div>
                      </div>
                      <span className="font-mono text-[11px] text-emerald-400 shrink-0">
                        {ctrl.status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {runtimeStack && (
                <section className="lg:col-span-12 rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-100">
                        {bn
                          ? 'সভরেন আর্কিটেকচার স্ট্যাক (লাইভ রানটাইম বনাম অন-প্রেম আর্টিফ্যাক্ট)'
                          : 'Sovereign Architecture Stack (Live Runtime vs On-Premises Artifacts)'}
                      </h2>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                        AI Mode: {runtimeStack.activeRuntime.aiProviderMode} ({runtimeStack.activeRuntime.aiModel}) · DB: {runtimeStack.activeRuntime.databaseEngine}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-cyan-400">
                      {bn ? 'রিয়েল ডিস্ক ও রানটাইম ইন্সপেকশন' : 'VERIFIED STACK MATRIX'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {runtimeStack.layers.map((layer) => (
                      <div
                        key={layer.layerId}
                        className="rounded-md border border-slate-800 bg-[#0B1220] p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-100">
                            {bn ? layer.titleBn : layer.titleEn}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                              layer.status === 'LIVE_ACTIVE'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : layer.status === 'REPO_ARTIFACTS_READY'
                                  ? 'bg-cyan-500/15 text-cyan-300'
                                  : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {layer.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300">
                          <span className="font-mono text-slate-500">RUNTIME: </span>
                          {layer.activeStackSummary}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          <span className="font-mono text-slate-500">ON-PREM REPO: </span>
                          {layer.repoArtifactsSummary}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">
                          {layer.verifiedPaths.join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Create New Tenant (Platform Admin Only) */}
              {isAdmin && (
                <section className="lg:col-span-12 rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-slate-100">
                    {bn ? 'নতুন সভরেন টেন্যান্ট তৈরি করুন' : 'Create New Sovereign Tenant Boundary'}
                  </h2>
                  <form onSubmit={(e) => void handleCreateTenant(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <input
                      type="text"
                      value={newTenantSlug}
                      onChange={(e) => setNewTenantSlug(e.target.value)}
                      placeholder="slug (e.g. bb-soc)"
                      className="rounded-md border border-slate-700 bg-[#0B1220] px-3 py-2 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newTenantNameEn}
                      onChange={(e) => setNewTenantNameEn(e.target.value)}
                      placeholder="Tenant Name (English)"
                      className="rounded-md border border-slate-700 bg-[#0B1220] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newTenantNameBn}
                      onChange={(e) => setNewTenantNameBn(e.target.value)}
                      placeholder="টেন্যান্টের নাম (বাংলা)"
                      className="rounded-md border border-slate-700 bg-[#0B1220] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <select
                      value={newTenantBoundary}
                      onChange={(e) => setNewTenantBoundary(e.target.value as ClassificationBoundary)}
                      className="rounded-md border border-slate-700 bg-[#0B1220] px-3 py-2 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="PUBLIC">PUBLIC</option>
                      <option value="OFFICIAL">OFFICIAL</option>
                      <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                      <option value="RESTRICTED">RESTRICTED</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busyAction === 'create_tenant'}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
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
              <section className="rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">
                      {bn ? 'টেন্যান্টভুক্ত সংস্থাসমূহ (CANDIDATE-প্রথম)' : 'Tenant Organizations (Candidate-First)'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {bn
                        ? 'প্রতিটি নতুন সংস্থা CANDIDATE হিসেবে শুরু হয় এবং যাচাই ছাড়া কোনো স্ক্যানিং অনুমোদিত নয়।'
                        : 'Every new organization enters as CANDIDATE. Verification is audited in the WORM ledger.'}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {organizations.length} {bn ? 'টি রেকর্ড' : 'records'}
                  </span>
                </div>

                {isAdmin && (
                  <form
                    onSubmit={(e) => void handleCreateOrganization(e)}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 bg-[#0B1220] p-3.5 rounded-md border border-slate-800"
                  >
                    <input
                      type="text"
                      value={orgCode}
                      onChange={(e) => setOrgCode(e.target.value)}
                      placeholder="CODE (e.g. BB-CORE)"
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={orgNameEn}
                      onChange={(e) => setOrgNameEn(e.target.value)}
                      placeholder="Organization Name (EN)"
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={orgNameBn}
                      onChange={(e) => setOrgNameBn(e.target.value)}
                      placeholder="প্রতিষ্ঠানের নাম (বাংলা)"
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <select
                      value={orgType}
                      onChange={(e) => setOrgType(e.target.value as OrgType)}
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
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
                        className="w-full rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                      <label className="inline-flex items-center gap-1 text-[11px] text-slate-300 shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={orgIsCii}
                          onChange={(e) => setOrgIsCii(e.target.checked)}
                          className="accent-cyan-500"
                        />
                        CII
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={busyAction === 'create_org'}
                      className="inline-flex items-center justify-center gap-1.5 rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{bn ? 'নিবন্ধন' : 'Register'}</span>
                    </button>
                  </form>
                )}

                {organizations.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    {bn
                      ? 'এই টেন্যান্টে এখনো কোনো সংস্থা নিবন্ধিত হয়নি।'
                      : 'No organizations registered in this tenant yet.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400 font-mono">
                        <tr>
                          <th className="py-2.5 pr-4">Code</th>
                          <th className="py-2.5 pr-4">Organization</th>
                          <th className="py-2.5 pr-4">Type · Sector</th>
                          <th className="py-2.5 pr-4">Provenance</th>
                          <th className="py-2.5 pr-4">Verification</th>
                          {isAdmin && <th className="py-2.5 text-right">{bn ? 'অ্যাকশন' : 'Workflow'}</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {organizations.map((org) => (
                          <tr key={org.id} className="hover:bg-slate-800/30">
                            <td className="py-3 pr-4 font-mono text-cyan-300">{org.code}</td>
                            <td className="py-3 pr-4">
                              <div className="font-medium text-slate-100">{bn ? org.nameBn : org.nameEn}</div>
                              <div className="text-[11px] text-slate-400">{bn ? org.nameEn : org.nameBn}</div>
                            </td>
                            <td className="py-3 pr-4 font-mono text-slate-300">
                              {org.orgType} · {org.sector} {org.isCii ? '· CII' : ''}
                            </td>
                            <td className="py-3 pr-4 font-mono text-emerald-400">{org.provenance}</td>
                            <td className="py-3 pr-4 font-mono">
                              <span
                                className={
                                  org.verificationStatus === 'VERIFIED'
                                    ? 'text-emerald-400'
                                    : org.verificationStatus === 'DISPUTED'
                                      ? 'text-red-400'
                                      : 'text-amber-300'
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
                                      className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                                    >
                                      {bn ? 'যাচাইকৃত' : 'Verify'}
                                    </button>
                                  )}
                                  {org.verificationStatus !== 'DISPUTED' && (
                                    <button
                                      type="button"
                                      disabled={busyAction === `org_${org.id}`}
                                      onClick={() => void handleUpdateOrgStatus(org, 'DISPUTED')}
                                      className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 cursor-pointer"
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
                                        className="rounded border border-rose-500/60 bg-rose-600/25 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-600/40 disabled:opacity-50 cursor-pointer"
                                      >
                                        {bn ? 'নিশ্চিত করুন' : 'Confirm'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyAction === `org_${org.id}`}
                                        onClick={() => setConfirmDeleteOrgId(null)}
                                        className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-500 disabled:opacity-50 cursor-pointer"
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
                                      className="inline-flex items-center gap-1 rounded border border-rose-800/60 bg-rose-950/40 px-2 py-1 text-[11px] font-medium text-rose-300 hover:border-rose-500/60 hover:bg-rose-900/40 disabled:opacity-50 cursor-pointer"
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
              <section className="rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-cyan-400" />
                    <h2 className="text-sm font-semibold text-slate-100">
                      {bn ? 'টেন্যান্ট RBAC রোল বাইন্ডিং' : 'Tenant RBAC Role Bindings'}
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    {activeTenant.slug}
                  </span>
                </div>

                {isAdmin && (
                  <form
                    onSubmit={(e) => void handleAssignRole(e)}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-[#0B1220] p-3.5 rounded-md border border-slate-800"
                  >
                    <input
                      type="text"
                      value={memberUidInput}
                      onChange={(e) => setMemberUidInput(e.target.value)}
                      placeholder="Operator Firebase UID"
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={memberLabelInput}
                      onChange={(e) => setMemberLabelInput(e.target.value)}
                      placeholder="Display Label (Non-PII)"
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <select
                      value={memberRoleInput}
                      onChange={(e) => setMemberRoleInput(e.target.value as TenantRole)}
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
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
                      className="rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'assign_role'}
                      className="inline-flex items-center justify-center gap-1.5 rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{bn ? 'রোল নির্ধারণ' : 'Assign Role'}</span>
                    </button>
                  </form>
                )}

                {memberships.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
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
                      <thead className="border-b border-slate-800 text-slate-400 font-mono">
                        <tr>
                          <th className="py-2 pr-4">Label</th>
                          <th className="py-2 pr-4">UID</th>
                          <th className="py-2 pr-4">Role</th>
                          <th className="py-2 pr-4">Status</th>
                          <th className="py-2 pr-4">Audit Reason</th>
                          {isAdmin && <th className="py-2 text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {memberships.map((m) => (
                          <tr key={m.memberUid} className="hover:bg-slate-800/30">
                            <td className="py-2.5 pr-4 font-medium text-slate-100">{m.displayLabel}</td>
                            <td className="py-2.5 pr-4 font-mono text-slate-400">{m.memberUid.slice(0, 14)}…</td>
                            <td className="py-2.5 pr-4 font-mono text-cyan-300">{m.role}</td>
                            <td className="py-2.5 pr-4 font-mono">
                              <span className={m.status === 'ACTIVE' ? 'text-emerald-400' : 'text-red-400'}>
                                {m.status}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 text-slate-400 max-w-xs truncate">{m.reason}</td>
                            {isAdmin && (
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  disabled={busyAction === `revoke_${m.memberUid}` || m.memberUid === sessionInfo?.identity.uid}
                                  onClick={() => void handleRevokeMember(m)}
                                  className="rounded border border-slate-700 bg-[#0B1220] px-2.5 py-1 text-[11px] text-slate-300 hover:border-amber-500 hover:text-amber-300 disabled:opacity-40 cursor-pointer"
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
            <section className="rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    {bn
                      ? 'WORM SHA-256 অডিট লেজার ও সার্ভার ভেরিফায়ার'
                      : 'WORM SHA-256 Audit Ledger & Server Verifier'}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {bn
                      ? 'প্রতিটি এন্ট্রি অপরিবর্তনীয় (update/delete নিষিদ্ধ) এবং সার্ভার থেকে ক্রিপ্টোগ্রাফিকভাবে যাচাইযোগ্য।'
                      : 'Strict append-only Firestore collection (update/delete denied). Recompute chain links server-side via /api/v1/audit/verify-jobs.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyAction === 'verify_audit' || auditEvents.length === 0}
                  onClick={() => void handleRunAuditVerification()}
                  className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer shrink-0"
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
              </div>

              {auditVerify && (
                <div
                  className={`rounded-md border p-4 text-xs space-y-1.5 ${
                    auditVerify.status === 'VERIFIED'
                      ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200'
                      : 'border-red-500/50 bg-red-950/30 text-red-200'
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
                    <ul className="list-disc list-inside text-red-300 pt-1">
                      {auditVerify.brokenSequences.map((b, idx) => (
                        <li key={idx}>
                          Seq #{b.sequence}: {b.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {auditEvents.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  {bn ? 'কোনো অডিট ইভেন্ট এখনো নথিভুক্ত হয়নি।' : 'No audit events recorded for this tenant yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400 font-mono">
                      <tr>
                        <th className="py-2 pr-3">Seq</th>
                        <th className="py-2 pr-3">Action</th>
                        <th className="py-2 pr-3">Decision</th>
                        <th className="py-2 pr-3">Actor Role</th>
                        <th className="py-2 pr-3">Summary</th>
                        <th className="py-2">Entry Hash (SHA-256)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono text-[11px]">
                      {[...auditEvents].reverse().map((ev) => (
                        <tr key={ev.id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 pr-3 tabular-nums text-slate-400">#{ev.sequence}</td>
                          <td className="py-2.5 pr-3 text-cyan-300">{ev.action}</td>
                          <td className="py-2.5 pr-3">
                            <span className={ev.decision === 'ALLOW' ? 'text-emerald-400' : 'text-red-400'}>
                              {ev.decision}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-300">{ev.actorRole}</td>
                          <td className="py-2.5 pr-3 font-sans text-slate-300 max-w-md">{ev.summary}</td>
                          <td className="py-2.5 text-slate-400 tabular-nums">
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
            <section className="rounded-lg border border-slate-800 bg-[#111C2E] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    {bn
                      ? 'সভরেন AI ইনভোকেশন ও হিউম্যান সাইন-অফ কিউ'
                      : 'Sovereign AI Invocations & Human Sign-Off Queue'}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {bn
                      ? 'প্রতিটি AI বিশ্লেষণের SHA-256 প্রোভেন্যান্স, PII রিডাকশন কাউন্ট এবং অ্যানালিস্ট অনুমোদন।'
                      : 'Every AI output records input/output SHA-256 digests, redaction count, and mandatory non-self human review.'}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {aiInvocations.length} {bn ? 'টি ইনভোকেশন' : 'invocations'}
                </span>
              </div>

              {aiInvocations.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                  <Lock className="h-6 w-6 text-slate-600 mx-auto" />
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
                        className="rounded-md border border-slate-800 bg-[#0B1220] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-cyan-300 font-semibold">{inv.mode}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-300">{inv.scenarioKey}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-amber-300">{inv.classificationTier}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400 tabular-nums">
                              Redacted: {inv.redactedCount}
                            </span>
                          </div>
                          <span
                            className={`font-semibold ${
                              inv.reviewStatus === 'APPROVED'
                                ? 'text-emerald-400'
                                : inv.reviewStatus === 'REJECTED'
                                  ? 'text-red-400'
                                  : 'text-amber-300'
                            }`}
                          >
                            {inv.reviewStatus}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono text-slate-400">
                          <div className="truncate">Model: {inv.modelId} ({inv.promptVersion})</div>
                          <div className="truncate">Input SHA-256: {inv.inputSha256}</div>
                          <div className="truncate">Output SHA-256: {inv.outputSha256}</div>
                          <div className="truncate">
                            Created: {new Date(inv.createdAtMs).toLocaleString()}
                          </div>
                        </div>

                        {inv.reviewStatus !== 'PENDING_REVIEW' ? (
                          <div className="text-xs text-slate-300 pt-2 border-t border-slate-800/80">
                            <span className="font-mono text-slate-400">Reviewed By {inv.reviewedBy.slice(0, 12)}…:</span>{' '}
                            {inv.reviewNotes}
                          </div>
                        ) : canReview ? (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800/80">
                            <input
                              type="text"
                              value={reviewNotesMap[inv.id] || ''}
                              onChange={(e) =>
                                setReviewNotesMap((prev) => ({ ...prev, [inv.id]: e.target.value }))
                              }
                              placeholder={bn ? 'অ্যানালিস্ট রিভিউ নোট লিখুন...' : 'Enter analyst sign-off rationale...'}
                              className="flex-1 rounded border border-slate-700 bg-[#111C2E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busyAction === `ai_${inv.id}`}
                              onClick={() => void handleReviewAi(inv, 'APPROVED')}
                              className="inline-flex items-center justify-center gap-1 rounded bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{bn ? 'অনুমোদন' : 'Approve'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `ai_${inv.id}`}
                              onClick={() => void handleReviewAi(inv, 'REJECTED')}
                              className="inline-flex items-center justify-center gap-1 rounded border border-red-500/40 bg-red-950/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-900/40 disabled:opacity-50 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>{bn ? 'প্রত্যাখ্যান' : 'Reject'}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="text-[11px] text-amber-300 pt-2 border-t border-slate-800/80">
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
        </>
      )}
    </div>
  );
};
