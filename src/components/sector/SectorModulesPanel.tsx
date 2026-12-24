import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  Gauge,
  KeyRound,
  Landmark,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  createSovereignTenant,
  fetchVerifiedSession,
  listAccessibleTenants,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  DigitalAssetRecord,
  listDigitalAssets,
} from '../../lib/registryStore';
import {
  assessAndSavePqcCryptoAsset,
  evaluateAndSaveSectorCompliance,
  listOtPassiveObservations,
  listPqcCryptoAssets,
  listSectorComplianceProfiles,
  OtPassiveObservationRecord,
  PqcCryptoAssetRecord,
  recordOtPassiveObservation,
  SectorComplianceProfileRecord,
  signOffSectorComplianceProfile,
} from '../../lib/sectorStore';
import {
  COMPLIANCE_FRAMEWORKS,
  ComplianceControlItem,
  ComplianceFramework,
  CONTROL_ATTESTATION_STATUS,
  OT_FRAME_ACTIONS,
  OT_PROTOCOLS,
  OT_TAP_MODES,
  OtFrameAction,
  OtProtocol,
  OtTapMode,
  PQC_CURRENT_ALGORITHMS,
  PQC_TARGET_STANDARDS,
  PqcCurrentAlgorithm,
  PqcTargetStandard,
  SAMPLE_SECTOR_TEMPLATES,
  SECTOR_TRACKS,
  SectorTrack,
  TLS_POSTURES,
  TlsPosture,
} from '../../shared/sectorSchema';
import {
  EmptyState,
  LoadingSkeleton,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export type SectorSubTab = 'cii_banking' | 'ot_scada' | 'pqc_crypto' | 'readiness_summary';

interface SectorModulesPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: SectorSubTab;
}

