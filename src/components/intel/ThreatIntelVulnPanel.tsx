import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  Download,
  Globe,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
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
import { listSecurityEvents, SecurityEventRecord } from '../../lib/siemStore';
import {
  CorrelateIocsApiResponse,
  createRemediationCampaign,
  createScoredVulnerability,
  createThreatFeed,
  exportTlpStixBundle,
  ingestStixBundleIntoFeed,
  listRemediationCampaigns,
  listThreatFeeds,
  listThreatIocs,
  listVulnerabilityFindings,
  RemediationCampaignRecord,
  runLiveIocCorrelation,
  ThreatFeedRecord,
  ThreatIocRecord,
  updateIocStatus,
  updateRemediationCampaignProgress,
  updateThreatFeedStatus,
  updateVulnerabilityWorkflow,
  hasAuthoritativePatchEvidence,
  PatchVerificationMethod,
  validatePatchVerificationEvidence,
  VulnerabilityFindingRecord,
} from '../../lib/threatVulnStore';
import {
  ASSET_CRITICALITY_VALUES,
  CAMPAIGN_STATUS_VALUES,
  RemediationCampaignStatus,
  SAMPLE_STIX_BUNDLE_JSON,
  THREAT_FEED_SOURCE_TYPES,
  ThreatFeedSourceType,
  TLP_LEVEL_VALUES,
  TlpLevel,
  VULN_DISCOVERY_SOURCES,
  VULN_PRIORITY_TIERS,
  VULN_STATUS_VALUES,
  VulnAssetCriticality,
  VulnDiscoverySource,
  VulnPriorityTier,
  VulnStatus,
} from '../../shared/threatVulnSchema';
import { SiemSeverity } from '../../shared/siemSchema';
import {
  EmptyState,
  LoadingSkeleton,
  ModalDialog,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export type IntelVulnSubTab = 'feeds_iocs' | 'correlation' | 'vulnerabilities' | 'campaigns';

interface ThreatIntelVulnPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: IntelVulnSubTab;
}

const PRIORITY_BADGE: Record<VulnPriorityTier, string> = {
  P1_EMERGENCY: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
  P2_URGENT: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  P3_SCHEDULED: 'border-[var(--status-warning-border)] bg-[var(--surface-secondary)] text-[var(--status-warning)]',
  P4_MONITOR: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
};

const TLP_BADGE: Record<TlpLevel, string> = {
  TLP_CLEAR: 'border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)]',
  TLP_GREEN: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
  TLP_AMBER: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  TLP_AMBER_STRICT: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  TLP_RED: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
};

const SEVERITY_BADGE: Record<SiemSeverity, string> = {
  CRITICAL: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
  HIGH: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  MEDIUM: 'border-[var(--status-warning-border)] bg-[var(--surface-secondary)] text-[var(--status-warning)]',
  LOW: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  INFO: 'border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
};

