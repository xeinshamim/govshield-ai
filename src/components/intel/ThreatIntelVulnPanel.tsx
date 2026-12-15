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

export type IntelVulnSubTab = 'feeds_iocs' | 'correlation' | 'vulnerabilities' | 'campaigns';

interface ThreatIntelVulnPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: IntelVulnSubTab;
}

const PRIORITY_BADGE: Record<VulnPriorityTier, string> = {
  P1_EMERGENCY: 'border-rose-500/50 bg-rose-500/20 text-rose-200',
  P2_URGENT: 'border-orange-500/45 bg-orange-500/15 text-orange-200',
  P3_SCHEDULED: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
  P4_MONITOR: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200',
};

const TLP_BADGE: Record<TlpLevel, string> = {
  TLP_CLEAR: 'border-slate-500/50 bg-slate-800 text-slate-200',
  TLP_GREEN: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
  TLP_AMBER: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
  TLP_AMBER_STRICT: 'border-orange-500/50 bg-orange-500/15 text-orange-300',
  TLP_RED: 'border-rose-500/55 bg-rose-950/60 text-rose-200',
};

const SEVERITY_BADGE: Record<SiemSeverity, string> = {
  CRITICAL: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
  HIGH: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
  MEDIUM: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
  LOW: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-300',
  INFO: 'border-slate-600 bg-slate-800 text-slate-300',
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

  // Vulnerability registration form
  const [showVulnForm, setShowVulnForm] = useState<boolean>(false);
  const [vulnCveId, setVulnCveId] = useState<string>('CVE-2026-21409');
  const [vulnTitle, setVulnTitle] = useState<string>(
    'Remote Pre-Auth Command Injection in Edge Reverse Proxy',
  );
  const [vulnProduct, setVulnProduct] = useState<string>('NGINX / OpenSSL Gateway 1.26.x');
  const [vulnAssetId, setVulnAssetId] = useState<string>('');
  const [vulnManualAsset, setVulnManualAsset] = useState<string>('gw-cbs-prd-01.bank.internal');
  const [vulnCriticality, setVulnCriticality] = useState<VulnAssetCriticality>('CRITICAL_CII');
  const [vulnCvss, setVulnCvss] = useState<number>(9.8);
  const [vulnEpss, setVulnEpss] = useState<number>(89);
  const [vulnKev, setVulnKev] = useState<boolean>(true);
  const [vulnInternet, setVulnInternet] = useState<boolean>(true);
  const [vulnSource, setVulnSource] = useState<VulnDiscoverySource>('PASSIVE_ADVISORY');
  const [vulnGrantId, setVulnGrantId] = useState<string>('');
  const [vulnNotes, setVulnNotes] = useState<string>(
    'Detected via passive version banner & vendor advisory cross-check; emergency patch window requested.',
  );
  const [riskReasonMap, setRiskReasonMap] = useState<Record<string, string>>({});

  // Remediation Campaign form
  const [showCampForm, setShowCampForm] = useState<boolean>(false);
  const [campTitleEn, setCampTitleEn] = useState<string>(
    'P1 Emergency Edge Gateway & CII Webroot Patch Sprint',
  );
  const [campTitleBn, setCampTitleBn] = useState<string>(
    'P1 জরুরি এজ গেটওয়ে ও সিআইআই প্যাচ স্প্রিন্ট',
  );
  const [campPriority, setCampPriority] = useState<VulnPriorityTier>('P1_EMERGENCY');
  const [campCves, setCampCves] = useState<string>('CVE-2026-21409');
  const [campAssets, setCampAssets] = useState<string>('gw-cbs-prd-01.bank.internal');
  const [campOwner, setCampOwner] = useState<string>('CII Infrastructure Patch Team');
  const [campSlaDays, setCampSlaDays] = useState<number>(2);
  const [campNotes, setCampNotes] = useState<string>(
    '48-hour emergency maintenance coordination with zero-downtime blue/green failover.',
  );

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
        await loadTenantIntelData(chosenTenant);
      } else {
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
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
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
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update vulnerability status.');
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
      <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
                PHASE 6 · REAL PERSISTED
              </span>
              <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-cyan-300">
                STIX 2.1 · TLP GOVERNANCE
              </span>
              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                CVSS · EPSS · KEV · CII SLA
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-100 flex items-center gap-2">
              <Radio className="h-5 w-5 text-cyan-400 shrink-0" />
              <span>
                {bn
                  ? 'থ্রেট ইন্টেলিজেন্স (STIX 2.1) ও ভালনারেবিলিটি ম্যানেজমেন্ট'
                  : 'Threat Intelligence (STIX 2.1) & Vulnerability Management'}
              </span>
            </h2>
            <p className="text-xs text-slate-400 max-w-3xl">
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
                className="rounded-md border border-slate-700 bg-[#0A0F1E] px-3 py-1.5 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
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
                className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {bn ? 'ডিফল্ট SOC টেন্যান্ট তৈরি করুন' : 'Provision Default SOC Tenant'}
              </button>
            ) : null}

            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40 hover:text-cyan-300 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {bn ? 'রিফ্রেশ' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-md border border-slate-800 bg-[#0A0F1E] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'থ্রেট ফিড' : 'REGISTERED FEEDS'}
            </div>
            <div className="mt-1 text-xl font-bold text-slate-100">{feeds.length}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-[#0A0F1E] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'সক্রিয় STIX IOC' : 'ACTIVE STIX IOCS'}
            </div>
            <div className="mt-1 text-xl font-bold text-cyan-300">{activeIocCount}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-[#0A0F1E] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'P1 জরুরি CVE' : 'OPEN P1 EMERGENCY CVES'}
            </div>
            <div className="mt-1 text-xl font-bold text-rose-300">{p1VulnCount}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-[#0A0F1E] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'রিমেডিয়েশন ক্যাম্পেইন' : 'REMEDIATION CAMPAIGNS'}
            </div>
            <div className="mt-1 text-xl font-bold text-emerald-300">{campaigns.length}</div>
          </div>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="rounded-md border border-rose-500/45 bg-rose-950/35 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1">{notice}</div>
        </div>
      )}

      {!activeTenantId ? (
        <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-6 text-center text-xs text-slate-400">
          {bn
            ? 'কোনো সক্রিয় টেন্যান্ট পাওয়া যায়নি। প্রথমে Phase 1 ফাউন্ডেশনে একটি টেন্যান্ট তৈরি করুন।'
            : 'No accessible sovereign tenant found. Provision or join a tenant in Phase 1 Foundation first.'}
        </div>
      ) : (
        <>
          {/* Sub-Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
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
                      ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#0D1426] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{bn ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* SUB-TAB 1: FEEDS & STIX 2.1 IOC LEDGER */}
          {subTab === 'feeds_iocs' && (
            <div className="space-y-4">
              {/* Threat Feeds Section */}
              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">
                      {bn ? 'নিবন্ধিত থ্রেট ইন্টেলিজেন্স ফিড' : 'Registered Threat Intelligence Feeds'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {bn
                        ? 'কেবল Tenant Admin / Platform Admin নতুন ফিড নিবন্ধন বা বাতিল করতে পারবেন।'
                        : 'Only Tenant Admins / Platform Admins can register or revoke sovereign intelligence feeds.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFeedForm((p) => !p)}
                    className="inline-flex items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {bn ? 'নতুন ফিড নিবন্ধন' : 'Register Threat Feed'}
                  </button>
                </div>

                {showFeedForm && (
                  <form
                    onSubmit={(e) => void handleCreateFeed(e)}
                    className="rounded-md border border-slate-800 bg-[#0A0F1E] p-3.5 space-y-3"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {bn ? 'ফিডের নাম' : 'Feed Name'}
                        </label>
                        <input
                          required
                          value={feedName}
                          onChange={(e) => setFeedName(e.target.value)}
                          className="w-full rounded border border-slate-700 bg-[#0D1426] px-2.5 py-1.5 text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {bn ? 'সোর্সের ধরন' : 'Source Type'}
                        </label>
                        <select
                          value={feedSourceType}
                          onChange={(e) => setFeedSourceType(e.target.value as ThreatFeedSourceType)}
                          className="w-full rounded border border-slate-700 bg-[#0D1426] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                        >
                          {THREAT_FEED_SOURCE_TYPES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {bn ? 'ডিফল্ট TLP' : 'Default TLP'}
                        </label>
                        <select
                          value={feedTlp}
                          onChange={(e) => setFeedTlp(e.target.value as TlpLevel)}
                          className="w-full rounded border border-slate-700 bg-[#0D1426] px-2.5 py-1.5 text-xs font-mono text-slate-100"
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
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {bn ? 'TAXII / অ্যাডভাইজরি রেফারেন্স URI' : 'TAXII / Advisory Endpoint Reference'}
                        </label>
                        <input
                          required
                          value={feedEndpoint}
                          onChange={(e) => setFeedEndpoint(e.target.value)}
                          className="w-full rounded border border-slate-700 bg-[#0D1426] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {bn ? 'ট্রাস্ট স্কোর (০–১০০)' : 'Trust Score (0–100)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={feedTrust}
                          onChange={(e) => setFeedTrust(Number(e.target.value))}
                          className="w-full rounded border border-slate-700 bg-[#0D1426] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowFeedForm(false)}
                        className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                      >
                        {bn ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded border border-emerald-500/45 bg-emerald-500/20 px-4 py-1.5 text-xs font-semibold text-emerald-200 cursor-pointer"
                      >
                        {bn ? 'ফিড সংরক্ষণ করুন' : 'Save Feed'}
                      </button>
                    </div>
                  </form>
                )}

                {feeds.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {feeds.map((f) => (
                      <div
                        key={f.id}
                        className="rounded border border-slate-800 bg-[#0A0F1E] p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-100 truncate">{f.name}</span>
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${TLP_BADGE[f.defaultTlp]}`}>
                              {f.defaultTlp}
                            </span>
                            <span className="font-mono text-[10px] text-emerald-300">
                              {f.status}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 truncate">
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
                            className="rounded border border-slate-700 px-2.5 py-1 text-[11px] font-mono text-slate-300 hover:border-cyan-500/40 cursor-pointer shrink-0"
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
                className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono font-bold text-cyan-300 flex items-center gap-1.5">
                    <Upload className="h-4 w-4" />
                    <span>
                      {bn
                        ? 'STIX 2.1 বান্ডেল ইনজেশন ও SHA-256 ডিডুপ্লিকেশন'
                        : 'STIX 2.1 BUNDLE INGESTION & SHA-256 DEDUPLICATION'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStixJsonInput(SAMPLE_STIX_BUNDLE_JSON)}
                    className="text-[11px] font-mono text-cyan-400 hover:underline cursor-pointer"
                  >
                    {bn ? 'নমুনা BGD-CIRT STIX 2.1 বান্ডেল ভরুন' : 'Load Sample BGD-CIRT STIX 2.1 Bundle'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {bn ? 'লক্ষ্য সক্রিয় ফিড' : 'Target ACTIVE Feed'}
                    </label>
                    <select
                      required
                      value={ingestFeedId}
                      onChange={(e) => setIngestFeedId(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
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
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {bn ? 'TLP স্তর' : 'TLP Marking'}
                    </label>
                    <select
                      value={ingestTlp}
                      onChange={(e) => setIngestTlp(e.target.value as TlpLevel)}
                      className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                    >
                      {TLP_LEVEL_VALUES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {bn ? 'মেয়াদ (দিন)' : 'Indicator TTL (Days)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={ingestTtlDays}
                      onChange={(e) => setIngestTtlDays(Number(e.target.value))}
                      className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                    />
                  </div>
                </div>

                <textarea
                  rows={6}
                  required
                  value={stixJsonInput}
                  onChange={(e) => setStixJsonInput(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#090D1A] p-2.5 text-[11px] font-mono text-slate-200"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Max TLP Export Boundary"
                      value={exportMaxTlp}
                      onChange={(e) => setExportMaxTlp(e.target.value as TlpLevel)}
                      className="rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-200"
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
                      className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 disabled:opacity-40 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {bn ? 'STIX 2.1 এক্সপোর্ট' : 'Export STIX 2.1 (.json)'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={busy || !ingestFeedId}
                    className="inline-flex items-center gap-1.5 rounded border border-emerald-500/45 bg-emerald-500/20 px-4 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-45 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {bn ? 'পার্স, ডিডুপ ও সংরক্ষণ করুন' : 'Parse, Deduplicate & Persist IOCs'}
                  </button>
                </div>
              </form>

              {/* IOC Table */}
              {iocs.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0D1426]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-[#0A0F1E] font-mono text-[11px] text-slate-400">
                      <tr>
                        <th className="px-3 py-2.5">{bn ? 'ইন্ডিকেটর (IOC)' : 'Indicator (IOC)'}</th>
                        <th className="px-3 py-2.5">Severity / TLP</th>
                        <th className="px-3 py-2.5">MITRE & Actor</th>
                        <th className="px-3 py-2.5">{bn ? 'স্ট্যাটাস' : 'Status'}</th>
                        <th className="px-3 py-2.5">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {iocs.map((i) => (
                        <tr key={i.id} className="hover:bg-slate-900/40">
                          <td className="px-3 py-2.5">
                            <div className="font-mono font-semibold text-cyan-200 break-all">
                              [{i.iocType}] {i.canonicalValue}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-sm">
                              {i.description}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 space-x-1 whitespace-nowrap">
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${SEVERITY_BADGE[i.severity]}`}>
                              {i.severity} ({i.confidence}%)
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${TLP_BADGE[i.tlpLevel]}`}>
                              {i.tlpLevel}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                            <div>{i.threatActor}</div>
                            <div className="text-slate-500">{i.mitreTechniques.join(', ') || '—'}</div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-emerald-300">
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
                                className="rounded border border-amber-500/40 px-2 py-0.5 text-[10px] font-mono text-amber-200 hover:bg-amber-500/15 cursor-pointer"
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
                                className="rounded border border-rose-500/40 px-2 py-0.5 text-[10px] font-mono text-rose-200 hover:bg-rose-500/15 cursor-pointer"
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
              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-100">
                    {bn
                      ? 'ডিটারমিনিস্টিক IOC বনাম অ্যাসেট ও OCSF ইভেন্ট কোরিলেশন'
                      : 'Deterministic IOC Correlation (Phase 2 Assets + Phase 3 OCSF Events)'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {bn
                      ? `বর্তমান স্কোপ: ${activeIocCount} সক্রিয় IOC · ${assets.length} ডিজিটাল অ্যাসেট · ${events.length} OCSF ইভেন্ট`
                      : `Live Tenant Scope: ${activeIocCount} active IOCs · ${assets.length} registered Digital Assets · ${events.length} OCSF-1.1 Security Events`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy || activeIocCount === 0}
                  onClick={() => void handleRunCorrelation()}
                  className="inline-flex items-center gap-2 rounded-md border border-cyan-500/45 bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Crosshair className="h-4 w-4" />
                  {bn ? 'লাইভ কোরিলেশন চালান' : 'Run Live IOC Correlation'}
                </button>
              </div>

              {correlationResult && (
                <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span className={correlationResult.matchCount > 0 ? 'text-rose-300 font-bold' : 'text-emerald-300 font-bold'}>
                      {correlationResult.matchCount > 0
                        ? `MATCHES FOUND: ${correlationResult.matchCount}`
                        : 'ZERO IOC MATCHES DETECTED ACROSS CURRENT TENANT TELEMETRY'}
                    </span>
                    <span className="text-slate-400">Correlated At: {correlationResult.correlatedAt}</span>
                  </div>

                  {correlationResult.matches.map((m) => (
                    <div
                      key={m.matchId}
                      className="rounded border border-rose-500/35 bg-rose-950/20 p-3 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span className="font-bold text-rose-200">
                          [{m.targetScope}] {m.iocType}: {m.canonicalValue}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] ${SEVERITY_BADGE[m.severity]}`}>
                          {m.severity} · {m.confidence}%
                        </span>
                      </div>
                      <div className="text-slate-200">Target: {m.targetLabel}</div>
                      <div className="text-[11px] text-slate-400">{m.matchReason}</div>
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
                  <h3 className="text-sm font-bold text-slate-100">
                    {bn
                      ? 'জাতীয় CII ভালনারেবিলিটি ঝুঁকি স্কোরিং ও SLA রেজিস্টার'
                      : 'National CII Vulnerability Prioritization & SLA Register'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {bn
                      ? 'AUTHORIZED_SCAN ফাইন্ডিংয়ের জন্য Phase 2 অনুমোদন গ্র্যান্ট বাধ্যতামূলক; RISK_ACCEPTED কেবল স্বাধীন অ্যাডমিন অনুমোদনে সম্ভব।'
                      : 'AUTHORIZED_SCAN findings enforce Phase 2 Authorization Grant linkage; RISK_ACCEPTED enforces independent admin separation of duties.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVulnForm((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {bn ? 'CVE ফাইন্ডিং নিবন্ধন ও স্কোর' : 'Register & Score CVE Finding'}
                </button>
              </div>

              {showVulnForm && (
                <form
                  onSubmit={(e) => void handleCreateVuln(e)}
                  className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">CVE ID</label>
                      <input
                        required
                        value={vulnCveId}
                        onChange={(e) => setVulnCveId(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {bn ? 'ভালনারেবিলিটি শিরোনাম' : 'Vulnerability Title'}
                      </label>
                      <input
                        required
                        value={vulnTitle}
                        onChange={(e) => setVulnTitle(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {bn ? 'আক্রান্ত সফটওয়্যার / প্রোডাক্ট' : 'Affected Product / Component'}
                      </label>
                      <input
                        required
                        value={vulnProduct}
                        onChange={(e) => setVulnProduct(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {bn ? 'লক্ষ্য ডিজিটাল অ্যাসেট' : 'Target Digital Asset'}
                      </label>
                      {assets.length > 0 ? (
                        <select
                          value={vulnAssetId}
                          onChange={(e) => setVulnAssetId(e.target.value)}
                          className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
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
                          className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {bn ? 'ডিসকভারি সোর্স' : 'Discovery Source'}
                      </label>
                      <select
                        value={vulnSource}
                        onChange={(e) => setVulnSource(e.target.value as VulnDiscoverySource)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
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
                      <label className="block text-[11px] text-slate-400 mb-1">CVSS (0–10)</label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={10}
                        value={vulnCvss}
                        onChange={(e) => setVulnCvss(Number(e.target.value))}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">EPSS %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={vulnEpss}
                        onChange={(e) => setVulnEpss(Number(e.target.value))}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                    </div>
                    {assets.length === 0 && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Criticality</label>
                        <select
                          value={vulnCriticality}
                          onChange={(e) =>
                            setVulnCriticality(e.target.value as VulnAssetCriticality)
                          }
                          className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                        >
                          {ASSET_CRITICALITY_VALUES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <label className="flex items-center gap-2 text-xs text-slate-200 pt-4 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vulnKev}
                        onChange={(e) => setVulnKev(e.target.checked)}
                      />
                      <span>KEV Listed</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-200 pt-4 cursor-pointer">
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
                      <label className="block text-[11px] text-amber-300 mb-1">
                        {bn
                          ? 'বাধ্যতামূলক Phase 2 অনুমোদন গ্র্যান্ট আইডি (Fail-Closed)'
                          : 'Required Phase 2 Authorization Grant ID (Fail-Closed)'}
                      </label>
                      {grants.length > 0 ? (
                        <select
                          required
                          value={vulnGrantId}
                          onChange={(e) => setVulnGrantId(e.target.value)}
                          className="w-full rounded border border-amber-500/40 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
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
                          className="w-full rounded border border-amber-500/40 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                        />
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {bn ? 'রিমেডিয়েশন নোট' : 'Initial Remediation Notes'}
                    </label>
                    <input
                      value={vulnNotes}
                      onChange={(e) => setVulnNotes(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs text-slate-100"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowVulnForm(false)}
                      className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                    >
                      {bn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded border border-emerald-500/45 bg-emerald-500/20 px-4 py-1.5 text-xs font-semibold text-emerald-200 cursor-pointer"
                    >
                      {bn ? 'ঝুঁকি স্কোর ও সংরক্ষণ করুন' : 'Score Risk & Register CVE'}
                    </button>
                  </div>
                </form>
              )}

              {vulns.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-800 bg-[#0D1426] p-8 text-center text-xs text-slate-400">
                  {bn
                    ? 'এই টেন্যান্টে এখনও কোনো ভালনারেবিলিটি ফাইন্ডিং নিবন্ধিত হয়নি।'
                    : 'No vulnerability findings registered in this tenant yet.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {vulns.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyan-200">
                            {v.cveId}
                          </span>
                          <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${PRIORITY_BADGE[v.priorityTier]}`}>
                            {v.priorityTier} · Risk {v.riskScore}/100
                          </span>
                          <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                            {v.status}
                          </span>
                          {v.kevListed && (
                            <span className="rounded border border-rose-500/50 bg-rose-950/60 px-1.5 py-0.5 font-mono text-[10px] text-rose-200">
                              KEV
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          SLA Due: {formatDateShort(v.slaDueAtMs)} · CVSS {(v.cvssTenths / 10).toFixed(1)} · EPSS {v.epssPercentile}%
                        </div>
                      </div>

                      <div className="text-xs font-semibold text-slate-100">
                        {v.titleEn} — <span className="font-mono text-slate-400">{v.assetIdentifier} ({v.assetCriticality})</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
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
                              className="rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1 text-[10px] font-mono text-slate-200 hover:border-cyan-500/40 cursor-pointer"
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
                              className="rounded border border-amber-500/35 bg-[#0A0F1E] px-2 py-1 text-[11px] text-slate-100 w-56"
                            />
                            <button
                              type="button"
                              disabled={busy || (v.createdBy === currentUid && !isPlatformAdmin)}
                              onClick={() => void handleVulnStatusChange(v, 'RISK_ACCEPTED')}
                              className="inline-flex items-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 px-2.5 py-1 text-[10px] font-mono font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 cursor-pointer"
                            >
                              <Lock className="h-3 w-3" />
                              Accept Risk
                            </button>
                          </div>
                        )}
                      </div>

                      {v.riskAcceptedBy && (
                        <div className="text-[11px] font-mono text-amber-300">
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
                  <h3 className="text-sm font-bold text-slate-100">
                    {bn
                      ? 'সমন্বিত SLA রিমেডিয়েশন ক্যাম্পেইন'
                      : 'Coordinated SLA Remediation Campaigns'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {bn
                      ? 'মাল্টি-অ্যাসেট CVE প্যাচিং স্প্রিন্ট ও যাচাইকরণ অগ্রগতি ট্র্যাক করুন।'
                      : 'Coordinate multi-asset CVE patching sprints and verify SLA completion.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCampForm((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {bn ? 'নতুন ক্যাম্পেইন তৈরি করুন' : 'Create Remediation Campaign'}
                </button>
              </div>

              {showCampForm && (
                <form
                  onSubmit={(e) => void handleCreateCampaign(e)}
                  className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {bn ? 'শিরোনাম (ইংরেজি)' : 'Campaign Title (EN)'}
                      </label>
                      <input
                        required
                        value={campTitleEn}
                        onChange={(e) => setCampTitleEn(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {bn ? 'শিরোনাম (বাংলা)' : 'Campaign Title (BN)'}
                      </label>
                      <input
                        value={campTitleBn}
                        onChange={(e) => setCampTitleBn(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Priority Tier</label>
                      <select
                        value={campPriority}
                        onChange={(e) => setCampPriority(e.target.value as VulnPriorityTier)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      >
                        {VULN_PRIORITY_TIERS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Owner Team</label>
                      <input
                        required
                        value={campOwner}
                        onChange={(e) => setCampOwner(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">SLA Window (Days)</label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={campSlaDays}
                        onChange={(e) => setCampSlaDays(Number(e.target.value))}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Target CVEs (comma-separated)
                      </label>
                      <input
                        value={campCves}
                        onChange={(e) => setCampCves(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Target Assets (comma-separated)
                      </label>
                      <input
                        value={campAssets}
                        onChange={(e) => setCampAssets(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCampForm(false)}
                      className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                    >
                      {bn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded border border-emerald-500/45 bg-emerald-500/20 px-4 py-1.5 text-xs font-semibold text-emerald-200 cursor-pointer"
                    >
                      {bn ? 'ক্যাম্পেইন তৈরি করুন' : 'Create Campaign'}
                    </button>
                  </div>
                </form>
              )}

              {campaigns.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-800 bg-[#0D1426] p-8 text-center text-xs text-slate-400">
                  {bn
                    ? 'এখনও কোনো রিমেডিয়েশন ক্যাম্পেইন তৈরি করা হয়নি।'
                    : 'No remediation campaigns scheduled yet.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {campaigns.map((c) => {
                    const pct = Math.min(100, Math.round((c.completedCount / Math.max(1, c.totalCount)) * 100));
                    return (
                      <div
                        key={c.id}
                        className="rounded-lg border border-slate-800 bg-[#0D1426] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-100">
                              {bn && c.titleBn ? c.titleBn : c.titleEn}
                            </span>
                            <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${PRIORITY_BADGE[c.priorityTier]}`}>
                              {c.priorityTier}
                            </span>
                            <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                              {c.status}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-slate-400">
                            Owner: {c.ownerLabel} · SLA: {formatDateShort(c.slaDueAtMs)}
                          </span>
                        </div>

                        <div className="w-full h-2 rounded bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="font-mono text-[11px] text-slate-400">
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
                                className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-mono text-cyan-200 cursor-pointer"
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
                                className="rounded border border-slate-700 bg-[#0A0F1E] px-2 py-1 text-[10px] font-mono text-slate-300 hover:border-emerald-500/40 cursor-pointer"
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
    </div>
  );
};