function formatDateTimeShort(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export const SectorModulesPanel: React.FC<SectorModulesPanelProps> = ({
  locale,
  initialSubTab = 'cii_banking',
}) => {
  const bn = locale === 'bn';
  const [subTab, setSubTab] = useState<SectorSubTab>(initialSubTab);

  // Tenant & Session Scope
  const [session, setSession] = useState<VerifiedSessionResponse | null>(null);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<string>('');

  // Persisted Data
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [profiles, setProfiles] = useState<SectorComplianceProfileRecord[]>([]);
  const [otObservations, setOtObservations] = useState<OtPassiveObservationRecord[]>([]);
  const [pqcAssets, setPqcAssets] = useState<PqcCryptoAssetRecord[]>([]);

  // Subtab 1: CII & Banking Compliance
  const [compTrack, setCompTrack] = useState<'CII_NATIONAL' | 'BANKING_FINANCE'>(
    SAMPLE_SECTOR_TEMPLATES.bankingCompliance.sectorTrack,
  );
  const [compFramework, setCompFramework] = useState<ComplianceFramework>(
    SAMPLE_SECTOR_TEMPLATES.bankingCompliance.framework,
  );
  const [compAssetId, setCompAssetId] = useState<string>('');
  const [compOrgName, setCompOrgName] = useState<string>(
    SAMPLE_SECTOR_TEMPLATES.bankingCompliance.organizationName,
  );
  const [compCirtReady, setCompCirtReady] = useState<boolean>(true);
  const [compResidencyVerified, setCompResidencyVerified] = useState<boolean>(true);
  const [compControls, setCompControls] = useState<ComplianceControlItem[]>(
    SAMPLE_SECTOR_TEMPLATES.bankingCompliance.controls,
  );
  const [signOffNotesById, setSignOffNotesById] = useState<Record<string, string>>({});

  // Subtab 2: OT / SCADA Passive-Only Telemetry
  const [otAssetId, setOtAssetId] = useState<string>('');
  const [otFacility, setOtFacility] = useState<string>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.facilityName,
  );
  const [otProtocol, setOtProtocol] = useState<OtProtocol>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.protocol,
  );
  const [otTapMode, setOtTapMode] = useState<OtTapMode>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.tapMode,
  );
  const [otFrameAction, setOtFrameAction] = useState<OtFrameAction>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.observedFrameAction,
  );
  const [otSourceIp, setOtSourceIp] = useState<string>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.sourceIp,
  );
  const [otDestPlc, setOtDestPlc] = useState<string>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.destinationPlc,
  );
  const [otMetricLabel, setOtMetricLabel] = useState<string>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.metricLabel,
  );
  const [otMetricValue, setOtMetricValue] = useState<string>(
    SAMPLE_SECTOR_TEMPLATES.otPassiveGrid.metricValue,
  );

  // Subtab 3: PQC Cryptography Inventory & Migration
  const [pqcAssetId, setPqcAssetId] = useState<string>('');
  const [pqcTrack, setPqcTrack] = useState<SectorTrack>('BANKING_FINANCE');
  const [pqcCurrentAlgo, setPqcCurrentAlgo] = useState<PqcCurrentAlgorithm>(
    SAMPLE_SECTOR_TEMPLATES.pqcBankingCbs.currentAlgorithm,
  );
  const [pqcTargetStd, setPqcTargetStd] = useState<PqcTargetStandard>(
    SAMPLE_SECTOR_TEMPLATES.pqcBankingCbs.targetPqcStandard,
  );
  const [pqcTlsPosture, setPqcTlsPosture] = useState<TlsPosture>(
    SAMPLE_SECTOR_TEMPLATES.pqcBankingCbs.tlsPosture,
  );
  const [pqcRetentionYears, setPqcRetentionYears] = useState<number>(15);
  const [pqcHsmBacked, setPqcHsmBacked] = useState<boolean>(true);
  const [pqcEditingRecordId, setPqcEditingRecordId] = useState<string>('');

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
      const [assetRows, profileRows, otRows, pqcRows] = await Promise.all([
        listDigitalAssets(tenantId),
        listSectorComplianceProfiles(tenantId),
        listOtPassiveObservations(tenantId),
        listPqcCryptoAssets(tenantId),
      ]);
      if (!mountedRef.current) return;
      setAssets(assetRows);
      setProfiles(profileRows);
      setOtObservations(otRows);
      setPqcAssets(pqcRows);

      if (assetRows.length > 0) {
        const firstId = assetRows[0].id;
        setCompAssetId((prev) => (prev && assetRows.some((a) => a.id === prev) ? prev : firstId));
        setPqcAssetId((prev) => (prev && assetRows.some((a) => a.id === prev) ? prev : firstId));
        const otCandidate = assetRows.find((a) => a.otPassiveOnly) ?? assetRows[0];
        setOtAssetId((prev) => (prev && assetRows.some((a) => a.id === prev) ? prev : otCandidate.id));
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
    setPqcEditingRecordId('');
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

  const selectedCompAsset = useMemo(
    () => assets.find((a) => a.id === compAssetId) ?? null,
    [assets, compAssetId],
  );
  const selectedOtAsset = useMemo(
    () => assets.find((a) => a.id === otAssetId) ?? null,
    [assets, otAssetId],
  );
  const selectedPqcAsset = useMemo(
    () => assets.find((a) => a.id === pqcAssetId) ?? null,
    [assets, pqcAssetId],
  );

  // Handlers for CII / Banking Compliance
  const handleLoadComplianceTemplate = (kind: 'banking' | 'cii') => {
    const tpl =
      kind === 'banking'
        ? SAMPLE_SECTOR_TEMPLATES.bankingCompliance
        : SAMPLE_SECTOR_TEMPLATES.ciiCompliance;
    setCompTrack(tpl.sectorTrack);
    setCompFramework(tpl.framework);
    setCompOrgName(tpl.organizationName);
    setCompCirtReady(tpl.cirtNotificationReady);
    setCompResidencyVerified(tpl.dataResidencyVerified);
    setCompControls(tpl.controls.map((c) => ({ ...c })));
  };

  const handleAddControlRow = () => {
    if (compControls.length >= 10) return;
    setCompControls((prev) => [
      ...prev,
      {
        controlCode: `SEC-CTRL-${prev.length + 1}`,
        title: 'Network segmentation & sovereign key management review',
        status: 'COMPLIANT',
        evidenceRef: 'EVIDENCE-REF-2026',
      },
    ]);
  };

  const handleUpdateControlRow = (
    idx: number,
    patch: Partial<ComplianceControlItem>,
  ) => {
    setCompControls((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const handleSubmitCompliance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantId || !selectedCompAsset) return;
    setBusyAction('eval_compliance');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const res = await evaluateAndSaveSectorCompliance({
        tenantId: selectedTenantId,
        sectorTrack: compTrack,
        framework: compFramework,
        organizationName: compOrgName,
        targetAssetId: selectedCompAsset.id,
        targetAssetIdentifier: selectedCompAsset.canonicalIdentifier,
        assetCriticality: selectedCompAsset.criticality,
        cirtNotificationReady: compCirtReady,
        dataResidencyVerified: compResidencyVerified,
        controls: compControls,
      });
      setStatusBanner(
        bn
          ? `কমপ্লায়েন্স মূল্যায়ন সম্পন্ন (${res.readinessScore}/100 · ${res.complianceGrade}) — প্রোফাইল: ${res.profileId}`
          : `Evaluated ${compFramework}: ${res.readinessScore}/100 (${res.complianceGrade}) — saved profile ${res.profileId}.`,
      );
      await loadWorkspaceData(selectedTenantId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleVerifyComplianceProfile = async (profileId: string) => {
    if (!selectedTenantId) return;
    const notes = (signOffNotesById[profileId] || '').trim();
    if (notes.length < 6) {
      setErrorBanner(
        bn
          ? 'ভেরিফিকেশনের জন্য ন্যূনতম ৬ অক্ষরের মন্তব্য লিখুন।'
          : 'Enter at least 6 characters of verification notes before signing off.',
      );
      return;
    }
    setBusyAction(`signoff_${profileId}`);
    setErrorBanner('');
    setStatusBanner('');
    try {
      await signOffSectorComplianceProfile({
        tenantId: selectedTenantId,
        profileId,
        signOffNotes: notes,
      });
      setStatusBanner(
        bn
          ? `কমপ্লায়েন্স প্রোফাইল ${profileId} অ্যাডমিন কর্তৃক ভেরিফায়েড হয়েছে।`
          : `Compliance profile ${profileId} verified and signed off.`,
      );
      await loadWorkspaceData(selectedTenantId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  // Handlers for OT / SCADA Passive Telemetry
  const handleRecordOtPassive = async (e: React.FormEvent, testActiveBlock = false) => {
    e.preventDefault();
    if (!selectedTenantId || !selectedOtAsset) return;
    setBusyAction(testActiveBlock ? 'ot_active_test' : 'ot_passive_submit');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const res = await recordOtPassiveObservation({
        tenantId: selectedTenantId,
        targetAssetId: selectedOtAsset.id,
        targetAssetIdentifier: selectedOtAsset.canonicalIdentifier,
        facilityName: otFacility,
        protocol: otProtocol,
        tapMode: otTapMode,
        observedFrameAction: otFrameAction,
        sourceIp: otSourceIp,
        destinationPlc: otDestPlc,
        metricLabel: otMetricLabel,
        metricValue: otMetricValue,
        activePollingRequested: testActiveBlock,
        allowActiveWriteCommand: testActiveBlock,
        passiveOnlyEnforced: !testActiveBlock,
      });
      setStatusBanner(
        bn
          ? `প্যাসিভ OT অবজারভেশন সংরক্ষিত (${res.observationId} · ${res.nistStage})`
          : `Recorded WORM OT passive observation ${res.observationId} (Stage: ${res.nistStage}).`,
      );
      await loadWorkspaceData(selectedTenantId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  // Handlers for PQC Assessment
  const handleAssessPqc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantId || !selectedPqcAsset) return;
    setBusyAction('assess_pqc');
    setErrorBanner('');
    setStatusBanner('');
    try {
      const existingRecord =
        pqcAssets.find((p) => p.id === pqcEditingRecordId) ??
        pqcAssets.find((p) => p.targetAssetId === selectedPqcAsset.id) ??
        null;

      const res = await assessAndSavePqcCryptoAsset({
        tenantId: selectedTenantId,
        targetAssetId: selectedPqcAsset.id,
        targetAssetIdentifier: selectedPqcAsset.canonicalIdentifier,
        assetCriticality: selectedPqcAsset.criticality,
        sectorTrack: pqcTrack,
        currentAlgorithm: pqcCurrentAlgo,
        targetPqcStandard: pqcTargetStd,
        tlsPosture: pqcTlsPosture,
        dataRetentionYears: pqcRetentionYears,
        hsmBackedKeys: pqcHsmBacked,
        existingRecord,
      });
      setPqcEditingRecordId('');
      setStatusBanner(
        bn
          ? `PQC মূল্যায়ন সম্পন্ন (${res.quantumVulnerability} · HNDL স্কোর: ${res.harvestRiskScore}/100)`
          : `PQC assessment saved for ${selectedPqcAsset.canonicalIdentifier}: ${res.quantumVulnerability} (HNDL Risk ${res.harvestRiskScore}/100).`,
      );
      await loadWorkspaceData(selectedTenantId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction('');
    }
  };

  // Cross-Sector KPIs
  const avgComplianceScore = useMemo(() => {
    if (profiles.length === 0) return 0;
    return Math.round(
      profiles.reduce((sum, p) => sum + p.readinessScore, 0) / profiles.length,
    );
  }, [profiles]);

  const otAnomalyCount = useMemo(
    () => otObservations.filter((o) => o.anomalyDetected).length,
    [otObservations],
  );

  const pqcReadyCount = useMemo(
    () => pqcAssets.filter((a) => a.quantumVulnerability === 'PQC_READY' || a.quantumVulnerability === 'HYBRID_TRANSITION').length,
    [pqcAssets],
  );

  if (tenants.length === 0 && !loading) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Building2 className="w-5 h-5 text-[var(--accent-primary)] mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn
                ? 'কোনো সভরেন টেন্যান্ট পাওয়া যায়নি (ফেজ ৮ সেক্টর মডিউল)'
                : 'No Sovereign Tenant Found (Phase 8 Sector Modules)'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {bn
                ? 'CII, ব্যাংকিং, প্যাসিভ OT/SCADA এবং PQC মডিউল ব্যবহার করতে একটি টেন্যান্ট তৈরি করুন।'
                : 'Provision a sovereign tenant to persist CII, Banking, OT passive, and PQC cryptographic readiness records.'}
            </p>
          </div>
        </div>
        {session?.identity.isPlatformAdmin && (
          <button
            type="button"
            disabled={busyAction === 'provision_tenant'}
            onClick={() => void handleProvisionDefaultTenant()}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-bold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>
              {bn ? 'ডিফল্ট জাতীয় SOC টেন্যান্ট তৈরি করুন' : 'Provision Default National SOC Tenant'}
            </span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Tenant Selector */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldCheck className="w-5 h-5 text-[var(--status-success)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn
                ? 'ফেজ ৮: সেক্টর মডিউল (CII · ব্যাংকিং · প্যাসিভ OT/SCADA · PQC)'
                : 'Phase 8: Sector Modules (CII · Banking · OT/SCADA Passive · PQC)'}
            </h2>
            <span className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--status-success)]">
              REAL · PHASE 8 ACTIVE
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {bn
              ? 'CII ও বাংলাদেশ ব্যাংক ICT কমপ্লায়েন্স, হার্ড-ইন্টারলকড প্যাসিভ OT/SCADA SPAN ডায়োড পর্যবেক্ষণ এবং FIPS 203/204/205 পোস্ট-কোয়ান্টাম মাইগ্রেশন।'
              : 'Evidence-backed CII & Bangladesh Bank ICT compliance, fail-closed passive-only OT/SCADA telemetry monitoring, and NIST FIPS 203/204/205 PQC readiness.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            value={selectedTenantId}
            onChange={(e) => void handleTenantChange(e.target.value)}
            aria-label="Select Tenant"
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)]"
          >
            {tenants.map((t) => (
              <option key={t.tenantId} value={t.tenantId}>
                {t.nameEn} ({t.tenantId})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadWorkspaceData(selectedTenantId)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[var(--accent-primary)]' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'সেক্টরাল গভর্নেন্স ও OT নিরাপত্তা নীতি' : 'Sectoral Compliance & OT Passive Governance'}
        description={
          bn
            ? 'ফেজ ২-তে নিবন্ধিত ডিজিটাল অ্যাসেটের বিপরীতে CII/ব্যাংকিং কমপ্লায়েন্স যাচাই, প্যাসিভ OT/SCADA পর্যবেক্ষণ এবং PQC মাইগ্রেশন গ্রেডিং সম্পন্ন করুন।'
            : 'Evaluate CII and banking ICT controls against Phase 2 verified assets, capture WORM passive OT/SCADA frames, and stage FIPS 203/204/205 PQC upgrades.'
        }
        steps={
          bn
            ? ['CII / ব্যাংকিং কন্ট্রোল', 'অ্যাডমিন স্বাক্ষর', 'প্যাসিভ OT ক্যাপচার', 'PQC মাইগ্রেশন']
            : ['Attest Controls', 'Admin Sign-Off', 'Passive OT Capture', 'Stage PQC Upgrade']
        }
      />

      {/* Banners */}
      {errorBanner && (
        <div role="alert" className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)] flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="font-mono">{errorBanner}</span>
        </div>
      )}
      {statusBanner && (
        <div role="status" className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs text-[var(--status-success)] flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="font-mono">{statusBanner}</span>
        </div>
      )}

      {assets.length === 0 && !loading && (
        <div className="rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-xs text-[var(--status-warning)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {bn
              ? 'কোনো ডিজিটাল অ্যাসেট নেই। আগে "ফেজ ২ ন্যাশনাল অ্যাসেট রেজিস্ট্রি" ট্যাবে অন্তত একটি অ্যাসেট যোগ করুন।'
              : 'No Digital Assets found for this tenant yet. Register at least one asset in Phase 2 National Asset Registry first to bind sector checks.'}
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
          <div className="text-[11px] font-mono text-[var(--text-secondary)]">
            {bn ? 'কমপ্লায়েন্স গড় স্কোর' : 'AVG COMPLIANCE SCORE'}
          </div>
          <div className="text-xl font-bold font-mono text-[var(--accent-primary)] mt-1 tabular-nums">
            {profiles.length > 0 ? `${avgComplianceScore}%` : '—'}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
            {profiles.length} {bn ? 'প্রোফাইল' : 'profiles'}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
          <div className="text-[11px] font-mono text-[var(--text-secondary)]">
            {bn ? 'OT/SCADA প্যাসিভ লগ' : 'OT PASSIVE OBSERVATIONS'}
          </div>
          <div className="text-xl font-bold font-mono text-[var(--status-success)] mt-1 tabular-nums">
            {otObservations.length}
          </div>
          <div className="text-[11px] text-[var(--status-warning)] mt-0.5 tabular-nums">
            {otAnomalyCount} {bn ? 'অসঙ্গতি চিহ্নিত' : 'anomalies observed'}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
          <div className="text-[11px] font-mono text-[var(--text-secondary)]">
            {bn ? 'PQC ক্রিপ্টো অ্যাসেট' : 'PQC CRYPTO INVENTORY'}
          </div>
          <div className="text-xl font-bold font-mono text-[var(--text-primary)] mt-1 tabular-nums">
            {pqcAssets.length}
          </div>
          <div className="text-[11px] text-[var(--status-success)] mt-0.5 tabular-nums">
            {pqcReadyCount} {bn ? 'হাইব্রিড/প্রস্তুত' : 'hybrid/PQC ready'}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
          <div className="text-[11px] font-mono text-[var(--text-secondary)]">
            {bn ? 'নিরাপত্তা ইন্টারলক' : 'OT PASSIVE INTERLOCK'}
          </div>
          <div className="text-sm font-bold font-mono text-[var(--status-success)] mt-2 flex items-center gap-1.5">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>FAIL-CLOSED ACTIVE</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {bn ? 'শূন্য সক্রিয় PLC রাইট' : 'Zero active PLC writes'}
          </div>
        </div>
      </div>

      {/* Subtab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
        {[
          {
            id: 'cii_banking' as const,
            labelBn: '১. CII ও ব্যাংকিং কমপ্লায়েন্স',
            labelEn: '1. CII & Banking Compliance',
            icon: Landmark,
          },
          {
            id: 'ot_scada' as const,
            labelBn: '২. প্যাসিভ OT/SCADA ডায়োড মনিটর',
            labelEn: '2. OT/SCADA Passive Monitor',
            icon: Gauge,
          },
          {
            id: 'pqc_crypto' as const,
            labelBn: '৩. PQC ক্রিপ্টোগ্রাফি (FIPS 203/204)',
            labelEn: '3. PQC Crypto Migration',
            icon: KeyRound,
          },
          {
            id: 'readiness_summary' as const,
            labelBn: '৪. সেক্টর রেডিনেস সারসংক্ষেপ',
            labelEn: '4. Cross-Sector Readiness',
            icon: Activity,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--accent-subtle)] border-[var(--accent-primary)] text-[var(--accent-primary)] font-semibold'
                  : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? tab.labelBn : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {loading && profiles.length === 0 && otObservations.length === 0 && pqcAssets.length === 0 && (
        <LoadingSkeleton rows={4} />
      )}

      {/* SUBTAB 1: CII & BANKING COMPLIANCE */}
      {subTab === 'cii_banking' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => void handleSubmitCompliance(e)}
            className="xl:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {bn
                  ? 'CII ও বাংলাদেশ ব্যাংক ICT কমপ্লায়েন্স মূল্যায়ন'
                  : 'CII & Banking Compliance Evaluation'}
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleLoadComplianceTemplate('banking')}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-[10px] font-mono font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                >
                  {bn ? 'ব্যাংকিং টেমপ্লেট' : 'Banking CBS'}
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadComplianceTemplate('cii')}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-[10px] font-mono font-semibold text-[var(--status-success)] hover:border-[var(--status-success)] cursor-pointer"
                >
                  {bn ? 'CII টেমপ্লেট' : 'CII Directive'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {bn ? 'সেক্টর ট্র্যাক' : 'Sector Track'}
                </span>
                <select
                  value={compTrack}
                  onChange={(e) => setCompTrack(e.target.value as 'CII_NATIONAL' | 'BANKING_FINANCE')}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  <option value="BANKING_FINANCE">BANKING_FINANCE</option>
                  <option value="CII_NATIONAL">CII_NATIONAL</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {bn ? 'ফ্রেমওয়ার্ক' : 'Regulatory Framework'}
                </span>
                <select
                  value={compFramework}
                  onChange={(e) => setCompFramework(e.target.value as ComplianceFramework)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {COMPLIANCE_FRAMEWORKS.map((fw) => (
                    <option key={fw} value={fw}>
                      {fw}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {bn ? 'লক্ষ্য ডিজিটাল অ্যাসেট' : 'Target Verified Asset'}
                </span>
                <select
                  value={compAssetId}
                  onChange={(e) => setCompAssetId(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.canonicalIdentifier} ({a.criticality})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {bn ? 'প্রতিষ্ঠানের নাম' : 'Organization Name'}
                </span>
                <input
                  type="text"
                  required
                  value={compOrgName}
                  onChange={(e) => setCompOrgName(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={compCirtReady}
                  onChange={(e) => setCompCirtReady(e.target.checked)}
                />
                <span>
                  {bn ? 'BGD e-GOV CIRT / BB এসকালেশন প্রস্তুত' : 'CIRT / Regulator Escalation Ready'}
                </span>
              </label>
              <label className="inline-flex items-center gap-2 text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={compResidencyVerified}
                  onChange={(e) => setCompResidencyVerified(e.target.checked)}
                />
                <span>
                  {bn ? 'সভরেন ডেটা রেসিডেন্সি যাচাইকৃত' : 'Bangladesh Data Residency Verified'}
                </span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {bn ? 'প্রমাণভিত্তিক কন্ট্রোল তালিকা' : 'Evidence-Backed Control Attestations'}
                </span>
                <button
                  type="button"
                  onClick={handleAddControlRow}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-[11px] font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                >
                  + {bn ? 'কন্ট্রোল যোগ করুন' : 'Add Control'}
                </button>
              </div>
              {compControls.map((ctrl, idx) => (
                <div
                  key={`${ctrl.controlCode}-${idx}`}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-2.5 space-y-2 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={ctrl.controlCode}
                      onChange={(e) => handleUpdateControlRow(idx, { controlCode: e.target.value })}
                      placeholder="Control Code"
                      aria-label={`Control ${idx + 1} Code`}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 font-mono text-[var(--text-primary)]"
                    />
                    <select
                      value={ctrl.status}
                      onChange={(e) =>
                        handleUpdateControlRow(idx, {
                          status: e.target.value as ComplianceControlItem['status'],
                        })
                      }
                      aria-label={`Control ${idx + 1} Status`}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 font-mono text-[var(--text-primary)]"
                    >
                      {CONTROL_ATTESTATION_STATUS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={ctrl.evidenceRef}
                      onChange={(e) => handleUpdateControlRow(idx, { evidenceRef: e.target.value })}
                      placeholder="Evidence Ref"
                      aria-label={`Control ${idx + 1} Evidence Reference`}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 font-mono text-[var(--text-primary)]"
                    />
                  </div>
                  <input
                    type="text"
                    value={ctrl.title}
                    onChange={(e) => handleUpdateControlRow(idx, { title: e.target.value })}
                    placeholder="Control Title"
                    aria-label={`Control ${idx + 1} Title`}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-[var(--text-primary)]"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={!selectedCompAsset || busyAction === 'eval_compliance'}
              className="w-full rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-bold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'eval_compliance'
                ? bn
                  ? 'মূল্যায়ন ও সংরক্ষণ হচ্ছে...'
                  : 'Evaluating & Saving...'
                : bn
                  ? 'কমপ্লায়েন্স মূল্যায়ন ও সংরক্ষণ করুন'
                  : 'Evaluate & Persist Compliance Profile'}
            </button>
          </form>

          {/* Persisted Compliance Profiles + Admin Sign-off */}
          <div className="xl:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn
                ? `সংরক্ষিত কমপ্লায়েন্স প্রোফাইল (${profiles.length})`
                : `Persisted Sector Compliance Profiles (${profiles.length})`}
            </h3>
            {profiles.length === 0 ? (
              <EmptyState
                title={bn ? 'কোনো প্রোফাইল সংরক্ষিত নেই' : 'No Compliance Profiles Yet'}
                description={
                  bn
                    ? 'এখনো কোনো কমপ্লায়েন্স মূল্যায়ন সংরক্ষিত হয়নি।'
                    : 'No sector compliance profiles recorded yet.'
                }
              />
            ) : (
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {profiles.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-[var(--text-primary)]">{p.organizationName}</div>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-mono font-bold ${
                          p.status === 'VERIFIED'
                            ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                            : p.status === 'REMEDIATION_OPEN'
                              ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                              : 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                        }`}
                      >
                        {p.status} · {p.readinessScore}/100
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                      {p.framework} · {p.targetAssetIdentifier} · {p.complianceGrade}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                      Digest: {p.assessmentDigestSha256.slice(0, 24)}... · {formatDateTimeShort(p.updatedAtMs)}
                    </div>
                    {p.status !== 'VERIFIED' ? (
                      <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={signOffNotesById[p.id] || ''}
                          onChange={(e) =>
                            setSignOffNotesById((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder={
                            bn
                              ? 'টেন্যান্ট অ্যাডমিন ভেরিফিকেশন নোট (>= ৬ অক্ষর)...'
                              : 'Tenant Admin sign-off rationale (>= 6 chars)...'
                          }
                          aria-label={bn ? 'ভেরিফিকেশন নোট' : 'Admin sign-off rationale'}
                          className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                        />
                        <button
                          type="button"
                          disabled={busyAction === `signoff_${p.id}`}
                          onClick={() => void handleVerifyComplianceProfile(p.id)}
                          className="inline-flex items-center gap-1 rounded bg-[var(--status-success)] px-3 py-1 text-[11px] font-bold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{bn ? 'ভেরিফাই করুন' : 'Admin Sign-Off'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[var(--status-success)] font-medium">
                        Verified by {p.approvedByUid.slice(0, 10)} · {p.signOffNotes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: OT / SCADA PASSIVE-ONLY MONITOR */}
      {subTab === 'ot_scada' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => void handleRecordOtPassive(e, false)}
            className="xl:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {bn
                    ? 'OT/SCADA প্যাসিভ-অনলি টেলিমেট্রি ক্যাপচার (SPAN / ডায়োড)'
                    : 'OT/SCADA Passive-Only Telemetry Capture (SPAN / Unidirectional Diode)'}
                </h3>
                <p className="text-[11px] text-[var(--status-success)] mt-0.5">
                  {bn
                    ? 'সিস্টেমটি ডিফল্টভাবে প্যাসিভ অবস্থায় চলে; কোনো সক্রিয় PLC রাইট বা অ্যাক্টিভ পোলিং API ও ডাটাবেস রুল দ্বারা নিষিদ্ধ।'
                    : 'Hard fail-closed passive boundary enforced at both REST API and WORM Firestore security rules.'}
                </p>
              </div>
              <Lock className="w-5 h-5 text-[var(--status-success)] shrink-0" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {bn ? 'টার্গেট OT অ্যাসেট' : 'Target Asset'}
                </span>
                <select
                  value={otAssetId}
                  onChange={(e) => setOtAssetId(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.canonicalIdentifier} {a.otPassiveOnly ? '[OT-PASSIVE]' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {bn ? 'প্ল্যান্ট / সাবস্টেশন' : 'Facility / Substation'}
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={otFacility}
                  onChange={(e) => setOtFacility(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Protocol</span>
                <select
                  value={otProtocol}
                  onChange={(e) => setOtProtocol(e.target.value as OtProtocol)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {OT_PROTOCOLS.map((pr) => (
                    <option key={pr} value={pr}>
                      {pr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Tap Mode</span>
                <select
                  value={otTapMode}
                  onChange={(e) => setOtTapMode(e.target.value as OtTapMode)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {OT_TAP_MODES.map((tm) => (
                    <option key={tm} value={tm}>
                      {tm}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Observed Frame</span>
                <select
                  value={otFrameAction}
                  onChange={(e) => setOtFrameAction(e.target.value as OtFrameAction)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {OT_FRAME_ACTIONS.map((fa) => (
                    <option key={fa} value={fa}>
                      {fa}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Source Host / IP</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={64}
                  value={otSourceIp}
                  onChange={(e) => setOtSourceIp(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Destination PLC / RTU</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={otDestPlc}
                  onChange={(e) => setOtDestPlc(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Sensor / Telemetry Label</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={otMetricLabel}
                  onChange={(e) => setOtMetricLabel(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Observed Metric Value</span>
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={80}
                  value={otMetricValue}
                  onChange={(e) => setOtMetricValue(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={!selectedOtAsset || busyAction === 'ot_passive_submit'}
                className="flex-1 rounded-md bg-[var(--status-success)] px-4 py-2 text-xs font-bold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'ot_passive_submit'
                  ? bn
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Recording Passive Frame...'
                  : bn
                    ? 'প্যাসিভ OT অবজারভেশন রেকর্ড করুন'
                    : 'Record Passive OT Observation (WORM)'}
              </button>
              <button
                type="button"
                disabled={!selectedOtAsset || busyAction === 'ot_active_test'}
                onClick={(e) => void handleRecordOtPassive(e, true)}
                className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-mono font-semibold text-[var(--status-danger)] hover:opacity-85 cursor-pointer disabled:opacity-50"
              >
                {bn ? 'অ্যাক্টিভ PLC কমান্ড ব্লক পরীক্ষা' : 'Test Active PLC Write Block (403)'}
              </button>
            </div>
          </form>

          {/* OT WORM Observations Feed */}
          <div className="xl:col-span-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn
                ? `অপরিবর্তনীয় প্যাসিভ OT/SCADA অডিট লগ (${otObservations.length})`
                : `Immutable OT/SCADA Passive Observations (${otObservations.length})`}
            </h3>
            {otObservations.length === 0 ? (
              <EmptyState
                title={bn ? 'কোনো OT পর্যবেক্ষণ নেই' : 'No Passive Observations'}
                description={
                  bn
                    ? 'এখনো কোনো প্যাসিভ OT/SCADA পর্যবেক্ষণ রেকর্ড হয়নি।'
                    : 'No passive OT/SCADA observations recorded yet.'
                }
              />
            ) : (
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {otObservations.map((obs) => (
                  <div
                    key={obs.id}
                    className={`rounded-md border p-3 space-y-1.5 text-xs ${
                      obs.anomalyDetected
                        ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{obs.facilityName}</span>
                      <span className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-0.5 text-[10px] font-mono font-semibold text-[var(--status-success)]">
                        {obs.tapMode} · PASSIVE={String(obs.passiveOnlyEnforced)}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                      {obs.protocol} · {obs.observedFrameAction} · {obs.sourceIp} -&gt; {obs.destinationPlc}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {obs.metricLabel}: <span className="font-mono font-semibold text-[var(--text-primary)]">{obs.metricValue}</span>
                    </div>
                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)]">
                      [{obs.nistStage}] {obs.recommendedHumanAction}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                      SHA-256: {obs.observationDigestSha256.slice(0, 24)}... · {formatDateTimeShort(obs.createdAtMs)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: PQC CRYPTO INVENTORY & HNDL READINESS */}
      {subTab === 'pqc_crypto' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => void handleAssessPqc(e)}
            className="xl:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>
                {bn
                  ? 'পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC) ও HNDL ঝুঁকি বিশ্লেষণ'
                  : 'Post-Quantum Cryptography (FIPS 203/204/205) Grading'}
              </span>
            </h3>

            <label className="block space-y-1 text-xs">
              <span className="text-[11px] text-[var(--text-secondary)]">
                {bn ? 'টার্গেট ডিজিটাল অ্যাসেট' : 'Target Verified Asset'}
              </span>
              <select
                value={pqcAssetId}
                onChange={(e) => setPqcAssetId(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
              >
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.canonicalIdentifier} ({a.criticality})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Sector Track</span>
                <select
                  value={pqcTrack}
                  onChange={(e) => setPqcTrack(e.target.value as SectorTrack)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {SECTOR_TRACKS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">TLS Posture</span>
                <select
                  value={pqcTlsPosture}
                  onChange={(e) => setPqcTlsPosture(e.target.value as TlsPosture)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {TLS_POSTURES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Current Algorithm</span>
                <select
                  value={pqcCurrentAlgo}
                  onChange={(e) => setPqcCurrentAlgo(e.target.value as PqcCurrentAlgorithm)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {PQC_CURRENT_ALGORITHMS.map((al) => (
                    <option key={al} value={al}>
                      {al}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Target PQC Standard</span>
                <select
                  value={pqcTargetStd}
                  onChange={(e) => setPqcTargetStd(e.target.value as PqcTargetStandard)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {PQC_TARGET_STANDARDS.map((ts) => (
                    <option key={ts} value={ts}>
                      {ts}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs items-center">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)]">Data Retention (Years)</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={pqcRetentionYears}
                  onChange={(e) => setPqcRetentionYears(Number(e.target.value || 1))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </label>
              <label className="inline-flex items-center gap-2 pt-4 text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pqcHsmBacked}
                  onChange={(e) => setPqcHsmBacked(e.target.checked)}
                />
                <span>{bn ? 'HSM কি-সংরক্ষিত' : 'HSM Hardware Keys'}</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={!selectedPqcAsset || busyAction === 'assess_pqc'}
              className="w-full rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-bold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'assess_pqc'
                ? bn
                  ? 'HNDL ও PQC বিশ্লেষণ চলছে...'
                  : 'Assessing PQC Posture...'
                : bn
                  ? 'PQC ও কোয়ান্টাম ঝুঁকি সংরক্ষণ করুন'
                  : 'Assess & Save PQC Readiness'}
            </button>
          </form>

          {/* PQC Inventory Table */}
          <div className="xl:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn
                ? `ক্রিপ্টোগ্রাফিক অ্যাসেট ইনভেন্টরি (${pqcAssets.length})`
                : `Persisted PQC Cryptographic Inventory (${pqcAssets.length})`}
            </h3>
            {pqcAssets.length === 0 ? (
              <EmptyState
                title={bn ? 'কোনো PQC মূল্যায়ন নেই' : 'No PQC Inventory'}
                description={
                  bn
                    ? 'এখনো কোনো PQC ক্রিপ্টো অ্যাসেট মূল্যায়ন করা হয়নি।'
                    : 'No PQC cryptographic assets assessed yet.'
                }
              />
            ) : (
              <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {pqcAssets.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {item.targetAssetIdentifier}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-mono font-bold ${
                          item.quantumVulnerability === 'PQC_READY'
                            ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                            : item.quantumVulnerability === 'HYBRID_TRANSITION'
                              ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]'
                              : item.quantumVulnerability === 'CRITICAL_LEGACY'
                                ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                                : 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                        }`}
                      >
                        {item.quantumVulnerability} · HNDL {item.harvestRiskScore}/100
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                      {item.currentAlgorithm} ({item.tlsPosture}) -&gt; {item.targetPqcStandard} · Rev #{item.auditRevision}
                    </div>
                    <div className="text-[11px] text-[var(--text-primary)]">{item.migrationGuidance}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        Digest: {item.pqcDigestSha256.slice(0, 20)}...
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPqcEditingRecordId(item.id);
                          setPqcAssetId(item.targetAssetId);
                          setPqcTrack(item.sectorTrack);
                          setPqcCurrentAlgo('ML_KEM_768');
                          setPqcTlsPosture('TLS_1_3_PURE_PQC');
                          setPqcTargetStd(item.targetPqcStandard);
                        }}
                        className="rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--accent-primary)] hover:opacity-85 cursor-pointer"
                      >
                        {bn ? 'ML-KEM-768 প্রোফাইল লোড' : 'Stage Upgrade -> ML_KEM_768'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 4: CROSS-SECTOR READINESS SUMMARY */}
      {subTab === 'readiness_summary' && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn
              ? 'জাতীয় সেক্টরাল সাইবার গভর্নেন্স সারসংক্ষেপ (ফেজ ১–৮)'
              : 'National Sectoral Readiness & Boundary Summary (Phases 1–8)'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-2">
              <div className="font-semibold text-[var(--accent-primary)]">
                {bn ? 'CII ও ব্যাংকিং কমপ্লায়েন্স' : 'CII & Banking Regulatory Controls'}
              </div>
              <p className="text-[var(--text-secondary)]">
                {bn
                  ? `${profiles.length}টি সংরক্ষিত প্রোফাইল; গড় স্কোর ${profiles.length > 0 ? `${avgComplianceScore}%` : '—'}। ভেরিফায়েড প্রোফাইল: ${profiles.filter((p) => p.status === 'VERIFIED').length}টি।`
                  : `${profiles.length} persisted assessment profiles, average readiness ${profiles.length > 0 ? `${avgComplianceScore}%` : '—'}, ${profiles.filter((p) => p.status === 'VERIFIED').length} admin-verified.`}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-2">
              <div className="font-semibold text-[var(--status-success)]">
                {bn ? 'OT/SCADA প্যাসিভ ও PQC প্রস্তুতি' : 'OT/SCADA Passive & PQC Migration'}
              </div>
              <p className="text-[var(--text-secondary)]">
                {bn
                  ? `${otObservations.length}টি প্যাসিভ WORM অবজারভেশন (০টি অ্যাক্টিভ রাইট) এবং ${pqcAssets.length}টি PQC ক্রিপ্টো অ্যাসেট ট্র্যাকড।`
                  : `${otObservations.length} WORM passive OT observations (zero active ICS writes) and ${pqcAssets.length} PQC cryptographic assets inventoried.`}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