function triggerJsonDownload(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function formatDateShort(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toISOString().slice(0, 10);
}

export const ThreatIntelVulnPanel: React.FC<ThreatIntelVulnPanelProps> = ({
  locale,
  initialSubTab = 'feeds_iocs',
}) => {
  const bn = locale === 'bn';

  const [subTab, setSubTab] = useState<IntelVulnSubTab>(initialSubTab);
  const [session, setSession] = useState<VerifiedSessionResponse | null>(null);
  const [fsAuthority, setFsAuthority] = useState<FirestoreAdminAuthority>({
    isFirestorePlatformAdmin: false,
    isFirestoreTenantAdmin: false,
    membershipRole: null,
  });
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string>('');
  const activeTenantIdRef = useRef<string>('');

  const [feeds, setFeeds] = useState<ThreatFeedRecord[]>([]);
  const [iocs, setIocs] = useState<ThreatIocRecord[]>([]);
  const [vulns, setVulns] = useState<VulnerabilityFindingRecord[]>([]);
  const [campaigns, setCampaigns] = useState<RemediationCampaignRecord[]>([]);
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [grants, setGrants] = useState<AuthorizationGrantRecord[]>([]);
  const [events, setEvents] = useState<SecurityEventRecord[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Feed registration form
  const [showFeedForm, setShowFeedForm] = useState<boolean>(false);
  const [feedName, setFeedName] = useState<string>('BGD e-GOV CIRT Sovereign STIX 2.1 Feed');
  const [feedSourceType, setFeedSourceType] = useState<ThreatFeedSourceType>('BGD_CIRT_ADVISORY');
  const [feedEndpoint, setFeedEndpoint] = useState<string>('taxii2://cirt.gov.bd/collections/cii-indicators');
  const [feedTlp, setFeedTlp] = useState<TlpLevel>('TLP_AMBER');
  const [feedTrust, setFeedTrust] = useState<number>(92);

  // STIX ingestion form
  const [ingestFeedId, setIngestFeedId] = useState<string>('');
  const [ingestTlp, setIngestTlp] = useState<TlpLevel>('TLP_AMBER');
  const [ingestTtlDays, setIngestTtlDays] = useState<number>(30);
  const [stixJsonInput, setStixJsonInput] = useState<string>(SAMPLE_STIX_BUNDLE_JSON);
  const [exportMaxTlp, setExportMaxTlp] = useState<TlpLevel>('TLP_AMBER');

  // Correlation state
  const [correlationResult, setCorrelationResult] = useState<CorrelateIocsApiResponse | null>(null);

  // Vulnerability registration form (clean defaults — never pre-fill fictional CVE/asset data)
  const [showVulnForm, setShowVulnForm] = useState<boolean>(false);
  const [vulnCveId, setVulnCveId] = useState<string>('');
  const [vulnTitle, setVulnTitle] = useState<string>('');
  const [vulnProduct, setVulnProduct] = useState<string>('');
  const [vulnAssetId, setVulnAssetId] = useState<string>('');
  const [vulnManualAsset, setVulnManualAsset] = useState<string>('');
  const [vulnCriticality, setVulnCriticality] = useState<VulnAssetCriticality>('HIGH');
  const [vulnCvss, setVulnCvss] = useState<number>(0);
  const [vulnEpss, setVulnEpss] = useState<number>(0);
  const [vulnKev, setVulnKev] = useState<boolean>(false);
  const [vulnInternet, setVulnInternet] = useState<boolean>(false);
  const [vulnSource, setVulnSource] = useState<VulnDiscoverySource>('PASSIVE_ADVISORY');
  const [vulnGrantId, setVulnGrantId] = useState<string>('');
  const [vulnNotes, setVulnNotes] = useState<string>('');
  const [riskReasonMap, setRiskReasonMap] = useState<Record<string, string>>({});

  // Remediation Campaign form (clean defaults — require explicit analyst input)
  const [showCampForm, setShowCampForm] = useState<boolean>(false);
  const [campTitleEn, setCampTitleEn] = useState<string>('');
  const [campTitleBn, setCampTitleBn] = useState<string>('');
  const [campPriority, setCampPriority] = useState<VulnPriorityTier>('P2_URGENT');
  const [campCves, setCampCves] = useState<string>('');
  const [campAssets, setCampAssets] = useState<string>('');
  const [campOwner, setCampOwner] = useState<string>('');
  const [campSlaDays, setCampSlaDays] = useState<number>(7);
  const [campNotes, setCampNotes] = useState<string>('');

  // Authoritative Patch Verification Modal state (UI-SEC-01)
  const [patchVerifyTarget, setPatchVerifyTarget] = useState<VulnerabilityFindingRecord | null>(null);
  const [patchVerifyMethod, setPatchVerifyMethod] = useState<PatchVerificationMethod>('LIVE_RESCAN');
  const [patchVerifyRef, setPatchVerifyRef] = useState<string>('');
  const [patchVerifyDigest, setPatchVerifyDigest] = useState<string>('');
  const [patchVerifyNotes, setPatchVerifyNotes] = useState<string>('');

  const actorRole = session?.identity.roles?.[0] || 'CTI_ANALYST';
  const isPlatformAdmin = Boolean(session?.identity.isPlatformAdmin);
  const currentUid = session?.identity.uid || '';

  const loadTenantIntelData = useCallback(async (tenantId: string) => {
    const [feedList, iocList, vulnList, campList, assetList, grantList, eventList] =
      await Promise.all([
        listThreatFeeds(tenantId),
        listThreatIocs(tenantId),
        listVulnerabilityFindings(tenantId),
        listRemediationCampaigns(tenantId),
        listDigitalAssets(tenantId),
        listAuthorizationGrants(tenantId),
        listSecurityEvents(tenantId),
      ]);
    setFeeds(feedList);
    setIocs(iocList);
    setVulns(vulnList);
    setCampaigns(campList);
    setAssets(assetList);
    setGrants(grantList);
    setEvents(eventList);
    setIngestFeedId((prev) =>
      prev && feedList.some((f) => f.id === prev)
        ? prev
        : (feedList.find((f) => f.status === 'ACTIVE')?.id ?? feedList[0]?.id ?? ''),
    );
    setVulnAssetId((prev) =>
      prev && assetList.some((a) => a.id === prev) ? prev : (assetList[0]?.id ?? ''),
    );
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const sess = await fetchVerifiedSession();
      setSession(sess);
      const accessible = await listAccessibleTenants(sess.identity.isPlatformAdmin);
      setTenants(accessible);

      const currentTenant = activeTenantIdRef.current;
      const chosenTenant =
        currentTenant && accessible.some((t) => t.tenantId === currentTenant)
          ? currentTenant
          : (accessible[0]?.tenantId ?? '');

      activeTenantIdRef.current = chosenTenant;
      setActiveTenantId(chosenTenant);

      if (chosenTenant) {
        const tenantRec = accessible.find((t) => t.tenantId === chosenTenant);
        const resolvedFs = await resolveFirestoreTenantAdmin(chosenTenant);
        const isOwnerWithoutMembership =
          Boolean(tenantRec) &&
          tenantRec?.ownerId === sess.identity.uid &&
          resolvedFs.membershipRole === null;
        setFsAuthority({
          ...resolvedFs,
          isFirestoreTenantAdmin: resolvedFs.isFirestoreTenantAdmin || isOwnerWithoutMembership,
        });
        await loadTenantIntelData(chosenTenant);
      } else {
        setFsAuthority({
          isFirestorePlatformAdmin: false,
          isFirestoreTenantAdmin: false,
          membershipRole: null,
        });
        setFeeds([]);
        setIocs([]);
        setVulns([]);
        setCampaigns([]);
        setAssets([]);
        setGrants([]);
        setEvents([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Threat Intel workspace.');
    } finally {
      setLoading(false);
    }
  }, [loadTenantIntelData]);

  useEffect(() => {
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSwitchTenant = async (tenantId: string) => {
    activeTenantIdRef.current = tenantId;
    setActiveTenantId(tenantId);
    setCorrelationResult(null);
    setNotice(null);
    setErrorMsg(null);
    setLoading(true);
    try {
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
      await loadTenantIntelData(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to switch tenant.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapDefaultTenant = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await createSovereignTenant({
        tenantId: 'national-soc-bd',
        slug: 'national-soc-bd',
        nameEn: 'Bangladesh National SOC Command',
        nameBn: 'বাংলাদেশ ন্যাশনাল এসওসি কমান্ড',
        classificationBoundary: 'OFFICIAL',
        actorDisplayLabel: session?.identity.email || 'Platform Admin',
      });
      await refreshAll();
      setNotice(
        bn
          ? 'ডিফল্ট ন্যাশনাল SOC টেন্যান্ট তৈরি করা হয়েছে।'
          : 'Provisioned default National SOC tenant workspace.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to provision default tenant.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await createThreatFeed({
        tenantId: activeTenantId,
        name: feedName,
        sourceType: feedSourceType,
        endpointRef: feedEndpoint,
        defaultTlp: feedTlp,
        trustScore: feedTrust,
        actorRole,
      });
      setShowFeedForm(false);
      await loadTenantIntelData(activeTenantId);
      setNotice(
        bn
          ? `নতুন থ্রেট ফিড "${feedName}" নিবন্ধিত হয়েছে।`
          : `Registered threat intelligence feed "${feedName}".`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to register threat feed.');
    } finally {
      setBusy(false);
    }
  };

  const handleIngestStix = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId) return;
    const feed = feeds.find((f) => f.id === ingestFeedId);
    if (!feed) {
      setErrorMsg(
        bn
          ? 'প্রথমে অন্তত ১টি সক্রিয় থ্রেট ফিড নিবন্ধন করুন।'
          : 'Register and select an ACTIVE threat feed before ingesting a STIX 2.1 bundle.',
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const out = await ingestStixBundleIntoFeed({
        tenantId: activeTenantId,
        feed,
        existingIocs: iocs,
        stixBundleJson: stixJsonInput,
        defaultTlp: ingestTlp,
        defaultTtlDays: ingestTtlDays,
        actorRole,
      });
      await loadTenantIntelData(activeTenantId);
      setNotice(
        bn
          ? `STIX 2.1 বান্ডেল ইনজেস্ট সম্পন্ন: ${out.persistedCount} নতুন IOC, ${out.skippedDuplicateCount} ডুপ্লিকেট বাদ, ${out.rejectedCount} বাতিল (Digest: ${out.bundleDigestSha256.slice(0, 12)}…)`
          : `STIX 2.1 bundle ingested: ${out.persistedCount} new IOCs persisted, ${out.skippedDuplicateCount} duplicates skipped, ${out.rejectedCount} rejected (Digest: ${out.bundleDigestSha256.slice(0, 12)}...).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'STIX 2.1 bundle ingestion failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportStix = async () => {
    if (!activeTenantId || iocs.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const out = await exportTlpStixBundle({
        tenantId: activeTenantId,
        iocs,
        maxTlpAllowed: exportMaxTlp,
        allowTlpRedExport: false,
        actorRole,
      });
      triggerJsonDownload(`govshield-stix21-${activeTenantId}-${exportMaxTlp.toLowerCase()}.json`, out.stixBundle);
      setNotice(
        bn
          ? `TLP-নিয়ন্ত্রিত STIX 2.1 বান্ডেল এক্সপোর্ট সম্পন্ন (${out.exportedCount} IOC এক্সপোর্ট, ${out.withheldByTlpCount} TLP নীতিতে সংরক্ষিত)।`
          : `Exported TLP-governed STIX 2.1 bundle (${out.exportedCount} indicators exported, ${out.withheldByTlpCount} withheld by TLP boundary).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'STIX export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunCorrelation = async () => {
    if (!activeTenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await runLiveIocCorrelation({
        tenantId: activeTenantId,
        iocs,
        assets: assets.map((a) => ({
          assetId: a.id,
          canonicalIdentifier: a.canonicalIdentifier,
          organizationName: a.organizationName,
          criticality: a.criticality,
        })),
        events: events.map((ev) => ({
          eventId: ev.id,
          sourceHost: ev.sourceHost,
          sourceIp: ev.sourceIp,
          targetAsset: ev.targetAsset,
          summary: ev.summary,
        })),
      });
      setCorrelationResult(res);
      setNotice(
        bn
          ? `কোরিলেশন সম্পন্ন: ${res.checkedIocs} IOC × ${res.checkedAssets} অ্যাসেট × ${res.checkedEvents} OCSF ইভেন্ট → ${res.matchCount} ম্যাচ শনাক্ত।`
          : `Deterministic correlation completed: ${res.checkedIocs} IOCs × ${res.checkedAssets} assets × ${res.checkedEvents} OCSF events → ${res.matchCount} matches.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live IOC correlation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateVuln = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId) return;
    const selectedAsset = assets.find((a) => a.id === vulnAssetId);
    const resolvedAssetId = selectedAsset ? selectedAsset.id : 'manual_cii_asset';
    const resolvedAssetIdentifier = selectedAsset
      ? selectedAsset.canonicalIdentifier
      : vulnManualAsset.trim();
    const resolvedCriticality = selectedAsset ? selectedAsset.criticality : vulnCriticality;

    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const out = await createScoredVulnerability({
        tenantId: activeTenantId,
        cveId: vulnCveId,
        titleEn: vulnTitle,
        affectedProduct: vulnProduct,
        assetId: resolvedAssetId,
        assetIdentifier: resolvedAssetIdentifier,
        assetCriticality: resolvedCriticality,
        cvssTenths: Math.round(vulnCvss * 10),
        epssPercentile: vulnEpss,
        kevListed: vulnKev,
        internetExposed: vulnInternet,
        discoverySource: vulnSource,
        authorizationGrantId: vulnGrantId,
        remediationNotes: vulnNotes,
        actorRole,
      });
      setShowVulnForm(false);
      await loadTenantIntelData(activeTenantId);
      setNotice(
        bn
          ? `${vulnCveId} নিবন্ধিত ও স্কোর করা হয়েছে: Risk ${out.riskScore}/100 (${out.priorityTier})।`
          : `Registered and scored ${vulnCveId}: Risk ${out.riskScore}/100 (${out.priorityTier}).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to score and register vulnerability.');
    } finally {
      setBusy(false);
    }
  };

  const handleVulnStatusChange = async (
    v: VulnerabilityFindingRecord,
    nextStatus: VulnStatus,
  ) => {
    if (!activeTenantId) return;
    setErrorMsg(null);
    setNotice(null);

    if (nextStatus === 'PATCH_VERIFIED') {
      setPatchVerifyTarget(v);
      setPatchVerifyMethod('LIVE_RESCAN');
      setPatchVerifyRef('');
      setPatchVerifyDigest('');
      setPatchVerifyNotes('');
      return;
    }

    if (nextStatus === 'RISK_ACCEPTED') {
      if (!fsAuthority.isFirestoreTenantAdmin) {
        setErrorMsg(
          bn
            ? `ঝুঁকি গ্রহণ (RISK_ACCEPTED) করতে টেন্যান্ট ${activeTenantId}-এ সক্রিয় ORG_ADMIN বা PLATFORM_SUPER_ADMIN অনুমোদন প্রয়োজন।`
            : `Accepting vulnerability risk (RISK_ACCEPTED) requires active ORG_ADMIN or PLATFORM_SUPER_ADMIN authority in tenant ${activeTenantId}.`,
        );
        return;
      }
      if (v.createdBy === currentUid) {
        setErrorMsg(
          bn
            ? 'কঠোর ৪-আইজ নীতি: নিজের তৈরি করা ভলনারেবিলিটির ঝুঁকি নিজে গ্রহণ করা যায় না (কোনো রোলের ছাড় নেই)। দ্বিতীয় একজন অ্যাডমিন দিয়ে অনুমোদন করুন।'
            : 'Strict Four-Eyes Policy: Creators cannot accept risk on their own vulnerability findings (no role exemption). Have a second admin approve it.',
        );
        return;
      }
      if ((riskReasonMap[v.id] || '').trim().length < 8) {
        setErrorMsg(
          bn
            ? 'ঝুঁকি গ্রহণের জন্য ন্যূনতম ৮ অক্ষরের কারণ লিখুন।'
            : 'Risk acceptance requires at least 8 characters of justification.',
        );
        return;
      }
    }

    setBusy(true);
    try {
      await updateVulnerabilityWorkflow({
        tenantId: activeTenantId,
        vuln: v,
        nextStatus,
        remediationNotes: v.remediationNotes || `Transitioned to ${nextStatus}`,
        riskAcceptanceReason: riskReasonMap[v.id],
        actorRole,
      });
      await loadTenantIntelData(activeTenantId);
      setNotice(
        bn
          ? `${v.cveId} স্ট্যাটাস ${nextStatus}-এ হালনাগাদ করা হয়েছে।`
          : `Updated ${v.cveId} status to ${nextStatus}.`,
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Failed to update vulnerability status.';
      setErrorMsg(
        raw.includes('Missing or insufficient permissions')
          ? bn
            ? 'অনুমোদন নীতি এই আপডেটটি প্রত্যাখ্যান করেছে। RISK_ACCEPTED-এর জন্য সক্রিয় ORG_ADMIN বা Platform Super Admin অনুমোদন ও ভিন্ন রিভিউয়ার আবশ্যক।'
            : `Authorization policy denied updating ${v.cveId}. Ensure active tenant membership, or for RISK_ACCEPTED ensure active ORG_ADMIN or Platform Super Admin authority and an independent reviewer.`
          : raw,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPatchVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !patchVerifyTarget) return;
    const evidence = {
      verificationMethod: patchVerifyMethod,
      evidenceRef: patchVerifyRef.trim(),
      evidenceDigestSha256: patchVerifyDigest.trim().toLowerCase(),
      verifiedAtIso: new Date().toISOString(),
      summaryNotes: patchVerifyNotes.trim(),
    };
    const check = validatePatchVerificationEvidence(evidence);
    if (!check.valid) {
      setErrorMsg(check.reason || 'Authoritative patch verification evidence is required.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await updateVulnerabilityWorkflow({
        tenantId: activeTenantId,
        vuln: patchVerifyTarget,
        nextStatus: 'PATCH_VERIFIED',
        remediationNotes: patchVerifyNotes.trim(),
        patchVerificationEvidence: evidence,
        actorRole,
      });
      const verifiedCve = patchVerifyTarget.cveId;
      setPatchVerifyTarget(null);
      await loadTenantIntelData(activeTenantId);
      setNotice(
        bn
          ? `${verifiedCve} প্রামাণিক SHA-256 প্রমাণসহ PATCH_VERIFIED হিসেবে হালনাগাদ করা হয়েছে।`
          : `Verified ${verifiedCve} as PATCH_VERIFIED with authoritative proof (${evidence.verificationMethod} · ${evidence.evidenceDigestSha256.slice(0, 14)}…).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to verify patch.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await createRemediationCampaign({
        tenantId: activeTenantId,
        titleEn: campTitleEn,
        titleBn: campTitleBn,
        priorityTier: campPriority,
        targetCveIds: campCves.split(',').map((s) => s.trim()).filter(Boolean),
        targetAssetIds: campAssets.split(',').map((s) => s.trim()).filter(Boolean),
        ownerLabel: campOwner,
        slaDays: campSlaDays,
        notes: campNotes,
        actorRole,
      });
      setShowCampForm(false);
      await loadTenantIntelData(activeTenantId);
      setNotice(
        bn
          ? `নতুন রিমেডিয়েশন ক্যাম্পেইন "${campTitleBn || campTitleEn}" তৈরি হয়েছে।`
          : `Created SLA remediation campaign "${campTitleEn}".`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create remediation campaign.');
    } finally {
      setBusy(false);
    }
  };

  const activeIocCount = useMemo(
    () => iocs.filter((i) => i.status === 'ACTIVE' || i.status === 'MATCHED').length,
    [iocs],
  );
  const p1VulnCount = useMemo(
    () =>
      vulns.filter(
        (v) =>
          v.priorityTier === 'P1_EMERGENCY' &&
          !['PATCH_VERIFIED', 'CLOSED', 'FALSE_POSITIVE'].includes(v.status),
      ).length,
    [vulns],
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-0.5 font-semibold text-[var(--status-success)]">
                PHASE 6 · REAL PERSISTED
              </span>
              <span className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2 py-0.5 font-semibold text-[var(--status-info)]">
                STIX 2.1 · TLP GOVERNANCE
              </span>
              <span className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 font-semibold text-[var(--status-warning)]">
                CVSS · EPSS · KEV · CII SLA
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Radio className="h-5 w-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span>
                {bn
                  ? 'থ্রেট ইন্টেলিজেন্স (STIX 2.1) ও ভালনারেবিলিটি ম্যানেজমেন্ট'
                  : 'Threat Intelligence (STIX 2.1) & Vulnerability Management'}
              </span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] max-w-3xl">
              {bn
                ? 'BGD-CIRT ও STIX 2.1 IOC ইনজেশন, SHA-256 ডিডুপ্লিকেশন, অ্যাসেট ও OCSF ইভেন্ট কোরিলেশন, CII ঝুঁকি স্কোরিং এবং SLA প্যাচিং ক্যাম্পেইন ট্র্যাকিং।'
                : 'STIX 2.1 indicator ingestion with SHA-256 deduplication, TLP-governed sharing, live correlation against Phase 2 assets and Phase 3 OCSF events, and CVSS/EPSS/KEV/CII vulnerability SLA orchestration.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tenants.length > 0 ? (
              <select
                aria-label="Select Tenant Workspace"
                value={activeTenantId}
                onChange={(e) => void handleSwitchTenant(e.target.value)}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>
                    {t.tenantId} · {bn ? t.nameBn : t.nameEn}
                  </option>
                ))}
              </select>
            ) : isPlatformAdmin ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBootstrapDefaultTenant()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {bn ? 'ডিফল্ট SOC টেন্যান্ট তৈরি করুন' : 'Provision Default SOC Tenant'}
              </button>
            ) : null}

            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              {bn ? 'রিফ্রেশ' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-secondary)]">
              {bn ? 'থ্রেট ফিড' : 'REGISTERED FEEDS'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--text-primary)] tabular-nums">{feeds.length}</div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-secondary)]">
              {bn ? 'সক্রিয় STIX IOC' : 'ACTIVE STIX IOCS'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--accent-primary)] tabular-nums">{activeIocCount}</div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-secondary)]">
              {bn ? 'P1 জরুরি CVE' : 'OPEN P1 EMERGENCY CVES'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--status-danger)] tabular-nums">{p1VulnCount}</div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-secondary)]">
              {bn ? 'রিমেডিয়েশন ক্যাম্পেইন' : 'REMEDIATION CAMPAIGNS'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--status-success)] tabular-nums">{campaigns.length}</div>
          </div>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'থ্রেট ইন্টেল ও ভালনারেবিলিটি ওয়ার্কফ্লো' : 'Threat Intel & Vulnerability Workflow'}
        description={
          bn
            ? 'সক্রিয় STIX 2.1 ফিড নিবন্ধন করুন, IOC ইনজেস্ট করে লাইভ অ্যাসেট ও SIEM ইভেন্টের সাথে কোরিলেট করুন এবং CII ঝুঁকি স্কোরিংসহ প্যাচ ক্যাম্পেইন পরিচালনা করুন।'
            : 'Register an active STIX 2.1 feed, deduplicate indicators under TLP governance, correlate against live assets/OCSF telemetry, and enforce CVE patching SLAs.'
        }
        steps={
          bn
            ? ['ফিড নিবন্ধন', 'STIX 2.1 ইনজেস্ট', 'IOC কোরিলেশন', 'CVE স্কোরিং ও SLA']
            : ['Register Feed', 'Ingest STIX 2.1', 'Correlate Telemetry', 'Score CVEs & SLA']
        }
      />

      {/* Feedback Banners */}
      {errorMsg && (
        <div role="alert" className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)] flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1">{errorMsg}</div>
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs text-[var(--status-success)] flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1">{notice}</div>
        </div>
      )}

      {loading && feeds.length === 0 && vulns.length === 0 ? (
        <LoadingSkeleton rows={5} />
      ) : !activeTenantId ? (
        <EmptyState
          title={bn ? 'কোনো সক্রিয় টেন্যান্ট নেই' : 'No Accessible Tenant Workspace'}
          description={
            bn
              ? 'কোনো সক্রিয় টেন্যান্ট পাওয়া যায়নি। প্রথমে Phase 1 ফাউন্ডেশনে একটি টেন্যান্ট তৈরি করুন।'
              : 'No accessible sovereign tenant found. Provision or join a tenant in Phase 1 Foundation first.'
          }
        />
      ) : (
        <>
          {/* Sub-Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
            {[
              {
                id: 'feeds_iocs' as const,
                labelBn: `১. STIX 2.1 ফিড ও IOC (${iocs.length})`,
                labelEn: `1. STIX 2.1 Feeds & IOCs (${iocs.length})`,
                icon: Globe,
              },
              {
                id: 'correlation' as const,
                labelBn: '২. লাইভ IOC কোরিলেশন',
                labelEn: '2. Live Asset & SIEM Correlation',
                icon: Crosshair,
              },
              {
                id: 'vulnerabilities' as const,
                labelBn: `৩. CVE ও CII ঝুঁকি স্কোরিং (${vulns.length})`,
                labelEn: `3. CVE & CII Risk Prioritization (${vulns.length})`,
                icon: Bug,
              },
              {
                id: 'campaigns' as const,
                labelBn: `৪. SLA প্যাচিং ক্যাম্পেইন (${campaigns.length})`,
                labelEn: `4. SLA Remediation Campaigns (${campaigns.length})`,
                icon: ClipboardList,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* SUB-TAB 1: FEEDS & STIX 2.1 IOC LEDGER */}
          {subTab === 'feeds_iocs' && (
            <div className="space-y-4">
              {/* Threat Feeds Section */}
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {bn ? 'নিবন্ধিত থ্রেট ইন্টেলিজেন্স ফিড' : 'Registered Threat Intelligence Feeds'}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {bn
                        ? 'কেবল Tenant Admin / Platform Admin নতুন ফিড নিবন্ধন বা বাতিল করতে পারবেন।'
                        : 'Only Tenant Admins / Platform Admins can register or revoke sovereign intelligence feeds.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFeedForm(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {bn ? 'নতুন ফিড নিবন্ধন' : 'Register Threat Feed'}
                  </button>
                </div>

                <ModalDialog
                  open={showFeedForm}
                  onClose={() => setShowFeedForm(false)}
                  title={bn ? 'নতুন থ্রেট ইন্টেলিজেন্স ফিড নিবন্ধন' : 'Register Sovereign Threat Intelligence Feed'}
                  subtitle={
                    bn
                      ? 'STIX 2.1 / TAXII 2.1 সোর্স এবং ডিফল্ট TLP সীমা নির্ধারণ করুন।'
                      : 'Configure source type, endpoint reference, trust score, and default TLP marking.'
                  }
                  closeLabel={bn ? 'বন্ধ করুন' : 'Close'}
                  maxWidthClass="max-w-2xl"
                >
                  <form
                    onSubmit={(e) => void handleCreateFeed(e)}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                          {bn ? 'ফিডের নাম' : 'Feed Name'}
                        </label>
                        <input
                          required
                          value={feedName}
                          onChange={(e) => setFeedName(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                          {bn ? 'সোর্সের ধরন' : 'Source Type'}
                        </label>
                        <select
                          value={feedSourceType}
                          onChange={(e) => setFeedSourceType(e.target.value as ThreatFeedSourceType)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        >
                          {THREAT_FEED_SOURCE_TYPES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                          {bn ? 'ডিফল্ট TLP' : 'Default TLP'}
                        </label>
                        <select
                          value={feedTlp}
                          onChange={(e) => setFeedTlp(e.target.value as TlpLevel)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        >
                          {TLP_LEVEL_VALUES.map((tlp) => (
                            <option key={tlp} value={tlp}>
                              {tlp}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                          {bn ? 'TAXII / অ্যাডভাইজরি রেফারেন্স URI' : 'TAXII / Advisory Endpoint Reference'}
                        </label>
                        <input
                          required
                          value={feedEndpoint}
                          onChange={(e) => setFeedEndpoint(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                          {bn ? 'ট্রাস্ট স্কোর (০–১০০)' : 'Trust Score (0–100)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={feedTrust}
                          onChange={(e) => setFeedTrust(Number(e.target.value))}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <button
                        type="button"
                        onClick={() => setShowFeedForm(false)}
                        className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                      >
                        {bn ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-md border border-[var(--status-success)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                      >
                        {bn ? 'ফিড সংরক্ষণ করুন' : 'Save Feed'}
                      </button>
                    </div>
                  </form>
                </ModalDialog>

                {feeds.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {feeds.map((f) => (
                      <div
                        key={f.id}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-[var(--text-primary)] truncate">{f.name}</span>
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${TLP_BADGE[f.defaultTlp]}`}>
                              {f.defaultTlp}
                            </span>
                            <span className="font-mono text-[10px] font-semibold text-[var(--status-success)]">
                              {f.status}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[var(--text-secondary)] truncate tabular-nums">
                            {f.sourceType} · Trust {f.trustScore}/100 · Ingested {f.ingestedCount}
                          </div>
                        </div>
                        {f.status !== 'REVOKED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void updateThreatFeedStatus({
                                tenantId: activeTenantId,
                                feed: f,
                                status: f.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
                                actorRole,
                              }).then(() => loadTenantIntelData(activeTenantId))
                            }
                            className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            {f.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* STIX 2.1 Bundle Ingestion Panel */}
              <form
                onSubmit={(e) => void handleIngestStix(e)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono font-bold text-[var(--accent-primary)] flex items-center gap-1.5">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {bn
                        ? 'STIX 2.1 বান্ডেল ইনজেশন ও SHA-256 ডিডুপ্লিকেশন'
                        : 'STIX 2.1 BUNDLE INGESTION & SHA-256 DEDUPLICATION'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStixJsonInput(SAMPLE_STIX_BUNDLE_JSON)}
                    className="text-[11px] font-mono font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    {bn ? 'নমুনা BGD-CIRT STIX 2.1 বান্ডেল ভরুন' : 'Load Sample BGD-CIRT STIX 2.1 Bundle'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      {bn ? 'লক্ষ্য সক্রিয় ফিড' : 'Target ACTIVE Feed'}
                    </label>
                    <select
                      required
                      value={ingestFeedId}
                      onChange={(e) => setIngestFeedId(e.target.value)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    >
                      <option value="">{bn ? 'ফিড নির্বাচন করুন...' : 'Select feed...'}</option>
                      {feeds.map((f) => (
                        <option key={f.id} value={f.id}>
                          [{f.status}] {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      {bn ? 'TLP স্তর' : 'TLP Marking'}
                    </label>
                    <select
                      value={ingestTlp}
                      onChange={(e) => setIngestTlp(e.target.value as TlpLevel)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    >
                      {TLP_LEVEL_VALUES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      {bn ? 'মেয়াদ (দিন)' : 'Indicator TTL (Days)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={ingestTtlDays}
                      onChange={(e) => setIngestTtlDays(Number(e.target.value))}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <textarea
                  rows={6}
                  required
                  value={stixJsonInput}
                  onChange={(e) => setStixJsonInput(e.target.value)}
                  aria-label={bn ? 'STIX 2.1 JSON বান্ডেল' : 'STIX 2.1 JSON bundle payload'}
                  className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--code-bg)] p-3 text-[11px] font-mono text-[var(--code-text)] focus:border-[var(--accent-primary)] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Max TLP Export Boundary"
                      value={exportMaxTlp}
                      onChange={(e) => setExportMaxTlp(e.target.value as TlpLevel)}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    >
                      {TLP_LEVEL_VALUES.map((t) => (
                        <option key={t} value={t}>
                          Export ≤ {t}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || activeIocCount === 0}
                      onClick={() => void handleExportStix()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {bn ? 'STIX 2.1 এক্সপোর্ট' : 'Export STIX 2.1 (.json)'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={busy || !ingestFeedId}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--status-success)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-45 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {bn ? 'পার্স, ডিডুপ ও সংরক্ষণ করুন' : 'Parse, Deduplicate & Persist IOCs'}
                  </button>
                </div>
              </form>

              {/* IOC Table */}
              {iocs.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] font-mono text-[11px] text-[var(--text-secondary)]">
                      <tr>
                        <th scope="col" className="px-3 py-2.5">{bn ? 'ইন্ডিকেটর (IOC)' : 'Indicator (IOC)'}</th>
                        <th scope="col" className="px-3 py-2.5">Severity / TLP</th>
                        <th scope="col" className="px-3 py-2.5">MITRE &amp; Actor</th>
                        <th scope="col" className="px-3 py-2.5">{bn ? 'স্ট্যাটাস' : 'Status'}</th>
                        <th scope="col" className="px-3 py-2.5">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {iocs.map((i) => (
                        <tr key={i.id} className="hover:bg-[var(--surface-secondary)]/70 transition-colors">
                          <td className="px-3 py-2.5">
                            <div className="font-mono font-semibold text-[var(--accent-primary)] break-all">
                              [{i.iocType}] {i.canonicalValue}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate max-w-sm">
                              {i.description}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 space-x-1 whitespace-nowrap">
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${SEVERITY_BADGE[i.severity]}`}>
                              {i.severity} ({i.confidence}%)
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${TLP_BADGE[i.tlpLevel]}`}>
                              {i.tlpLevel}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--text-primary)]">
                            <div>{i.threatActor}</div>
                            <div className="text-[var(--text-muted)]">{i.mitreTechniques.join(', ') || '—'}</div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-[var(--status-success)]">
                            {i.status}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap space-x-1.5">
                            {i.status !== 'FALSE_POSITIVE' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void updateIocStatus({
                                    tenantId: activeTenantId,
                                    ioc: i,
                                    status: 'FALSE_POSITIVE',
                                    actorRole,
                                  }).then(() => loadTenantIntelData(activeTenantId))
                                }
                                className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 text-[10px] font-mono font-semibold text-[var(--status-warning)] hover:opacity-85 cursor-pointer"
                              >
                                FP
                              </button>
                            )}
                            {i.status !== 'REVOKED' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void updateIocStatus({
                                    tenantId: activeTenantId,
                                    ioc: i,
                                    status: 'REVOKED',
                                    actorRole,
                                  }).then(() => loadTenantIntelData(activeTenantId))
                                }
                                className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-0.5 text-[10px] font-mono font-semibold text-[var(--status-danger)] hover:opacity-85 cursor-pointer"
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2: DETERMINISTIC IOC CORRELATION */}
          {subTab === 'correlation' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {bn
                      ? 'ডিটারমিনিস্টিক IOC বনাম অ্যাসেট ও OCSF ইভেন্ট কোরিলেশন'
                      : 'Deterministic IOC Correlation (Phase 2 Assets + Phase 3 OCSF Events)'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    {bn
                      ? `বর্তমান স্কোপ: ${activeIocCount} সক্রিয় IOC · ${assets.length} ডিজিটাল অ্যাসেট · ${events.length} OCSF ইভেন্ট`
                      : `Live Tenant Scope: ${activeIocCount} active IOCs · ${assets.length} registered Digital Assets · ${events.length} OCSF-1.1 Security Events`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy || activeIocCount === 0}
                  onClick={() => void handleRunCorrelation()}
                  className="inline-flex items-center gap-2 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                  {bn ? 'লাইভ কোরিলেশন চালান' : 'Run Live IOC Correlation'}
                </button>
              </div>

              {correlationResult && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span className={correlationResult.matchCount > 0 ? 'text-[var(--status-danger)] font-bold' : 'text-[var(--status-success)] font-bold'}>
                      {correlationResult.matchCount > 0
                        ? `MATCHES FOUND: ${correlationResult.matchCount}`
                        : 'ZERO IOC MATCHES DETECTED ACROSS CURRENT TENANT TELEMETRY'}
                    </span>
                    <span className="text-[var(--text-muted)]">Correlated At: {correlationResult.correlatedAt}</span>
                  </div>

                  {correlationResult.matches.map((m) => (
                    <div
                      key={m.matchId}
                      className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span className="font-bold text-[var(--status-danger)]">
                          [{m.targetScope}] {m.iocType}: {m.canonicalValue}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${SEVERITY_BADGE[m.severity]}`}>
                          {m.severity} · {m.confidence}%
                        </span>
                      </div>
                      <div className="text-[var(--text-primary)]">Target: {m.targetLabel}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">{m.matchReason}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 3: VULNERABILITY PRIORITIZATION (CVSS / EPSS / KEV / CII SLA) */}
          {subTab === 'vulnerabilities' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {bn
                      ? 'জাতীয় CII ভালনারেবিলিটি ঝুঁকি স্কোরিং ও SLA রেজিস্টার'
                      : 'National CII Vulnerability Prioritization & SLA Register'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {bn
                      ? 'AUTHORIZED_SCAN ফাইন্ডিংয়ের জন্য Phase 2 অনুমোদন গ্র্যান্ট বাধ্যতামূলক; RISK_ACCEPTED কেবল স্বাধীন অ্যাডমিন অনুমোদনে সম্ভব।'
                      : 'AUTHORIZED_SCAN findings enforce Phase 2 Authorization Grant linkage; RISK_ACCEPTED enforces independent admin separation of duties.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVulnForm(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {bn ? 'CVE ফাইন্ডিং নিবন্ধন ও স্কোর' : 'Register & Score CVE Finding'}
                </button>
              </div>

              <ModalDialog
                open={showVulnForm}
                onClose={() => setShowVulnForm(false)}
                title={bn ? 'CVE ফাইন্ডিং নিবন্ধন ও CII ঝুঁকি স্কোরিং' : 'Register & Score CVE Finding'}
                subtitle={
                  bn
                    ? 'CVSS, EPSS, KEV এবং CII ক্রিটিক্যালিটির ভিত্তিতে স্বয়ংক্রিয় অগ্রাধিকার ও SLA হিসাব।'
                    : 'Computes deterministic CII risk tier and remediation SLA from CVSS, EPSS, and KEV flags.'
                }
                closeLabel={bn ? 'বন্ধ করুন' : 'Close'}
                maxWidthClass="max-w-2xl"
              >
                <form
                  onSubmit={(e) => void handleCreateVuln(e)}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        {bn ? 'অ্যাডভাইজরি / CVE / CWE আইডি' : 'Advisory / CVE / CWE ID'}
                      </label>
                      <input
                        required
                        value={vulnCveId}
                        onChange={(e) => setVulnCveId(e.target.value)}
                        placeholder="CVE-YYYY-NNNN, CWE-693, GHSA-..."
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        {bn ? 'ভালনারেবিলিটি শিরোনাম' : 'Vulnerability Title'}
                      </label>
                      <input
                        required
                        value={vulnTitle}
                        onChange={(e) => setVulnTitle(e.target.value)}
                        placeholder={bn ? 'প্রামাণিক অ্যাডভাইজরি শিরোনাম লিখুন' : 'Enter authoritative advisory title'}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        {bn ? 'আক্রান্ত সফটওয়্যার / প্রোডাক্ট' : 'Affected Product / Component'}
                      </label>
                      <input
                        required
                        value={vulnProduct}
                        onChange={(e) => setVulnProduct(e.target.value)}
                        placeholder="package@version or product name"
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        {bn ? 'লক্ষ্য ডিজিটাল অ্যাসেট' : 'Target Digital Asset'}
                      </label>
                      {assets.length > 0 ? (
                        <select
                          value={vulnAssetId}
                          onChange={(e) => setVulnAssetId(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        >
                          {assets.map((a) => (
                            <option key={a.id} value={a.id}>
                              [{a.criticality}] {a.canonicalIdentifier}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required
                          value={vulnManualAsset}
                          onChange={(e) => setVulnManualAsset(e.target.value)}
                          placeholder="asset-hostname.agency.internal"
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        {bn ? 'ডিসকভারি সোর্স' : 'Discovery Source'}
                      </label>
                      <select
                        value={vulnSource}
                        onChange={(e) => setVulnSource(e.target.value as VulnDiscoverySource)}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      >
                        {VULN_DISCOVERY_SOURCES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-center">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">CVSS (0–10)</label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={10}
                        value={vulnCvss}
                        onChange={(e) => setVulnCvss(Number(e.target.value))}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">EPSS %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={vulnEpss}
                        onChange={(e) => setVulnEpss(Number(e.target.value))}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </div>
                    {assets.length === 0 && (
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Criticality</label>
                        <select
                          value={vulnCriticality}
                          onChange={(e) =>
                            setVulnCriticality(e.target.value as VulnAssetCriticality)
                          }
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        >
                          {ASSET_CRITICALITY_VALUES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vulnKev}
                        onChange={(e) => setVulnKev(e.target.checked)}
                      />
                      <span>KEV Listed</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vulnInternet}
                        onChange={(e) => setVulnInternet(e.target.checked)}
                      />
                      <span>Internet Exposed</span>
                    </label>
                  </div>

                  {vulnSource === 'AUTHORIZED_SCAN' && (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--status-warning)] mb-1">
                        {bn
                          ? 'বাধ্যতামূলক Phase 2 অনুমোদন গ্র্যান্ট আইডি (Fail-Closed)'
                          : 'Required Phase 2 Authorization Grant ID (Fail-Closed)'}
                      </label>
                      {grants.length > 0 ? (
                        <select
                          required
                          value={vulnGrantId}
                          onChange={(e) => setVulnGrantId(e.target.value)}
                          className="w-full rounded border border-[var(--status-warning-border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        >
                          <option value="">Select approved grant...</option>
                          {grants.map((g) => (
                            <option key={g.id} value={g.id}>
                              [{g.status}] {g.writtenAuthRef} · {g.assetIdentifier}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required
                          value={vulnGrantId}
                          onChange={(e) => setVulnGrantId(e.target.value)}
                          placeholder="grant_..."
                          className="w-full rounded border border-[var(--status-warning-border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        />
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      {bn ? 'রিমেডিয়েশন নোট' : 'Initial Remediation Notes'}
                    </label>
                    <input
                      value={vulnNotes}
                      onChange={(e) => setVulnNotes(e.target.value)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => setShowVulnForm(false)}
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      {bn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-md border border-[var(--status-success)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      {bn ? 'ঝুঁকি স্কোর ও সংরক্ষণ করুন' : 'Score Risk & Register CVE'}
                    </button>
                  </div>
                </form>
              </ModalDialog>

              {vulns.length === 0 ? (
                <EmptyState
                  title={bn ? 'কোনো CVE ফাইন্ডিং নেই' : 'No Vulnerability Findings'}
                  description={
                    bn
                      ? 'এই টেন্যান্টে এখনও কোনো ভালনারেবিলিটি ফাইন্ডিং নিবন্ধিত হয়নি।'
                      : 'No vulnerability findings registered in this tenant yet.'
                  }
                  actionLabel={bn ? 'CVE ফাইন্ডিং নিবন্ধন ও স্কোর' : 'Register & Score CVE Finding'}
                  onAction={() => setShowVulnForm(true)}
                />
              ) : (
                <div className="space-y-3">
                  {vulns.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">
                            {v.cveId}
                          </span>
                          <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${PRIORITY_BADGE[v.priorityTier]}`}>
                            {v.priorityTier} · Risk {v.riskScore}/100
                          </span>
                          <span className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                            {v.status === 'PATCH_VERIFIED'
                              ? hasAuthoritativePatchEvidence(v.remediationNotes)
                                ? 'PATCH_VERIFIED (EVIDENCE)'
                                : 'VERIFICATION PENDING (UNATTESTED)'
                              : v.status}
                          </span>
                          {v.kevListed && (
                            <span className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--status-danger)]">
                              KEV
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                          SLA Due: {formatDateShort(v.slaDueAtMs)} · CVSS {(v.cvssTenths / 10).toFixed(1)} · EPSS {v.epssPercentile}%
                        </div>
                      </div>

                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {v.titleEn} — <span className="font-mono text-[var(--text-secondary)]">{v.assetIdentifier} ({v.assetCriticality})</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {v.affectedProduct} · Source: <span className="font-mono">{v.discoverySource}</span>
                        {v.remediationNotes ? ` · ${v.remediationNotes}` : ''}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {(['TRIAGED', 'IN_REMEDIATION', 'PATCH_VERIFIED', 'CLOSED'] as const)
                          .filter((st) => st !== v.status)
                          .map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={busy}
                              onClick={() => void handleVulnStatusChange(v, st)}
                              className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[10px] font-mono text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                            >
                              → {st}
                            </button>
                          ))}

                        {v.status !== 'RISK_ACCEPTED' && (
                          <div className="flex items-center gap-1.5 ml-auto">
                            <input
                              value={riskReasonMap[v.id] || ''}
                              onChange={(e) =>
                                setRiskReasonMap((prev) => ({ ...prev, [v.id]: e.target.value }))
                              }
                              placeholder={
                                bn
                                  ? 'ঝুঁকি গ্রহণের কারণ (≥৮ অক্ষর)...'
                                  : 'Risk acceptance reason (min 8 chars)...'
                              }
                              aria-label={bn ? 'ঝুঁকি গ্রহণের কারণ' : 'Risk acceptance reason'}
                              className="rounded border border-[var(--status-warning-border)] bg-[var(--surface-secondary)] px-2 py-1 text-[11px] text-[var(--text-primary)] w-56"
                            />
                            <button
                              type="button"
                              disabled={
                                busy ||
                                v.createdBy === currentUid ||
                                !fsAuthority.isFirestoreTenantAdmin
                              }
                              title={
                                v.createdBy === currentUid
                                  ? 'Four-Eyes Policy: creators cannot self-accept risk (no role exemption in Firestore Rules)'
                                  : !fsAuthority.isFirestoreTenantAdmin
                                    ? 'Requires active Firestore ORG_ADMIN or PLATFORM_SUPER_ADMIN authority'
                                    : 'Accept risk with audited rationale'
                              }
                              onClick={() => void handleVulnStatusChange(v, 'RISK_ACCEPTED')}
                              className="inline-flex items-center gap-1 rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1 text-[10px] font-mono font-semibold text-[var(--status-warning)] hover:opacity-85 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Accept Risk
                            </button>
                          </div>
                        )}
                      </div>

                      {v.riskAcceptedBy && (
                        <div className="text-[11px] font-mono text-[var(--status-warning)]">
                          Risk accepted by {v.riskAcceptedBy}: {v.riskAcceptanceReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 4: SLA REMEDIATION CAMPAIGNS */}
          {subTab === 'campaigns' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {bn
                      ? 'সমন্বিত SLA রিমেডিয়েশন ক্যাম্পেইন'
                      : 'Coordinated SLA Remediation Campaigns'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {bn
                      ? 'মাল্টি-অ্যাসেট CVE প্যাচিং স্প্রিন্ট ও যাচাইকরণ অগ্রগতি ট্র্যাক করুন।'
                      : 'Coordinate multi-asset CVE patching sprints and verify SLA completion.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCampForm(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {bn ? 'নতুন ক্যাম্পেইন তৈরি করুন' : 'Create Remediation Campaign'}
                </button>
              </div>

              <ModalDialog
                open={showCampForm}
                onClose={() => setShowCampForm(false)}
                title={bn ? 'নতুন SLA রিমেডিয়েশন ক্যাম্পেইন' : 'Create Coordinated SLA Remediation Campaign'}
                subtitle={
                  bn
                    ? 'টার্গেট CVE ও অ্যাসেট জুড়ে প্যাচিং উইন্ডো নির্ধারণ করুন।'
                    : 'Schedule multi-asset CVE patching targets and SLA accountability window.'
                }
                closeLabel={bn ? 'বন্ধ করুন' : 'Close'}
                maxWidthClass="max-w-2xl"
              >
                <form
                  onSubmit={(e) => void handleCreateCampaign(e)}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        {bn ? 'শিরোনাম (ইংরেজি)' : 'Campaign Title (EN)'}
                      </label>
                      <input
                        required
                        value={campTitleEn}
                        onChange={(e) => setCampTitleEn(e.target.value)}
                        placeholder="Enter remediation campaign title"
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        {bn ? 'শিরোনাম (বাংলা)' : 'Campaign Title (BN)'}
                      </label>
                      <input
                        value={campTitleBn}
                        onChange={(e) => setCampTitleBn(e.target.value)}
                        placeholder="ক্যাম্পেইনের বাংলা শিরোনাম (ঐচ্ছিক)"
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Priority Tier</label>
                      <select
                        value={campPriority}
                        onChange={(e) => setCampPriority(e.target.value as VulnPriorityTier)}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      >
                        {VULN_PRIORITY_TIERS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Owner Team</label>
                      <input
                        required
                        value={campOwner}
                        onChange={(e) => setCampOwner(e.target.value)}
                        placeholder="Responsible remediation team"
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">SLA Window (Days)</label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={campSlaDays}
                        onChange={(e) => setCampSlaDays(Number(e.target.value))}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        Target Advisories / CVEs (comma-separated)
                      </label>
                      <input
                        value={campCves}
                        onChange={(e) => setCampCves(e.target.value)}
                        placeholder="CVE-YYYY-NNNN, CWE-693"
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        Target Assets (comma-separated)
                      </label>
                      <input
                        value={campAssets}
                        onChange={(e) => setCampAssets(e.target.value)}
                        placeholder="asset-hostname.agency.internal"
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => setShowCampForm(false)}
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      {bn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-md border border-[var(--status-success)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      {bn ? 'ক্যাম্পেইন তৈরি করুন' : 'Create Campaign'}
                    </button>
                  </div>
                </form>
              </ModalDialog>

              {campaigns.length === 0 ? (
                <EmptyState
                  title={bn ? 'কোনো ক্যাম্পেইন নেই' : 'No Remediation Campaigns'}
                  description={
                    bn
                      ? 'এখনও কোনো রিমেডিয়েশন ক্যাম্পেইন তৈরি করা হয়নি।'
                      : 'No remediation campaigns scheduled yet.'
                  }
                  actionLabel={bn ? 'নতুন ক্যাম্পেইন তৈরি করুন' : 'Create Remediation Campaign'}
                  onAction={() => setShowCampForm(true)}
                />
              ) : (
                <div className="space-y-3">
                  {campaigns.map((c) => {
                    const pct = Math.min(100, Math.round((c.completedCount / Math.max(1, c.totalCount)) * 100));
                    return (
                      <div
                        key={c.id}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-[var(--text-primary)]">
                              {bn && c.titleBn ? c.titleBn : c.titleEn}
                            </span>
                            <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${PRIORITY_BADGE[c.priorityTier]}`}>
                              {c.priorityTier}
                            </span>
                            <span className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-0.5 font-mono text-[10px] text-[var(--accent-primary)]">
                              {c.status}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                            Owner: {c.ownerLabel} · SLA: {formatDateShort(c.slaDueAtMs)}
                          </span>
                        </div>

                        <div className="w-full h-2 rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] overflow-hidden">
                          <div className="h-full bg-[var(--status-success)] transition-all" style={{ width: `${pct}%` }} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                            Progress: {c.completedCount}/{c.totalCount} ({pct}%) · CVEs: {c.targetCveIds.join(', ') || '—'}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {c.completedCount < c.totalCount && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void updateRemediationCampaignProgress({
                                    tenantId: activeTenantId,
                                    campaign: c,
                                    status:
                                      c.completedCount + 1 >= c.totalCount
                                        ? 'VERIFICATION'
                                        : 'IN_PROGRESS',
                                    completedCount: c.completedCount + 1,
                                    notes: c.notes,
                                    actorRole,
                                  }).then(() => loadTenantIntelData(activeTenantId))
                                }
                                className="rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2.5 py-1 text-[10px] font-mono font-semibold text-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                              >
                                +1 Patched
                              </button>
                            )}
                            {CAMPAIGN_STATUS_VALUES.filter((st) => st !== c.status).map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void updateRemediationCampaignProgress({
                                    tenantId: activeTenantId,
                                    campaign: c,
                                    status: st as RemediationCampaignStatus,
                                    completedCount:
                                      st === 'COMPLETED' ? c.totalCount : c.completedCount,
                                    notes: c.notes,
                                    actorRole,
                                  }).then(() => loadTenantIntelData(activeTenantId))
                                }
                                className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-[10px] font-mono text-[var(--text-primary)] hover:border-[var(--status-success)] cursor-pointer disabled:opacity-50"
                              >
                                → {st}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ModalDialog
        open={Boolean(patchVerifyTarget)}
        onClose={() => setPatchVerifyTarget(null)}
        title={
          bn
            ? 'প্রামাণিক প্যাচ যাচাইকরণ (PATCH_VERIFIED)'
            : 'Authoritative Patch Verification Evidence (PATCH_VERIFIED)'
        }
        subtitle={
          patchVerifyTarget
            ? `${patchVerifyTarget.cveId} · ${patchVerifyTarget.assetIdentifier}`
            : undefined
        }
      >
        <form onSubmit={(e) => void handleConfirmPatchVerification(e)} className="space-y-3 text-xs">
          <p className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-2.5 text-[var(--status-info)]">
            {bn
              ? 'PATCH_VERIFIED চিহ্নিত করতে প্রামাণিক রি-স্ক্যান বা স্বাধীন যাচাইকরণের রেফারেন্স ও ৬৪-অক্ষরের SHA-256 হ্যাশ আবশ্যক।'
              : 'PATCH_VERIFIED requires an authoritative re-scan/retest reference and 64-hex SHA-256 artifact digest. Unverified closure is prohibited.'}
          </p>
          <div className="space-y-1">
            <label htmlFor="ti-verify-method" className="block font-semibold text-[var(--text-primary)]">
              Verification Method
            </label>
            <select
              id="ti-verify-method"
              value={patchVerifyMethod}
              onChange={(e) => setPatchVerifyMethod(e.target.value as PatchVerificationMethod)}
              className="w-full min-h-[36px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="LIVE_RESCAN">LIVE_RESCAN — Authoritative Vulnerability Re-Scan</option>
              <option value="PACKAGE_ADVISORY_RETEST">PACKAGE_ADVISORY_RETEST — CycloneDX SBOM / OSV Re-Test</option>
              <option value="INDEPENDENT_QA_ATTESTATION">INDEPENDENT_QA_ATTESTATION — Independent QA / VAPT Retest</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="ti-verify-ref" className="block font-semibold text-[var(--text-primary)]">
              Evidence Reference ID (min 6 chars)
            </label>
            <input
              id="ti-verify-ref"
              type="text"
              required
              minLength={6}
              maxLength={80}
              value={patchVerifyRef}
              onChange={(e) => setPatchVerifyRef(e.target.value)}
              placeholder="e.g. OSV-RETEST-20261222 or VAPT-TICKET-884"
              className="w-full min-h-[36px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ti-verify-sha" className="block font-semibold text-[var(--text-primary)]">
              Evidence Artifact SHA-256 Digest (64 hex chars)
            </label>
            <input
              id="ti-verify-sha"
              type="text"
              required
              pattern="[0-9a-fA-F]{64}"
              maxLength={64}
              value={patchVerifyDigest}
              onChange={(e) => setPatchVerifyDigest(e.target.value)}
              placeholder="64-character hexadecimal SHA-256 digest"
              className="w-full min-h-[36px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ti-verify-notes" className="block font-semibold text-[var(--text-primary)]">
              Verification Notes (optional)
            </label>
            <textarea
              id="ti-verify-notes"
              rows={2}
              maxLength={220}
              value={patchVerifyNotes}
              onChange={(e) => setPatchVerifyNotes(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPatchVerifyTarget(null)}
              className="min-h-[36px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3.5 py-1.5 text-[var(--text-primary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[36px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50"
            >
              {bn ? 'PATCH_VERIFIED নিশ্চিত করুন' : 'Confirm PATCH_VERIFIED'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
