import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileCheck2,
  FileSpreadsheet,
  Filter,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  createSovereignTenant,
  DEFAULT_PILOT_TENANT_ID,
  fetchVerifiedSession,
  type FirestoreAdminAuthority,
  listAccessibleTenants,
  resolveFirestoreTenantAdmin,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  AssetImportBatchRecord,
  AuthorizationEvaluationResponse,
  AuthorizationGrantRecord,
  commitStagedImportBatch,
  createCandidateAsset,
  deleteDigitalAsset,
  DigitalAssetRecord,
  evaluateAuthorizationGateLive,
  getCategoryLabel,
  listAssetImportBatches,
  listAuthorizationGrants,
  listDigitalAssets,
  previewStageImport,
  requestAuthorizationGrant,
  StageImportPreviewResponse,
  transitionAssetVerification,
  updateAuthorizationGrantStatus,
} from '../../lib/registryStore';
import {
  ALLOWED_VERIFICATION_TRANSITIONS,
  ASSET_CATEGORY_MAP,
  ASSET_CRITICALITY_VALUES,
  ASSET_PROVENANCE_VALUES,
  ASSET_TYPE_LABELS,
  ASSET_TYPE_VALUES,
  AssetCriticality,
  AssetProvenance,
  AUTHORIZATION_ACTIVITY_LABELS,
  AUTHORIZATION_ACTIVITY_VALUES,
  AuthorizationActivity,
  BANGLADESH_ASSET_CATEGORIES,
  DigitalAssetType,
  EVIDENCE_TYPE_LABELS,
  EVIDENCE_TYPE_VALUES,
  SOURCE_CATEGORY_VALUES,
  SOURCE_TRUST_LEVEL_VALUES,
  SourceCategory,
  SourceTrustLevel,
  VERIFICATION_STATUS_VALUES,
  VerificationEvidenceType,
  VerificationStatus,
} from '../../shared/assetRegistryTaxonomy';

import {
  LoadingSkeleton,
  ModalDialog,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export type RegistrySubTab = 'inventory' | 'staging' | 'grants' | 'gate';

interface NationalAssetRegistryPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: RegistrySubTab;
}

const SAMPLE_STAGING_CSV = [
  'organization_name,organization_name_bn,category_code,asset_type,identifier,criticality,ot_passive_only,source_url',
  'Bangladesh National Web Portal,বাংলাদেশ জাতীয় তথ্য বাতায়ন,gov_ministries,root_domain,bangladesh.gov.bd,CRITICAL_CII,false,https://bangladesh.gov.bd',
  'Sonali Bank PLC (Sample Candidate),সোনালী ব্যাংক পিএলসি (নমুনা),banks,website,https://www.sonalibank.com.bd/,CRITICAL_CII,false,https://www.bb.org.bd',
  'Power Grid Bangladesh SCADA Telemetry (Sample),পাওয়ার গ্রিড বাংলাদেশ (নমুনা OT),power_energy,org_infrastructure,pgcb-grid-telemetry-tap-01,CRITICAL_CII,true,https://pgcb.gov.bd',
].join('\n');

const VERIFICATION_BADGE_CLASS: Record<VerificationStatus, string> = {
  VERIFIED: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
  PENDING_REVIEW: 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--status-info-border)]',
  CANDIDATE: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  DISCOVERED: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-strong)]',
  UNVERIFIED: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border-subtle)]',
  DISPUTED: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  STALE: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40',
  EXPIRED: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  REJECTED: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
};

const GRANT_STATUS_BADGE_CLASS: Record<AuthorizationGrantRecord['status'], string> = {
  APPROVED: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
  PENDING: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  SUSPENDED: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40',
  REVOKED: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  EXPIRED: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border-subtle)]',
};

export const NationalAssetRegistryPanel: React.FC<NationalAssetRegistryPanelProps> = ({
  locale,
  initialSubTab = 'inventory',
}) => {
  const bn = locale === 'bn';
  const [subTab, setSubTab] = useState<RegistrySubTab>(initialSubTab);

  // Core session & tenant state
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [session, setSession] = useState<VerifiedSessionResponse | null>(null);
  const [fsAuthority, setFsAuthority] = useState<FirestoreAdminAuthority>({
    isFirestorePlatformAdmin: false,
    isFirestoreTenantAdmin: false,
    membershipRole: null,
  });
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string>(DEFAULT_PILOT_TENANT_ID);
  const activeTenantIdRef = useRef(activeTenantId);
  activeTenantIdRef.current = activeTenantId;

  // Persisted Phase 2 collections
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [batches, setBatches] = useState<AssetImportBatchRecord[]>([]);
  const [grants, setGrants] = useState<AuthorizationGrantRecord[]>([]);

  // Inventory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [showRegisterForm, setShowRegisterForm] = useState(false);

  // Register Candidate Asset form
  const [regOrgName, setRegOrgName] = useState('');
  const [regOrgNameBn, setRegOrgNameBn] = useState('');
  const [regCategory, setRegCategory] = useState<string>('gov_ministries');
  const [regAssetType, setRegAssetType] = useState<DigitalAssetType>('root_domain');
  const [regIdentifier, setRegIdentifier] = useState('');
  const [regCriticality, setRegCriticality] = useState<AssetCriticality>('CRITICAL_CII');
  const [regOtPassive, setRegOtPassive] = useState(false);
  const [regProvenance, setRegProvenance] = useState<AssetProvenance>('REAL');
  const [regSourceName, setRegSourceName] = useState('National Portal Institutional Directory');
  const [regSourceUrl, setRegSourceUrl] = useState('https://bangladesh.gov.bd');
  const [regSourceCategory, setRegSourceCategory] = useState<SourceCategory>('OFFICIAL_GOV_PORTAL');
  const [regSourceTrust, setRegSourceTrust] = useState<SourceTrustLevel>('AUTHORITATIVE');

  // Verification workflow modal/drawer state
  const [selectedAssetForReview, setSelectedAssetForReview] = useState<DigitalAssetRecord | null>(null);
  const [confirmDeleteAssetId, setConfirmDeleteAssetId] = useState<string | null>(null);
  const [targetNextStatus, setTargetNextStatus] = useState<VerificationStatus>('CANDIDATE');
  const [evidenceType, setEvidenceType] = useState<VerificationEvidenceType>('OFFICIAL_INSTITUTIONAL_CONFIRMATION');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [verificationNotes, setVerificationNotes] = useState('');

  // Staging Import state
  const [batchLabel, setBatchLabel] = useState('BD-Registry-Staging-Batch-01');
  const [importFormat, setImportFormat] = useState<'csv' | 'json'>('csv');
  const [importSourceName, setImportSourceName] = useState('Bangladesh Institutional Registry Export');
  const [importSourceCategory, setImportSourceCategory] = useState<SourceCategory>('OFFICIAL_GOV_PORTAL');
  const [importSourceTrust, setImportSourceTrust] = useState<SourceTrustLevel>('INSTITUTIONAL');
  const [importProvenance, setImportProvenance] = useState<AssetProvenance>('UNVERIFIED');
  const [rawImportPayload, setRawImportPayload] = useState('');
  const [stagePreview, setStagePreview] = useState<StageImportPreviewResponse | null>(null);

  // Authorization Grant request form
  const [grantAssetId, setGrantAssetId] = useState('');
  const [grantActivities, setGrantActivities] = useState<AuthorizationActivity[]>([
    'PASSIVE_DNS_TLS',
    'PASSIVE_CERT_TRANSPARENCY',
  ]);
  const [grantWrittenRef, setGrantWrittenRef] = useState('');
  const [grantDocSha256Input, setGrantDocSha256Input] = useState('');
  const [grantExclusions, setGrantExclusions] = useState('No destructive payload testing; no OT active probing.');
  const [grantMaxRpm, setGrantMaxRpm] = useState(30);
  const [grantEmergencyDesk, setGrantEmergencyDesk] = useState('BGD-CIRT-SOC-DESK-01');
  const [grantPolicy, setGrantPolicy] = useState('GOVSHIELD-BD-AUTHZ-POLICY-V2');
  const [grantDurationHours, setGrantDurationHours] = useState(72);
  const [grantDecisionNotes, setGrantDecisionNotes] = useState('');

  // Gate Evaluator state
  const [gateAssetId, setGateAssetId] = useState('');
  const [gateGrantId, setGateGrantId] = useState<string>('NONE');
  const [gateActivity, setGateActivity] = useState<AuthorizationActivity>('PASSIVE_DNS_TLS');
  const [gateRpm, setGateRpm] = useState(15);
  const [gateClockOffsetHours, setGateClockOffsetHours] = useState(0);
  const [gateRecordAudit, setGateRecordAudit] = useState(true);
  const [gateResult, setGateResult] = useState<AuthorizationEvaluationResponse | null>(null);

  const actorRole = session?.identity.isPlatformAdmin
    ? 'PLATFORM_SUPER_ADMIN'
    : session?.identity.roles[0] || 'SOC_ANALYST';

  const loadTenantCollections = useCallback(async (tenantId: string) => {
    const [assetList, batchList, grantList] = await Promise.all([
      listDigitalAssets(tenantId),
      listAssetImportBatches(tenantId),
      listAuthorizationGrants(tenantId),
    ]);
    setAssets(assetList);
    setBatches(batchList);
    setGrants(grantList);
  }, []);

  const refreshAll = useCallback(
    async (explicitTenantId?: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const verified = await fetchVerifiedSession();
        setSession(verified);

        let tenantList = await listAccessibleTenants(verified.identity.isPlatformAdmin);
        if (tenantList.length === 0 && verified.identity.isPlatformAdmin) {
          const fsAdmin = await resolveFirestoreTenantAdmin('');
          if (fsAdmin.isFirestorePlatformAdmin) {
            await createSovereignTenant({
              tenantId: DEFAULT_PILOT_TENANT_ID,
              slug: 'bd-sovereign-pilot',
              nameEn: 'Bangladesh Sovereign SOC Pilot Tenant',
              nameBn: 'বাংলাদেশ সভরেইন এসওসি পাইলট টেন্যান্ট',
              classificationBoundary: 'OFFICIAL',
              actorDisplayLabel: verified.identity.displayName || 'Platform Authority',
            });
            tenantList = await listAccessibleTenants(verified.identity.isPlatformAdmin);
          }
        }
        setTenants(tenantList);

        const resolvedTenant =
          explicitTenantId ||
          (tenantList.some((t) => t.tenantId === activeTenantIdRef.current)
            ? activeTenantIdRef.current
            : tenantList[0]?.tenantId || DEFAULT_PILOT_TENANT_ID);

        setActiveTenantId(resolvedTenant);

        const activeTenantRecord = tenantList.find((t) => t.tenantId === resolvedTenant);
        const resolvedFsAuth = await resolveFirestoreTenantAdmin(resolvedTenant);
        const isOwnerWithoutMembership =
          Boolean(activeTenantRecord) &&
          activeTenantRecord?.ownerId === verified.identity.uid &&
          resolvedFsAuth.membershipRole === null;
        setFsAuthority({
          ...resolvedFsAuth,
          isFirestoreTenantAdmin: resolvedFsAuth.isFirestoreTenantAdmin || isOwnerWithoutMembership,
        });

        if (activeTenantRecord) {
          await loadTenantCollections(resolvedTenant);
        } else {
          setAssets([]);
          setBatches([]);
          setGrants([]);
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load National Asset Registry.');
      } finally {
        setLoading(false);
      }
    },
    [loadTenantCollections],
  );

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Derived metrics
  const stats = useMemo(() => {
    const verifiedCount = assets.filter((a) => a.verificationStatus === 'VERIFIED').length;
    const pendingReviewCount = assets.filter((a) => a.verificationStatus === 'PENDING_REVIEW').length;
    const otPassiveCount = assets.filter((a) => a.otPassiveOnly).length;
    const coveredCategories = new Set(assets.map((a) => a.categoryCode)).size;
    const approvedGrants = grants.filter((g) => g.status === 'APPROVED').length;
    const pendingGrants = grants.filter((g) => g.status === 'PENDING').length;
    return {
      totalAssets: assets.length,
      verifiedCount,
      pendingReviewCount,
      otPassiveCount,
      coveredCategories,
      approvedGrants,
      pendingGrants,
      batchCount: batches.length,
    };
  }, [assets, batches, grants]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((a) => {
      if (filterCategory !== 'ALL' && a.categoryCode !== filterCategory) return false;
      if (filterStatus !== 'ALL' && a.verificationStatus !== filterStatus) return false;
      if (!q) return true;
      return (
        a.canonicalIdentifier.toLowerCase().includes(q) ||
        a.organizationName.toLowerCase().includes(q) ||
        a.organizationNameBn.toLowerCase().includes(q) ||
        a.categoryCode.toLowerCase().includes(q)
      );
    });
  }, [assets, filterCategory, filterStatus, searchQuery]);

  const handleCategoryChange = (code: string) => {
    setRegCategory(code);
    const meta = ASSET_CATEGORY_MAP[code];
    if (meta) {
      setRegCriticality(meta.defaultCii ? 'CRITICAL_CII' : 'MEDIUM');
      setRegOtPassive(meta.defaultOtPassive);
    }
  };

  const handleRegisterAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await createCandidateAsset({
        tenantId: activeTenantId,
        organizationName: regOrgName,
        organizationNameBn: regOrgNameBn,
        categoryCode: regCategory,
        assetType: regAssetType,
        identifier: regIdentifier,
        criticality: regCriticality,
        otPassiveOnly: regOtPassive,
        provenance: regProvenance,
        sourceName: regSourceName,
        sourceUrl: regSourceUrl,
        sourceCategory: regSourceCategory,
        sourceTrustLevel: regSourceTrust,
        actorRole,
      });
      setRegOrgName('');
      setRegOrgNameBn('');
      setRegIdentifier('');
      setShowRegisterForm(false);
      setNoticeMsg(
        bn
          ? 'নতুন অ্যাসেট CANDIDATE/DISCOVERED হিসেবে নিবন্ধিত হয়েছে (স্বয়ংক্রিয় যাচাই বন্ধ) এবং WORM অডিট চেইনে সংরক্ষিত হয়েছে।'
          : 'Asset registered as non-verified CANDIDATE/DISCOVERED and recorded in WORM SHA-256 audit ledger.',
      );
      await loadTenantCollections(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to register candidate asset.');
    } finally {
      setBusy(false);
    }
  };

  const openVerificationReview = (asset: DigitalAssetRecord) => {
    const allowed = ALLOWED_VERIFICATION_TRANSITIONS[asset.verificationStatus] ?? [];
    setSelectedAssetForReview(asset);
    setTargetNextStatus(allowed[0] ?? 'PENDING_REVIEW');
    setEvidenceRef(asset.evidenceRef || '');
    setVerificationNotes(asset.verificationNotes || '');
  };

  const isSelfVerifyBlockedByFirestore =
    Boolean(selectedAssetForReview) &&
    targetNextStatus === 'VERIFIED' &&
    selectedAssetForReview!.submittedBy === session?.identity.uid &&
    !fsAuthority.isFirestorePlatformAdmin;

  const isTenantAdminVerifyBlockedByFirestore =
    Boolean(selectedAssetForReview) &&
    targetNextStatus === 'VERIFIED' &&
    !fsAuthority.isFirestoreTenantAdmin;

  const isVerifyTransitionBlocked =
    isSelfVerifyBlockedByFirestore || isTenantAdminVerifyBlockedByFirestore;

  const handleSubmitTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssetForReview) return;
    setErrorMsg(null);
    setNoticeMsg(null);

    if (targetNextStatus === 'VERIFIED' && selectedAssetForReview.submittedBy === session?.identity.uid && !fsAuthority.isFirestorePlatformAdmin) {
      setErrorMsg(
        bn
          ? 'ডুয়াল-কন্ট্রোল নীতি অনুযায়ী নিজে সাবমিট করা অ্যাসেট নিজে VERIFIED করা যাবে না—দ্বিতীয় একজন ORG_ADMIN রিভিউয়ার অথবা সক্রিয় Platform Super Admin অনুমোদন প্রয়োজন।'
          : 'Separation-of-duties policy blocks self-verification. Have a second ORG_ADMIN reviewer approve this asset or use an active Platform Super Admin role.',
      );
      return;
    }

    if (targetNextStatus === 'VERIFIED' && !fsAuthority.isFirestoreTenantAdmin) {
      setErrorMsg(
        bn
          ? 'অ্যাসেট VERIFIED করতে এই টেন্যান্টে সক্রিয় ORG_ADMIN বা PLATFORM_SUPER_ADMIN অনুমোদন প্রয়োজন।'
          : `Transitioning an asset to VERIFIED requires active ORG_ADMIN or PLATFORM_SUPER_ADMIN authority for tenant ${activeTenantId}.`,
      );
      return;
    }

    setBusy(true);
    try {
      await transitionAssetVerification({
        tenantId: activeTenantId,
        asset: selectedAssetForReview,
        nextStatus: targetNextStatus,
        evidenceType: targetNextStatus === 'VERIFIED' ? evidenceType : '',
        evidenceRef: targetNextStatus === 'VERIFIED' ? evidenceRef : '',
        verificationNotes: verificationNotes || `Transitioned to ${targetNextStatus}`,
        actorRole,
      });
      setNoticeMsg(
        bn
          ? `${selectedAssetForReview.canonicalIdentifier} এর অবস্থা ${targetNextStatus}-এ উন্নীত হয়েছে।`
          : `Updated ${selectedAssetForReview.canonicalIdentifier} verification status to ${targetNextStatus}.`,
      );
      setSelectedAssetForReview(null);
      await loadTenantCollections(activeTenantId);
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : 'Verification state transition rejected.';
      setErrorMsg(
        rawMsg.includes('Missing or insufficient permissions')
          ? bn
            ? 'অনুমোদন নীতি এই আপডেটটি প্রত্যাখ্যান করেছে। সক্রিয় Platform Super Admin রোল নিশ্চিত করুন অথবা দ্বিতীয় একজন ORG_ADMIN রিভিউয়ার দিয়ে অনুমোদন করুন।'
            : 'Authorization policy denied this update. Confirm an active Platform Super Admin role or have a second ORG_ADMIN approve this transition.'
          : rawMsg,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAsset = async (asset: DigitalAssetRecord) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteDigitalAsset({
        tenantId: activeTenantId,
        asset,
        actorRole,
      });
      setConfirmDeleteAssetId(null);
      if (selectedAssetForReview?.id === asset.id) {
        setSelectedAssetForReview(null);
      }
      setNoticeMsg(
        bn
          ? `${asset.canonicalIdentifier} (${asset.id}) রেজিস্ট্রি থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে।`
          : `Deleted ${asset.canonicalIdentifier} (${asset.id}) from the registry.`,
      );
      await loadTenantCollections(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete digital asset.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunStagePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    setStagePreview(null);
    try {
      const preview = await previewStageImport({
        tenantId: activeTenantId,
        batchLabel,
        sourceName: importSourceName,
        sourceCategory: importSourceCategory,
        sourceTrustLevel: importSourceTrust,
        provenance: importProvenance,
        format: importFormat,
        rawPayload: rawImportPayload,
      });
      setStagePreview(preview);
      setNoticeMsg(
        bn
          ? `সার্ভার যাচাই সম্পন্ন: ${preview.batch.acceptedRows}টি গৃহীত, ${preview.batch.rejectedRows}টি প্রত্যাখ্যাত (স্বয়ংক্রিয় ভেরিফিকেশন নিষ্ক্রিয়)।`
          : `Server staging dry-run complete: ${preview.batch.acceptedRows} normalized, ${preview.batch.rejectedRows} rejected (auto-verification disabled).`,
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Staging validation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCommitStagedBatch = async () => {
    if (!stagePreview) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const result = await commitStagedImportBatch({
        tenantId: activeTenantId,
        batchLabel,
        format: importFormat,
        sourceName: importSourceName,
        sourceCategory: importSourceCategory,
        sourceTrustLevel: importSourceTrust,
        provenance: importProvenance,
        preview: stagePreview,
        actorRole,
      });
      setStagePreview(null);
      setRawImportPayload('');
      setNoticeMsg(
        bn
          ? `স্টেজিং ব্যাচ ${result.batchId} সংরক্ষিত হয়েছে (${result.createdCount}টি নতুন, ${result.skippedExistingCount}টি পূর্বের রেকর্ড অক্ষত)।`
          : `Committed staging batch ${result.batchId} (${result.createdCount} staged, ${result.skippedExistingCount} existing preserved).`,
      );
      await loadTenantCollections(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to commit staging batch.');
    } finally {
      setBusy(false);
    }
  };

  const toggleGrantActivity = (act: AuthorizationActivity) => {
    setGrantActivities((prev) =>
      prev.includes(act) ? prev.filter((a) => a !== act) : [...prev, act],
    );
  };

  const handleRequestGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAsset = assets.find((a) => a.id === grantAssetId);
    if (!targetAsset) {
      setErrorMsg(bn ? 'একটি লক্ষ্য অ্যাসেট নির্বাচন করুন।' : 'Select a target digital asset first.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const nowMs = Date.now();
      const validUntilMs = nowMs + Math.max(1, grantDurationHours) * 60 * 60 * 1000;
      await requestAuthorizationGrant({
        tenantId: activeTenantId,
        asset: targetAsset,
        allowedActivities: grantActivities,
        explicitExclusions: grantExclusions,
        writtenAuthRef: grantWrittenRef,
        documentSha256Input: grantDocSha256Input || grantWrittenRef,
        maxRequestsPerMinute: grantMaxRpm,
        emergencyDeskRef: grantEmergencyDesk,
        applicablePolicy: grantPolicy,
        validFromMs: nowMs,
        validUntilMs,
        actorRole,
      });
      setGrantWrittenRef('');
      setGrantDocSha256Input('');
      setNoticeMsg(
        bn
          ? 'অথরাইজেশন গ্র্যান্ট অনুরোধ PENDING অবস্থায় জমা হয়েছে; অনুমোদনের আগে কার্যকর হবে না।'
          : 'Authorization grant submitted in PENDING state; execution remains blocked until admin approval.',
      );
      await loadTenantCollections(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create authorization grant request.');
    } finally {
      setBusy(false);
    }
  };

  const handleGrantDecision = async (
    grant: AuthorizationGrantRecord,
    nextStatus: 'APPROVED' | 'SUSPENDED' | 'REVOKED',
  ) => {
    setErrorMsg(null);
    setNoticeMsg(null);

    if (nextStatus === 'APPROVED') {
      if (!fsAuthority.isFirestoreTenantAdmin) {
        setErrorMsg(
          bn
            ? 'গ্র্যান্ট অনুমোদনের জন্য এই টেন্যান্টে সক্রিয় ORG_ADMIN বা PLATFORM_SUPER_ADMIN অনুমোদন প্রয়োজন।'
            : `Approving a grant requires active ORG_ADMIN or PLATFORM_SUPER_ADMIN authority for tenant ${activeTenantId}.`,
        );
        return;
      }
      if (grant.requesterUid === session?.identity.uid && !fsAuthority.isFirestorePlatformAdmin) {
        setErrorMsg(
          bn
            ? 'ডুয়াল-কন্ট্রোল নীতি অনুযায়ী নিজের অনুরোধকৃত গ্র্যান্ট নিজে অনুমোদন করা যাবে না—দ্বিতীয় একজন ORG_ADMIN অথবা সক্রিয় Platform Super Admin অনুমোদন প্রয়োজন।'
            : 'Separation-of-duties policy blocks self-approval of grants. Have a second ORG_ADMIN reviewer approve this grant or use an active Platform Super Admin role.',
        );
        return;
      }
    }

    setBusy(true);
    try {
      await updateAuthorizationGrantStatus({
        tenantId: activeTenantId,
        grant,
        nextStatus,
        decisionNotes: grantDecisionNotes || `${nextStatus} by ${actorRole}`,
        actorRole,
      });
      setGrantDecisionNotes('');
      setNoticeMsg(
        bn
          ? `গ্র্যান্ট ${grant.writtenAuthRef} এর অবস্থা ${nextStatus} হিসেবে সংরক্ষিত হয়েছে।`
          : `Authorization grant ${grant.writtenAuthRef} updated to ${nextStatus} and audited.`,
      );
      await loadTenantCollections(activeTenantId);
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : 'Authorization grant update blocked by security rules.';
      setErrorMsg(
        rawMsg.includes('Missing or insufficient permissions')
          ? bn
            ? 'অনুমোদন নীতি গ্র্যান্ট সিদ্ধান্তটি প্রত্যাখ্যান করেছে। অ্যাসেটটি VERIFIED আছে কি না এবং সক্রিয় প্রশাসনিক অনুমোদন (অথবা দ্বিতীয় ORG_ADMIN) রয়েছে কি না যাচাই করুন।'
            : 'Authorization policy denied the grant decision. Confirm the asset is VERIFIED and that an active Platform Super Admin or second ORG_ADMIN reviewer is approving.'
          : rawMsg,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRunGateEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    const asset = assets.find((a) => a.id === gateAssetId);
    if (!asset) {
      setErrorMsg(bn ? 'মূল্যায়নের জন্য একটি অ্যাসেট নির্বাচন করুন।' : 'Select an asset to evaluate.');
      return;
    }
    const grant = gateGrantId === 'NONE' ? null : grants.find((g) => g.id === gateGrantId) ?? null;

    setBusy(true);
    setErrorMsg(null);
    setGateResult(null);
    try {
      const evaluationTimeMs = Date.now() + gateClockOffsetHours * 60 * 60 * 1000;
      const result = await evaluateAuthorizationGateLive({
        tenantId: activeTenantId,
        asset,
        grant,
        requestedActivity: gateActivity,
        requestedRpm: gateRpm,
        evaluationTimeMs,
        recordAudit: gateRecordAudit,
        actorRole,
      });
      setGateResult(result);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gate evaluation request failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !session) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" />
          <span>
            {bn
              ? 'বাংলাদেশ জাতীয় ডিজিটাল অ্যাসেট রেজিস্ট্রি ও অথরাইজেশন গেট লোড হচ্ছে...'
              : 'Loading Bangladesh National Digital Asset Registry & Authorization Gate...'}
          </span>
        </div>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <WorkflowGuidanceBanner
        title={
          bn
            ? 'ওয়ার্কফ্লো: নিবন্ধন → প্রমাণ যাচাই → গ্র্যান্ট অনুমোদন → প্রি-ফ্লাইট গেট'
            : 'Workflow: Register Candidate → Verify Institutional Evidence → Issue Grant → Evaluate Gate'
        }
        description={
          bn
            ? 'প্রতিটি অ্যাসেট অ-যাচাইকৃত (CANDIDATE/DISCOVERED) হিসেবে শুরু হয়। কেবল যাচাইকৃত অ্যাসেটের জন্য লিখিত অনুমোদন গ্র্যান্ট এবং প্রি-ফ্লাইট গেট অনুমোদন প্রযোজ্য।'
            : 'Assets start non-verified (CANDIDATE/DISCOVERED). Only VERIFIED assets can receive scoped execution authorization grants evaluated by the fail-closed Authorization Gate.'
        }
        steps={
          bn
            ? ['অ্যাসেট নিবন্ধন বা স্টেজিং', 'প্রমাণসহ VERIFIED রূপান্তর', 'সময়সীমাবদ্ধ গ্র্যান্ট অনুমোদন', 'ALLOW/DENY গেট পরীক্ষা']
            : ['Register or stage assets', 'Verify with institutional evidence', 'Approve scoped grant', 'Run fail-closed gate check']
        }
      />

      {/* Header Bar */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] rounded">
                PHASE 2 LIVE · REAL DATA
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-secondary)] text-[var(--accent-primary)] border border-[var(--border-subtle)] rounded">
                29 CATEGORIES · FAIL-CLOSED GATE
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight">
              {bn
                ? 'বাংলাদেশ জাতীয় ডিজিটাল অ্যাসেট রেজিস্ট্রি ও অথরাইজেশন গেট'
                : 'Bangladesh National Digital Asset Registry & Authorization Gate'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] max-w-3xl">
              {bn
                ? '২৯-ক্যাটাগরি জাতীয় ইনভেন্টরি, স্বয়ংক্রিয়-যাচাইমুক্ত স্টেজিং পাইপলাইন, প্রমাণ-ভিত্তিক ভেরিফিকেশন ওয়ার্কফ্লো এবং পৃথক এক্সিকিউশন-টাইম অথরাইজেশন গেট (OT/SCADA ডিফল্ট প্যাসিভ)।'
                : '29-category national asset inventory, non-auto-verifying staging pipeline, evidence-gated verification workflow, and separate execution-time Authorization Gate with OT/SCADA passive-by-default guardrails.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {tenants.length > 0 && (
              <select
                aria-label="Active Tenant"
                value={activeTenantId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setActiveTenantId(nextId);
                  void refreshAll(nextId);
                }}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>
                    {bn ? t.nameBn : t.nameEn} ({t.tenantId})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void refreshAll(activeTenantId)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Strict Separation Policy Bar */}
        <div className="rounded-md border border-[var(--status-info-border)] bg-[var(--surface-secondary)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-secondary)]">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span>
              {bn
                ? 'বাধ্যতামূলক নীতি: ডোমেইন ভেরিফিকেশন ≠ টেস্টিং অথরাইজেশন · স্টেজিং ইমপোর্ট কখনোই স্বয়ংক্রিয়ভাবে VERIFIED হয় না · OT/SCADA প্যাসিভ-অনলি।'
                : 'ENFORCED INVARIANT: ASSET VERIFICATION != TESTING AUTHORIZATION · STAGING NEVER AUTO-VERIFIES · OT/SCADA PASSIVE-ONLY BY DEFAULT.'}
            </span>
          </div>
          <span className="text-[var(--text-muted)]">ROLE: {actorRole}</span>
        </div>

        {/* 4 Real KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? 'নিবন্ধিত অ্যাসেট' : 'Registered Assets'}
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.totalAssets}</span>
              <span className="text-xs font-mono text-[var(--status-success)]">
                {stats.verifiedCount} {bn ? 'যাচাইকৃত' : 'VERIFIED'}
              </span>
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? '২৯-ক্যাটাগরি কভারেজ' : '29-Category Coverage'}
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.coveredCategories} / 29</span>
              <span className="text-xs font-mono text-[var(--accent-primary)]">
                {stats.otPassiveCount} OT-PASSIVE
              </span>
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? 'অথরাইজেশন গ্র্যান্ট' : 'Authorization Grants'}
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.approvedGrants}</span>
              <span className="text-xs font-mono text-[var(--status-warning)]">
                {stats.pendingGrants} {bn ? 'অপেক্ষমাণ' : 'PENDING'}
              </span>
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? 'স্টেজিং ইমপোর্ট ব্যাচ' : 'Staging Import Batches'}
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.batchCount}</span>
              <span className="text-xs font-mono text-[var(--text-secondary)]">
                {stats.pendingReviewCount} {bn ? 'রিভিউতে' : 'IN REVIEW'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div role="alert" className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1">{errorMsg}</span>
        </div>
      )}
      {noticeMsg && (
        <div role="status" className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs text-[var(--status-success)] flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1">{noticeMsg}</span>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
        {[
          {
            id: 'inventory' as const,
            icon: Database,
            labelBn: `১. অ্যাসেট ইনভেন্টরি ও ভেরিফিকেশন (${assets.length})`,
            labelEn: `1. Asset Inventory & Verification (${assets.length})`,
          },
          {
            id: 'staging' as const,
            icon: FileSpreadsheet,
            labelBn: `২. স্টেজিং ইমপোর্ট পাইপলাইন (${batches.length})`,
            labelEn: `2. Staging Import Pipeline (${batches.length})`,
          },
          {
            id: 'grants' as const,
            icon: KeyRound,
            labelBn: `৩. অথরাইজেশন গ্র্যান্টস (${grants.length})`,
            labelEn: `3. Authorization Grants (${grants.length})`,
          },
          {
            id: 'gate' as const,
            icon: ShieldCheck,
            labelBn: '৪. লাইভ এক্সিকিউশন গেট ইভ্যালুয়েটর',
            labelEn: '4. Live Execution Gate Evaluator',
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{bn ? tab.labelBn : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================== */}
      {/* TAB 1: ASSET INVENTORY & 29-CATEGORY VERIFICATION WORKFLOW         */}
      {/* ================================================================== */}
      {subTab === 'inventory' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={bn ? 'ডোমেইন, সংস্থা বা ক্যাটাগরি খুঁজুন...' : 'Search domain, organization, or category...'}
                  className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <select
                  aria-label="Category Filter"
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] max-w-[220px]"
                >
                  <option value="ALL">{bn ? 'সকল ২৯ ক্যাটাগরি' : 'All 29 Categories'}</option>
                  {BANGLADESH_ASSET_CATEGORIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.index}. {bn ? c.labelBn : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <select
                aria-label="Status Filter"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option value="ALL">{bn ? 'সকল অবস্থা' : 'All Verification States'}</option>
                {VERIFICATION_STATUS_VALUES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowRegisterForm((p) => !p)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{bn ? 'নতুন ক্যান্ডিডেট অ্যাসেট নিবন্ধন' : 'Register Candidate Asset'}</span>
            </button>
          </div>

          {/* Register Candidate Asset Form */}
          {showRegisterForm && (
            <form
              onSubmit={(e) => void handleRegisterAsset(e)}
              className="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--surface)] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {bn
                      ? 'নতুন জাতীয় ডিজিটাল অ্যাসেট নিবন্ধন (CANDIDATE / DISCOVERED)'
                      : 'Register National Digital Asset Candidate (Non-Verified Entry)'}
                  </h3>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {bn
                      ? 'নতুন অ্যাসেট সর্বদা CANDIDATE বা DISCOVERED হিসেবে শুরু হয়; ভেরিফিকেশনের জন্য পৃথক রিভিউ ও প্রমাণ আবশ্যক।'
                      : 'All new records start as CANDIDATE or DISCOVERED; verification requires documented evidence and reviewer approval.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRegisterForm(false)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {bn ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সংস্থার নাম (EN) *' : 'Organization Name (EN) *'}</span>
                  <input
                    required
                    minLength={2}
                    maxLength={160}
                    value={regOrgName}
                    onChange={(e) => setRegOrgName(e.target.value)}
                    placeholder="e.g., Bangladesh Bank"
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সংস্থার নাম (বাংলা)' : 'Organization Name (Bangla)'}</span>
                  <input
                    maxLength={160}
                    value={regOrgNameBn}
                    onChange={(e) => setRegOrgNameBn(e.target.value)}
                    placeholder="যেমন: বাংলাদেশ ব্যাংক"
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? '২৯ ক্যাটাগরি *' : '29-Category Classification *'}</span>
                  <select
                    value={regCategory}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  >
                    {BANGLADESH_ASSET_CATEGORIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.index}. {bn ? c.labelBn : c.labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'অ্যাসেটের ধরন *' : 'Asset Type (13 Supported) *'}</span>
                  <select
                    value={regAssetType}
                    onChange={(e) => setRegAssetType(e.target.value as DigitalAssetType)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  >
                    {ASSET_TYPE_VALUES.map((t) => (
                      <option key={t} value={t}>
                        {bn ? ASSET_TYPE_LABELS[t].bn : ASSET_TYPE_LABELS[t].en}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ক্যানোনিকাল আইডেন্টিফায়ার *' : 'Canonical Identifier (Domain / IP / ASN) *'}</span>
                  <input
                    required
                    minLength={2}
                    maxLength={255}
                    value={regIdentifier}
                    onChange={(e) => setRegIdentifier(e.target.value)}
                    placeholder="e.g., bb.org.bd or 103.48.16.0/24 or AS17494"
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'গুরুত্ব (Criticality)' : 'Criticality'}</span>
                  <select
                    value={regCriticality}
                    onChange={(e) => setRegCriticality(e.target.value as AssetCriticality)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  >
                    {ASSET_CRITICALITY_VALUES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎস নাম (Source) *' : 'Source Registry Name *'}</span>
                  <input
                    required
                    value={regSourceName}
                    onChange={(e) => setRegSourceName(e.target.value)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎস ক্যাটাগরি ও ট্রাস্ট' : 'Source Category & Trust'}</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={regSourceCategory}
                      onChange={(e) => setRegSourceCategory(e.target.value as SourceCategory)}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 text-[11px] text-[var(--text-primary)]"
                    >
                      {SOURCE_CATEGORY_VALUES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={regSourceTrust}
                      onChange={(e) => setRegSourceTrust(e.target.value as SourceTrustLevel)}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 text-[11px] text-[var(--text-primary)]"
                    >
                      {SOURCE_TRUST_LEVEL_VALUES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ডেটা প্রোভেন্যান্স' : 'Data Provenance'}</span>
                  <select
                    value={regProvenance}
                    onChange={(e) => setRegProvenance(e.target.value as AssetProvenance)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  >
                    {ASSET_PROVENANCE_VALUES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regOtPassive}
                    onChange={(e) => setRegOtPassive(e.target.checked)}
                    className="rounded border-[var(--border-strong)]"
                  />
                  <span>
                    {bn
                      ? 'OT/SCADA প্যাসিভ-অনলি সেফটি বাউন্ডারি প্রয়োগ করুন (সক্রিয় স্ক্যানিং নিষিদ্ধ)'
                      : 'Enforce OT/SCADA Passive-Only Safety Boundary (blocks active probing)'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{bn ? 'ক্যান্ডিডেট সংরক্ষণ করুন' : 'Save Non-Verified Candidate'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Verification Workflow Transition Modal */}
          <ModalDialog
            open={Boolean(selectedAssetForReview)}
            onClose={() => setSelectedAssetForReview(null)}
            title={
              selectedAssetForReview
                ? `${bn ? 'ভেরিফিকেশন ওয়ার্কফ্লো' : 'Verification State Transition'}: ${selectedAssetForReview.canonicalIdentifier}`
                : ''
            }
            subtitle={
              selectedAssetForReview
                ? bn
                  ? `বর্তমান অবস্থা: ${selectedAssetForReview.verificationStatus} · DNS বা TLS রেকর্ড একা আইনি মালিকানা প্রমাণ করে না।`
                  : `Current state: ${selectedAssetForReview.verificationStatus} · A DNS record, TLS certificate, or directory entry alone never establishes legal ownership.`
                : undefined
            }
            maxWidthClass="max-w-2xl"
          >
            {selectedAssetForReview && (
              <form onSubmit={(e) => void handleSubmitTransition(e)} className="space-y-4">
                {targetNextStatus === 'VERIFIED' &&
                  selectedAssetForReview.submittedBy === session?.identity.uid &&
                  !fsAuthority.isFirestorePlatformAdmin && (
                    <div role="alert" className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[11px] text-[var(--status-danger)] space-y-1.5">
                      <div className="font-semibold">
                        {bn
                          ? 'ডুয়াল-কন্ট্রোল নীতিতে সেল্ফ-ভেরিফিকেশন ব্লকড (Separation of Duties)'
                          : 'Self-Verification Blocked by Separation-of-Duties Policy'}
                      </div>
                      <p className="text-[var(--text-primary)]">
                        {bn
                          ? 'নিজে জমা দেওয়া অ্যাসেট নিজে VERIFIED করা অনুমোদিত নয়। অনুমোদন সম্পন্ন করতে নিচের যেকোনো একটি শর্ত পূরণ করুন:'
                          : 'Verification of a self-submitted asset requires independent four-eyes review or an active Platform Super Admin override:'}
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)] text-[11px]">
                        <li>
                          {bn
                            ? 'দ্বিতীয় একজন ORG_ADMIN অ্যাকাউন্ট দিয়ে সাইন-ইন করে ফোর-আইজ ভেরিফিকেশন সম্পন্ন করুন।'
                            : 'Sign in with a second ORG_ADMIN account to complete four-eyes review.'}
                        </li>
                        <li>
                          {bn
                            ? 'অথবা প্ল্যাটফর্ম গভর্নেন্সে সক্রিয় Platform Super Admin অনুমোদন নিশ্চিত করে পুনরায় চেষ্টা করুন।'
                            : 'Or ensure an active Platform Super Admin binding is provisioned in Platform Governance, then refresh.'}
                        </li>
                      </ul>
                    </div>
                  )}

                {targetNextStatus === 'VERIFIED' &&
                  selectedAssetForReview.submittedBy === session?.identity.uid &&
                  fsAuthority.isFirestorePlatformAdmin && (
                    <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-[11px] text-[var(--status-warning)]">
                      {bn
                        ? 'ডুয়াল-কন্ট্রোল সতর্কতা: আপনি এই অ্যাসেটটি জমা দিয়েছেন। সক্রিয় Platform Super Admin ওভাররাইড WORM অডিট লগে [ADMIN_SELF_OVERRIDE] হিসেবে চিহ্নিত হবে।'
                        : 'Separation-of-Duties Notice: You submitted this asset. Your active Platform Super Admin override will be explicitly tagged [ADMIN_SELF_OVERRIDE] in the WORM audit ledger.'}
                    </div>
                  )}

                {targetNextStatus === 'VERIFIED' &&
                  selectedAssetForReview.submittedBy !== session?.identity.uid &&
                  !fsAuthority.isFirestoreTenantAdmin && (
                    <div role="alert" className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[11px] text-[var(--status-danger)]">
                      {bn
                        ? `অ্যাসেট VERIFIED করতে টেন্যান্ট ${activeTenantId}-এ আপনার সক্রিয় ORG_ADMIN অথবা PLATFORM_SUPER_ADMIN অনুমোদন থাকতে হবে।`
                        : `Active ORG_ADMIN or PLATFORM_SUPER_ADMIN authority in tenant ${activeTenantId} is required to transition an asset to VERIFIED.`}
                    </div>
                  )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <label className="space-y-1 text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">{bn ? 'পরবর্তী বৈধ অবস্থা *' : 'Next Valid State *'}</span>
                    <select
                      value={targetNextStatus}
                      onChange={(e) => setTargetNextStatus(e.target.value as VerificationStatus)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                    >
                      {(ALLOWED_VERIFICATION_TRANSITIONS[selectedAssetForReview.verificationStatus] ?? []).map(
                        (st) => (
                          <option key={st} value={st}>
                            {selectedAssetForReview.verificationStatus} -&gt; {st}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  {targetNextStatus === 'VERIFIED' && (
                    <label className="space-y-1 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">{bn ? 'অনুমোদিত প্রমাণের ধরন *' : 'Accepted Evidence Type *'}</span>
                      <select
                        value={evidenceType}
                        onChange={(e) => setEvidenceType(e.target.value as VerificationEvidenceType)}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                      >
                        {EVIDENCE_TYPE_VALUES.map((ev) => (
                          <option key={ev} value={ev}>
                            {bn ? EVIDENCE_TYPE_LABELS[ev].bn : EVIDENCE_TYPE_LABELS[ev].en}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>

                {targetNextStatus === 'VERIFIED' && (
                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">{bn ? 'প্রমাণের রেফারেন্স নং *' : 'Institutional Evidence Reference *'}</span>
                    <input
                      required
                      minLength={4}
                      maxLength={240}
                      value={evidenceRef}
                      onChange={(e) => setEvidenceRef(e.target.value)}
                      placeholder="e.g., CIRT-OWNERSHIP-MEMO-2026-19"
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                    />
                  </label>
                )}

                <label className="block space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">{bn ? 'রিভিউ নোট (অডিট লগে সংরক্ষিত)' : 'Reviewer Notes (Recorded in WORM Audit Chain)'}</span>
                  <input
                    required
                    minLength={4}
                    maxLength={500}
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    placeholder={bn ? 'যাচাইয়ের যুক্তি ও সূত্র লিখুন...' : 'Document institutional confirmation or dispute rationale...'}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                  />
                </label>

                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setSelectedAssetForReview(null)}
                    className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    {bn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={busy || isVerifyTransitionBlocked}
                    title={
                      isSelfVerifyBlockedByFirestore
                        ? 'Requires active Platform Super Admin role or a second ORG_ADMIN reviewer'
                        : isTenantAdminVerifyBlockedByFirestore
                          ? 'Requires active ORG_ADMIN or PLATFORM_SUPER_ADMIN role'
                          : 'Commit verification state transition'
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>{bn ? 'অবস্থা আপডেট ও অডিট করুন' : 'Commit Transition & Audit'}</span>
                  </button>
                </div>
              </form>
            )}
          </ModalDialog>

          {/* Asset Inventory Table */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
            {filteredAssets.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Database className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {bn ? 'কোনো ডিজিটাল অ্যাসেট এখনো নিবন্ধিত হয়নি' : 'No Digital Assets Registered Yet'}
                </div>
                <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                  {bn
                    ? 'উপরের "নতুন ক্যান্ডিডেট অ্যাসেট নিবন্ধন" বাটন ব্যবহার করুন অথবা স্টেজিং ইমপোর্ট পাইপলাইনের মাধ্যমে CSV/JSON ব্যাচ স্টেজ করুন।'
                    : 'Use "Register Candidate Asset" above or stage a validated CSV/JSON batch through the Staging Import Pipeline. No synthetic inventory is pre-fabricated.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      <th scope="col" className="px-4 py-2.5">{bn ? 'অ্যাসেট ও সংস্থা' : 'Canonical Asset & Organization'}</th>
                      <th scope="col" className="px-4 py-2.5">{bn ? '২৯ ক্যাটাগরি' : '29-Category'}</th>
                      <th scope="col" className="px-4 py-2.5">{bn ? 'ধরন / নিরাপত্তা' : 'Type / Guardrails'}</th>
                      <th scope="col" className="px-4 py-2.5">{bn ? 'উৎস ও প্রোভেন্যান্স' : 'Source & Provenance'}</th>
                      <th scope="col" className="px-4 py-2.5">{bn ? 'ভেরিফিকেশন অবস্থা' : 'Verification State'}</th>
                      <th scope="col" className="px-4 py-2.5 text-right">{bn ? 'অ্যাকশন' : 'Workflow'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredAssets.map((asset) => {
                      const activeGrantCount = grants.filter(
                        (g) => g.assetId === asset.id && g.status === 'APPROVED',
                      ).length;
                      return (
                        <tr key={asset.id} className="hover:bg-[var(--surface-secondary)]/60">
                          <td className="px-4 py-3">
                            <div className="font-mono font-semibold text-[var(--accent-primary)]">{asset.canonicalIdentifier}</div>
                            <div className="text-[var(--text-primary)]">{bn && asset.organizationNameBn ? asset.organizationNameBn : asset.organizationName}</div>
                            <div className="text-[10px] font-mono text-[var(--text-muted)]">ID: {asset.id}</div>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)] max-w-[200px]">
                            {getCategoryLabel(asset.categoryCode, bn)}
                          </td>
                          <td className="px-4 py-3 space-y-1">
                            <div className="font-mono text-[11px] text-[var(--text-secondary)]">{asset.assetType}</div>
                            <div className="flex flex-wrap gap-1">
                              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                                {asset.criticality}
                              </span>
                              {asset.otPassiveOnly && (
                                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
                                  OT PASSIVE ONLY
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 space-y-1">
                            <div className="text-[var(--text-secondary)] truncate max-w-[180px]" title={asset.sourceName}>
                              {asset.sourceName}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] font-mono">
                              <span className="text-[var(--accent-primary)]">{asset.provenance}</span>
                              <span className="text-[var(--text-muted)]">·</span>
                              <span className="text-[var(--text-muted)]">{asset.sourceTrustLevel}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 space-y-1">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                                VERIFICATION_BADGE_CLASS[asset.verificationStatus]
                              }`}
                            >
                              {asset.verificationStatus}
                            </span>
                            <div className="text-[10px] font-mono text-[var(--text-muted)]">
                              {activeGrantCount > 0
                                ? `${activeGrantCount} APPROVED GRANT`
                                : bn
                                  ? 'অথরাইজেশন: অনুপস্থিত'
                                  : 'AUTHZ: NOT_REQUESTED'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openVerificationReview(asset)}
                                className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                              >
                                {bn ? 'অবস্থা পরিবর্তন' : 'Transition'}
                              </button>
                              {confirmDeleteAssetId === asset.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleDeleteAsset(asset)}
                                    className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                  >
                                    {bn ? 'নিশ্চিত করুন' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setConfirmDeleteAssetId(null)}
                                    className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
                                  >
                                    {bn ? 'বাতিল' : 'Cancel'}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteAssetId(asset.id)}
                                  title={bn ? 'অ্যাসেট মুছুন' : 'Delete asset'}
                                  className="inline-flex items-center gap-1 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-1 text-[11px] font-medium text-[var(--status-danger)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>{bn ? 'মুছুন' : 'Delete'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: STAGING IMPORT PIPELINE                                     */}
      {/* ================================================================== */}
      {subTab === 'staging' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleRunStagePreview(e)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Upload className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span>
                    {bn
                      ? 'CSV / JSON স্টেজিং ইমপোর্ট পাইপলাইন (সার্ভার-যাচাইকৃত)'
                      : 'CSV / JSON Staging Import Pipeline (Server-Validated)'}
                  </span>
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {bn
                    ? 'সকল ইমপোর্টকৃত সারি সার্ভারে ক্যানোনিকালাইজ, ডুপ্লিকেট-মুক্ত এবং SHA-256 হ্যাশ করা হয়। কোনো অ্যাসেট স্বয়ংক্রিয়ভাবে VERIFIED হয় না।'
                    : 'Every row is normalized, deduplicated, SSRF-checked, and SHA-256 hashed server-side by the staging validator. Imported rows stay DISCOVERED or CANDIDATE.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImportFormat('csv');
                  setImportProvenance('UNVERIFIED');
                  setImportSourceTrust('INSTITUTIONAL');
                  setRawImportPayload(SAMPLE_STAGING_CSV);
                }}
                className="shrink-0 rounded border border-[var(--status-info-border)] bg-[var(--accent-subtle)] px-3 py-1.5 text-[11px] font-mono font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer"
              >
                {bn ? '৩-সারির নমুনা CSV লোড করুন (UNVERIFIED)' : 'Load 3-Row Sample CSV (UNVERIFIED)'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ব্যাচ লেবেল *' : 'Batch Label *'}</span>
                <input
                  required
                  minLength={3}
                  maxLength={120}
                  value={batchLabel}
                  onChange={(e) => setBatchLabel(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎসের নাম *' : 'Source Name *'}</span>
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  value={importSourceName}
                  onChange={(e) => setImportSourceName(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ফরম্যাট' : 'Format'}</span>
                <select
                  value={importFormat}
                  onChange={(e) => setImportFormat(e.target.value as 'csv' | 'json')}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  <option value="csv">CSV (Header Row Required)</option>
                  <option value="json">JSON Array</option>
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎস ক্যাটাগরি' : 'Source Category'}</span>
                <select
                  value={importSourceCategory}
                  onChange={(e) => setImportSourceCategory(e.target.value as SourceCategory)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                >
                  {SOURCE_CATEGORY_VALUES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎস ট্রাস্ট স্তর' : 'Source Trust Level'}</span>
                <select
                  value={importSourceTrust}
                  onChange={(e) => setImportSourceTrust(e.target.value as SourceTrustLevel)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                >
                  {SOURCE_TRUST_LEVEL_VALUES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ডেটা প্রোভেন্যান্স' : 'Provenance Tag'}</span>
                <select
                  value={importProvenance}
                  onChange={(e) => setImportProvenance(e.target.value as AssetProvenance)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                >
                  {ASSET_PROVENANCE_VALUES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[var(--text-secondary)] font-medium">
                {bn ? 'স্টেজিং পেলোড (CSV বা JSON, সর্বোচ্চ ২০০ সারি)' : 'Staging Payload (CSV or JSON, max 200 rows)'}
              </span>
              <textarea
                required
                rows={6}
                value={rawImportPayload}
                onChange={(e) => setRawImportPayload(e.target.value)}
                placeholder="organization_name,organization_name_bn,category_code,asset_type,identifier,criticality,ot_passive_only,source_url"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--code-bg)] p-3 font-mono text-[11px] text-[var(--code-text)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{bn ? 'ধাপ ১: সার্ভার ড্রাই-রান ও SHA-256 ম্যানিফেস্ট যাচাই' : 'Step 1: Validate & Hash Staging Batch'}</span>
              </button>
            </div>
          </form>

          {/* Dry-Run Preview Results */}
          {stagePreview && (
            <div className="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--surface-elevated)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="text-xs font-mono text-[var(--accent-primary)] font-semibold break-all">
                    MANIFEST SHA-256: {stagePreview.batch.manifestSha256}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1">
                    Total: {stagePreview.batch.totalRows} · Accepted: {stagePreview.batch.acceptedRows} · Rejected:{' '}
                    {stagePreview.batch.rejectedRows} · Duplicates: {stagePreview.batch.duplicateRows}
                  </div>
                </div>

                {stagePreview.batch.acceptedRows > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCommitStagedBatch()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--status-success)] px-4 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{bn ? 'ধাপ ২: ফায়ারস্টোরে স্টেজিং কমিট করুন' : 'Step 2: Commit Staged Batch to Registry'}</span>
                  </button>
                )}
              </div>

              {stagePreview.batch.stagedAssets.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[10px] font-mono uppercase text-[var(--text-muted)]">
                        <th scope="col" className="py-2 pr-3">Identifier</th>
                        <th scope="col" className="py-2 pr-3">Organization</th>
                        <th scope="col" className="py-2 pr-3">Category</th>
                        <th scope="col" className="py-2 pr-3">OT Guard</th>
                        <th scope="col" className="py-2">Initial Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {stagePreview.batch.stagedAssets.map((item) => (
                        <tr key={item.suggestedAssetId}>
                          <td className="py-2 pr-3 font-mono text-[var(--accent-primary)]">{item.canonicalIdentifier}</td>
                          <td className="py-2 pr-3 text-[var(--text-primary)]">{item.organizationName}</td>
                          <td className="py-2 pr-3 text-[var(--text-secondary)]">{item.categoryCode}</td>
                          <td className="py-2 pr-3 font-mono text-[var(--status-warning)]">
                            {item.otPassiveOnly ? 'OT_PASSIVE_ONLY' : 'STANDARD'}
                          </td>
                          <td className="py-2 font-mono text-[var(--text-secondary)]">{item.verificationStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {stagePreview.batch.rejections.length > 0 && (
                <div className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--status-danger)]">
                    {bn ? 'প্রত্যাখ্যাত সারি (Rejections)' : 'Rejected Rows'}
                  </div>
                  {stagePreview.batch.rejections.map((r, idx) => (
                    <div key={idx} className="text-[11px] font-mono text-[var(--status-danger)]">
                      Row #{r.rowNumber} ({r.rawIdentifier}): {r.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Immutable Batch History */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--text-primary)]">
              {bn ? 'অপরিবর্তনীয় স্টেজিং ব্যাচ ম্যানিফেস্ট ইতিহাস' : 'Immutable Staging Batch Manifest History'}
            </div>
            {batches.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                {bn ? 'এখনো কোনো স্টেজিং ব্যাচ কমিট হয়নি।' : 'No staging import batches recorded yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      <th scope="col" className="px-4 py-2.5">Batch</th>
                      <th scope="col" className="px-4 py-2.5">Source & Provenance</th>
                      <th scope="col" className="px-4 py-2.5">Row Counts</th>
                      <th scope="col" className="px-4 py-2.5">Manifest SHA-256</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {batches.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[var(--text-primary)]">{b.batchLabel}</div>
                          <div className="text-[10px] font-mono text-[var(--text-muted)]">{b.id}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-[var(--text-secondary)]">{b.sourceName}</div>
                          <div className="text-[10px] font-mono text-[var(--accent-primary)]">
                            {b.provenance} · {b.sourceTrustLevel}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                          total={b.totalRows} · ok={b.acceptedRows} · rej={b.rejectedRows} · dup={b.duplicateRows}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--status-success)]">
                          {b.manifestSha256.slice(0, 20)}...
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: SEPARATE EXECUTION-TIME AUTHORIZATION GRANTS                */}
      {/* ================================================================== */}
      {subTab === 'grants' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleRequestGrant(e)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
          >
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>
                  {bn
                    ? 'নতুন এক্সিকিউশন অথরাইজেশন গ্র্যান্ট অনুরোধ (PENDING)'
                    : 'Request Execution Authorization Grant (Time-Bounded & Scoped)'}
                </span>
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {bn
                  ? 'লিখিত অনুমোদন রেফারেন্স, SHA-256 ডকুমেন্ট ডাইজেস্ট, রেট লিমিট এবং সময়সীমা বাধ্যতামূলক। কেবলমাত্র VERIFIED অ্যাসেটের গ্র্যান্ট অনুমোদন করা যায়।'
                  : 'Requires written authorization reference, SHA-256 digest, explicit activity scope, rate cap, and time window. Security policy strictly blocks approving a grant unless the target asset is VERIFIED.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'লক্ষ্য অ্যাসেট *' : 'Target Digital Asset *'}</span>
                <select
                  required
                  value={grantAssetId}
                  onChange={(e) => setGrantAssetId(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                >
                  <option value="">{bn ? '-- অ্যাসেট নির্বাচন করুন --' : '-- Select Asset --'}</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.canonicalIdentifier} [{a.verificationStatus}] {a.otPassiveOnly ? '(OT PASSIVE)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'লিখিত অনুমোদন রেফারেন্স *' : 'Written Authority Reference *'}</span>
                <input
                  required
                  minLength={3}
                  maxLength={120}
                  value={grantWrittenRef}
                  onChange={(e) => setGrantWrittenRef(e.target.value)}
                  placeholder="e.g., CIRT-MEMO-AUTH-2026-088"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">
                  {bn ? 'নথির SHA-256 (বা নথি-টেক্সট স্বয়ংক্রিয় হ্যাশ)' : 'Document SHA-256 (or text auto-hashed)'}
                </span>
                <input
                  value={grantDocSha256Input}
                  onChange={(e) => setGrantDocSha256Input(e.target.value)}
                  placeholder="64-char hex SHA-256 or signed directive text"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সময়সীমা (ঘণ্টা)' : 'Validity Window (Hours)'}</span>
                <input
                  type="number"
                  min={1}
                  max={8760}
                  value={grantDurationHours}
                  onChange={(e) => setGrantDurationHours(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সর্বোচ্চ রেট লিমিট (req/min)' : 'Rate Limit Cap (req/min)'}</span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={grantMaxRpm}
                  onChange={(e) => setGrantMaxRpm(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'জরুরি ডেস্ক রেফারেন্স (PII-মুক্ত)' : 'Emergency Desk Handle (No PII)'}</span>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={grantEmergencyDesk}
                  onChange={(e) => setGrantEmergencyDesk(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                {bn ? 'অনুমোদিত কার্যক্রম (Approved Activities) *' : 'Approved Activities Scope *'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {AUTHORIZATION_ACTIVITY_VALUES.map((act) => {
                  const meta = AUTHORIZATION_ACTIVITY_LABELS[act];
                  const checked = grantActivities.includes(act);
                  return (
                    <label
                      key={act}
                      className={`flex items-start gap-2 rounded border px-3 py-2 text-xs cursor-pointer ${
                        checked
                          ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGrantActivity(act)}
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-medium">{bn ? meta.bn : meta.en}</div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">
                          {act} {meta.activeProbe ? '· ACTIVE PROBE' : '· PASSIVE'}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'প্রযোজ্য নীতি (Policy)' : 'Applicable Policy'}</span>
                <input
                  required
                  value={grantPolicy}
                  onChange={(e) => setGrantPolicy(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সুস্পষ্ট বর্জন (Explicit Exclusions)' : 'Explicit Exclusions'}</span>
                <input
                  value={grantExclusions}
                  onChange={(e) => setGrantExclusions(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy || assets.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{bn ? 'PENDING গ্র্যান্ট অনুরোধ জমা দিন' : 'Submit PENDING Grant Request'}</span>
              </button>
            </div>
          </form>

          {/* Grants Ledger */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {bn ? 'অথরাইজেশন গ্র্যান্ট লেজার (ইমিউটেবল রিভোকেশন)' : 'Authorization Grants Ledger (Immutable Revocation)'}
              </span>
              <input
                type="text"
                value={grantDecisionNotes}
                onChange={(e) => setGrantDecisionNotes(e.target.value)}
                placeholder={bn ? 'অনুমোদন/প্রত্যাহার নোট (ঐচ্ছিক)...' : 'Approval / revocation note (audited)...'}
                className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-primary)] sm:w-72"
              />
            </div>

            {grants.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                {bn ? 'কোনো অথরাইজেশন গ্র্যান্ট এখনো তৈরি হয়নি।' : 'No execution authorization grants requested yet.'}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {grants.map((grant) => {
                  const targetAsset = assets.find((a) => a.id === grant.assetId);
                  const isTerminal = grant.status === 'REVOKED' || grant.status === 'EXPIRED';
                  return (
                    <div key={grant.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-semibold text-[var(--accent-primary)] text-xs">{grant.assetIdentifier}</span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                              GRANT_STATUS_BADGE_CLASS[grant.status]
                            }`}
                          >
                            {grant.status}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--text-muted)]">{grant.writtenAuthRef}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {grant.organizationName} · Cap: {grant.maxRequestsPerMinute} req/min · Desk:{' '}
                          <span className="font-mono">{grant.emergencyDeskRef}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {grant.allowedActivities.map((act) => (
                            <span
                              key={act}
                              className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                            >
                              {act}
                            </span>
                          ))}
                        </div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">
                          SHA-256: {grant.documentSha256.slice(0, 24)}... · Window:{' '}
                          {new Date(grant.validFromMs).toLocaleString()} -&gt;{' '}
                          {new Date(grant.validUntilMs).toLocaleString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {!isTerminal && (grant.status === 'PENDING' || grant.status === 'SUSPENDED') && (() => {
                          const assetUnverified = targetAsset?.verificationStatus !== 'VERIFIED';
                          const selfApprovalBlocked =
                            grant.requesterUid === session?.identity.uid && !fsAuthority.isFirestorePlatformAdmin;
                          const tenantAdminMissing = !fsAuthority.isFirestoreTenantAdmin;
                          const approveDisabled = busy || assetUnverified || selfApprovalBlocked || tenantAdminMissing;
                          const approveTitle = assetUnverified
                            ? 'Asset must be VERIFIED before grant can be approved'
                            : selfApprovalBlocked
                              ? 'Self-approval requires active Platform Super Admin role or a second ORG_ADMIN reviewer'
                              : tenantAdminMissing
                                ? 'Requires active ORG_ADMIN or PLATFORM_SUPER_ADMIN role'
                                : 'Approve grant';
                          return (
                            <button
                              type="button"
                              disabled={approveDisabled}
                              title={approveTitle}
                              onClick={() => void handleGrantDecision(grant, 'APPROVED')}
                              className="rounded bg-[var(--status-success)] px-3 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              {bn ? 'অনুমোদন (APPROVE)' : 'Approve'}
                            </button>
                          );
                        })()}
                        {!isTerminal && grant.status === 'APPROVED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleGrantDecision(grant, 'SUSPENDED')}
                            className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-warning)] hover:opacity-90 cursor-pointer"
                          >
                            {bn ? 'স্থগিত (SUSPEND)' : 'Suspend'}
                          </button>
                        )}
                        {!isTerminal && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleGrantDecision(grant, 'REVOKED')}
                            className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 cursor-pointer"
                          >
                            {bn ? 'বাতিল (REVOKE)' : 'Revoke'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 4: FAIL-CLOSED EXECUTION-TIME AUTHORIZATION GATE EVALUATOR     */}
      {/* ================================================================== */}
      {subTab === 'gate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => void handleRunGateEvaluation(e)}
            className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
          >
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>{bn ? 'এক্সিকিউশন-টাইম প্রি-ফ্লাইট গেট টেস্ট' : 'Execution-Time Pre-Flight Gate Evaluator'}</span>
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {bn
                  ? 'সার্ভার-সাইড প্রি-ফ্লাইট নীতি ইঞ্জিন কল করে রিয়েল-টাইম ALLOW/DENY ও SHA-256 ডিসিশন রসিদ যাচাই করুন।'
                  : 'Evaluates 9 fail-closed server-side authorization checks in real time and issues a cryptographic SHA-256 decision receipt.'}
              </p>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[var(--text-secondary)] font-medium">{bn ? 'লক্ষ্য অ্যাসেট *' : 'Target Digital Asset *'}</span>
              <select
                required
                value={gateAssetId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setGateAssetId(nextId);
                  const matching = grants.find((g) => g.assetId === nextId && g.status === 'APPROVED');
                  setGateGrantId(matching ? matching.id : 'NONE');
                }}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                <option value="">{bn ? '-- অ্যাসেট নির্বাচন করুন --' : '-- Select Asset --'}</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.canonicalIdentifier} [{a.verificationStatus}] {a.otPassiveOnly ? '· OT PASSIVE' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উপস্থাপিত অথরাইজেশন গ্র্যান্ট' : 'Presented Authorization Grant'}</span>
              <select
                value={gateGrantId}
                onChange={(e) => setGateGrantId(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                <option value="NONE">NONE (NOT_REQUESTED — Test Fail-Closed Deny)</option>
                {grants.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.writtenAuthRef} [{g.status}] -&gt; {g.assetIdentifier}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-[var(--text-secondary)] font-medium">{bn ? 'অনুরোধকৃত কার্যক্রম' : 'Requested Operation Activity'}</span>
              <select
                value={gateActivity}
                onChange={(e) => setGateActivity(e.target.value as AuthorizationActivity)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                {AUTHORIZATION_ACTIVITY_VALUES.map((act) => (
                  <option key={act} value={act}>
                    {bn ? AUTHORIZATION_ACTIVITY_LABELS[act].bn : AUTHORIZATION_ACTIVITY_LABELS[act].en} ({act})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'অনুরোধকৃত রেট (req/min)' : 'Requested Rate (rpm)'}</span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={gateRpm}
                  onChange={(e) => setGateRpm(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ক্লক অফসেট টেস্ট (ঘণ্টা)' : 'Clock Offset Test (hrs)'}</span>
                <input
                  type="number"
                  min={-1000}
                  max={10000}
                  value={gateClockOffsetHours}
                  onChange={(e) => setGateClockOffsetHours(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={gateRecordAudit}
                onChange={(e) => setGateRecordAudit(e.target.checked)}
              />
              <span>
                {bn
                  ? 'সিদ্ধান্তটি WORM SHA-256 অডিট লেজারে সংরক্ষণ করুন'
                  : 'Append gate verdict to WORM SHA-256 audit ledger'}
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || assets.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{bn ? 'অথরাইজেশন গেট মূল্যায়ন চালান' : 'Evaluate Authorization Gate'}</span>
            </button>
          </form>

          {/* Gate Evaluation Result */}
          <div className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
            {!gateResult ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center space-y-2 text-[var(--text-secondary)]">
                <ShieldAlert className="w-8 h-8 text-[var(--text-muted)]" />
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {bn ? 'প্রি-ফ্লাইট মূল্যায়ন ফলাফল এখানে দেখা যাবে' : 'Pre-Flight Authorization Verdict Will Appear Here'}
                </div>
                <p className="text-xs max-w-md">
                  {bn
                    ? 'বাম দিক থেকে একটি অ্যাসেট ও কার্যক্রম নির্বাচন করুন। গ্র্যান্ট না থাকলে, মেয়াদোত্তীর্ণ হলে, অথবা OT অ্যাসেটে সক্রিয় স্ক্যান চাইলে গেট স্বয়ংক্রিয়ভাবে DENY করবে।'
                    : 'Select an asset and activity on the left. Missing grants, unverified assets, expired windows, rate excess, or active probes on OT assets will deterministically return DENY.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className={`rounded-md border p-4 flex items-start justify-between gap-3 ${
                    gateResult.decision === 'ALLOW'
                      ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)]'
                      : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {gateResult.decision === 'ALLOW' ? (
                        <CheckCircle2 className="w-5 h-5 text-[var(--status-success)]" />
                      ) : (
                        <XCircle className="w-5 h-5 text-[var(--status-danger)]" />
                      )}
                      <span
                        className={`text-base font-bold font-mono ${
                          gateResult.decision === 'ALLOW' ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'
                        }`}
                      >
                        DECISION: {gateResult.decision}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
                        {gateResult.reasonCode}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)]">{gateResult.summary}</p>
                  </div>
                </div>

                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 font-mono text-[11px] text-[var(--text-secondary)] space-y-1">
                  <div>CORRELATION ID: {gateResult.correlationId}</div>
                  <div>EVALUATED AT:   {gateResult.evaluatedAt}</div>
                  <div className="break-all text-[var(--accent-primary)]">
                    RECEIPT SHA-256: {gateResult.decisionDigestSha256}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {bn ? 'নীতিমালা যাচাইকরণ ধাপসমূহ' : 'Fail-Closed Policy Check Trace'}
                  </div>
                  <div className="space-y-1.5">
                    {gateResult.checks.map((chk) => (
                      <div
                        key={chk.code}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 flex items-start gap-2.5 text-xs"
                      >
                        {chk.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[var(--status-danger)] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">{chk.code}</div>
                          <div className="text-[var(--text-secondary)]">{chk.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
