import React, { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Download,
  FileCheck,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { listAiInvocations, listAuditEvents, verifyTenantAuditChain } from '../../lib/foundationStore';
import { listDigitalAssets } from '../../lib/registryStore';
import { listSecurityAlerts } from '../../lib/siemStore';
import { listDetectionRules } from '../../lib/detectionStore';
import { listVulnerabilityFindings } from '../../lib/threatVulnStore';
import { listPlaybookExecutions } from '../../lib/soarStore';
import {
  createGovernanceAttestation,
  fetchExecutiveSummary,
  listGovernanceAttestations,
  listOtPassiveObservations,
  listPqcCryptoAssets,
  listSectorComplianceProfiles,
  verifyGovernanceAttestation,
  AttestationVerificationResult,
  ExecutivePlatformSummary,
  GovernanceAttestationRecord,
  SectorComplianceProfileRecord,
} from '../../lib/sectorStore';
import {
  evaluateLiveComplianceAttestation,
  LiveAttestationResult,
  LiveConsoleModuleProps,
} from '../../lib/liveOpsClient';
import { ComplianceFramework } from '../../shared/sectorSchema';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import { FederatedBenchmarkTenantPanel } from './FederatedBenchmarkTenantPanel';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  MetricTile,
  ModalDialog,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export const CisoExecutiveView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  bn,
  verifiedSession,
  onNavigateTab,
}) => {
  const [hubTab, setHubTab] = useState<'health' | 'benchmark'>('health');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attestation, setAttestation] = useState<LiveAttestationResult | null>(null);
  const [serverSummary, setServerSummary] = useState<ExecutivePlatformSummary | null>(null);
  const [governanceAttestations, setGovernanceAttestations] = useState<GovernanceAttestationRecord[]>([]);
  const [verificationMap, setVerificationMap] = useState<Record<string, AttestationVerificationResult>>({});
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [signingModalOpen, setSigningModalOpen] = useState(false);
  const [signTitle, setSignTitle] = useState('');
  const [signNotes, setSignNotes] = useState('');
  const [signFramework, setSignFramework] = useState<ComplianceFramework>('ISO_27001_2022');
  const [signingLoading, setSigningLoading] = useState(false);
  const [profiles, setProfiles] = useState<SectorComplianceProfileRecord[]>([]);
  const [counts, setCounts] = useState({
    verifiedAssets: 0,
    totalAssets: 0,
    openVulns: 0,
    criticalAlerts: 0,
    pqcReady: 0,
    pqcTotal: 0,
    otCount: 0,
  });

  const loadExecutiveMetrics = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [assets, alerts, rules, vulns, aiList, auditList, secProfiles, pqcList, otList, execs, liveSummary, attList] =
        await Promise.all([
          listDigitalAssets(tid),
          listSecurityAlerts(tid),
          listDetectionRules(tid),
          listVulnerabilityFindings(tid),
          listAiInvocations(tid),
          listAuditEvents(tid),
          listSectorComplianceProfiles(tid),
          listPqcCryptoAssets(tid),
          listOtPassiveObservations(tid),
          listPlaybookExecutions(tid),
          fetchExecutiveSummary(tid).catch(() => null),
          listGovernanceAttestations(tid).catch(() => []),
        ]);

      const auditVerify = await verifyTenantAuditChain(tid, auditList);
      setProfiles(secProfiles);
      setServerSummary(liveSummary);
      setGovernanceAttestations(attList);

      const verifiedAssets = assets.filter((a) => a.verificationStatus === 'VERIFIED').length;
      const untriagedCritical = alerts.filter(
        (a) => a.severity === 'CRITICAL' && a.status === 'OPEN',
      ).length;
      const pqcReady = pqcList.filter((p) => p.quantumVulnerability === 'PQC_READY').length;

      setCounts({
        verifiedAssets,
        totalAssets: assets.length,
        openVulns: vulns.filter((v) => v.status === 'OPEN').length,
        criticalAlerts: untriagedCritical,
        pqcReady,
        pqcTotal: pqcList.length,
        otCount: otList.length,
      });

      const att = await evaluateLiveComplianceAttestation({
        tenantId: tid,
        metrics: {
          verifiedAssets,
          totalAssets: assets.length,
          triagedAlerts: alerts.filter((a) => a.status !== 'OPEN').length,
          totalAlerts: alerts.length,
          untriagedCriticalAlerts: untriagedCritical,
          deployedRules: rules.filter((r) => r.status === 'DEPLOYED').length,
          totalRules: rules.length,
          reviewedAiCount: aiList.filter((i) => i.reviewStatus !== 'PENDING_REVIEW').length,
          totalAiCount: aiList.length,
          wormChainValid: auditVerify.status === 'VERIFIED',
          wormEventCount: auditList.length,
          verifiedComplianceProfiles: secProfiles.filter((p) => p.status === 'VERIFIED').length,
          pqcReadyAssets: pqcReady,
          otPassiveObservations: otList.length,
          executedPlaybooks: execs.filter((e) => e.status === 'EXECUTED').length,
        },
      });
      setAttestation(att);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load executive metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadExecutiveMetrics(tenantId);
  }, [tenantId]);

  const handleVerifyAttestation = async (attId: string) => {
    if (!tenantId) return;
    setVerifyingId(attId);
    try {
      const res = await verifyGovernanceAttestation(attId, tenantId);
      setVerificationMap((prev) => ({ ...prev, [attId]: res }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleSignAttestation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || !signTitle.trim()) return;
    setSigningLoading(true);
    setErrorMsg(null);
    try {
      const created = await createGovernanceAttestation({
        tenantId,
        framework: signFramework,
        title: signTitle.trim(),
        notes: signNotes.trim(),
      });
      setGovernanceAttestations((prev) => [created, ...prev]);
      setSigningModalOpen(false);
      setSignTitle('');
      setSignNotes('');
      void handleVerifyAttestation(created.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create signed attestation.');
    } finally {
      setSigningLoading(false);
    }
  };

  const handleDownloadBoardDossier = () => {
    if (!attestation) return;
    const dossier = {
      reportType: 'GovShield AI Executive CISO Briefing',
      tenantId,
      tenantName,
      generatedAt: new Date().toISOString(),
      sovereignReadinessPct: attestation.overallReadinessPct,
      counts,
      serverSummary,
      governanceAttestations,
      sectorComplianceProfiles: profiles,
      serverAttestation: attestation,
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ciso-executive-briefing-${tenantId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for CISO Executive Hub"
        titleBn="CISO এক্সিকিউটিভ হাবের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'সিআইএসও এক্সিকিউটিভ হাব (লাইভ)' : 'CISO Executive Hub & Sovereign Cyber Health Index (Live)'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'সকল মডিউলের সার্বভৌম ব্যাকএন্ড কন্ট্রোল-প্লেন স্টোর থেকে গণনাকৃত লাইভ মেট্রিক্স ও HMAC-SHA256 স্বাক্ষরিত বোর্ড ব্রিফিং।'
              : 'Live cross-platform readiness index computed from sovereign backend Control Plane stores with signed HMAC-SHA256 attestation.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label={bn ? 'CISO হাব ভিউ' : 'CISO Hub Views'}
            className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-0.5"
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                setHubTab((prev) => (prev === 'health' ? 'benchmark' : 'health'));
              }
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={hubTab === 'health'}
              onClick={() => setHubTab('health')}
              className={`min-h-[44px] sm:min-h-[32px] px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                hubTab === 'health'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? 'স্বাস্থ্য সূচক' : 'Sovereign Health Index'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={hubTab === 'benchmark'}
              onClick={() => setHubTab('benchmark')}
              className={`min-h-[44px] sm:min-h-[32px] px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                hubTab === 'benchmark'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? 'ফেডারেটেড বেঞ্চমার্কিং' : 'Federated Benchmarking'}
            </button>
          </div>
          {hubTab === 'health' && (
            <>
              <button
                type="button"
                onClick={() => void loadExecutiveMetrics(tenantId)}
                disabled={loading}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                disabled={!attestation}
                onClick={handleDownloadBoardDossier}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer transition-colors"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'বোর্ড ব্রিফ ডাউনলোড' : 'Export Board Dossier'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {hubTab === 'benchmark' ? (
        <FederatedBenchmarkTenantPanel
          tenantId={tenantId}
          tenantName={tenantName}
          bn={bn}
          operatorEmail={verifiedSession?.identity.email || ''}
        />
      ) : (
        <>
          <WorkflowGuidanceBanner
        title={bn ? 'বোর্ড-স্তরের সার্বভৌম সাইবার গভর্ন্যান্স' : 'Executive Sovereign Assurance & WORM Attestation'}
        description={
          bn
            ? 'সকল জোন (Z1–Z4) থেকে সরাসরি সার্বভৌম ব্যাকএন্ড মেট্রিক্স একত্রিত করে HMAC-SHA256 স্বাক্ষরিত বোর্ড এটেস্টেশন তৈরি এবং WORM ভল্টে যাচাই করুন।'
            : 'Consolidates verified metrics across zones Z1–Z4 from sovereign backend stores and enables cryptographic HMAC-SHA256 board attestations backed by WORM integrity checks.'
        }
        steps={
          bn
            ? ['লাইভ মেট্রিক্স পর্যালোচনা', 'সেক্টর প্রোফাইল যাচাই', 'HMAC এটেস্টেশন স্বাক্ষর', 'WORM যাচাই']
            : ['Review Live Health Index', 'Audit Sector Profiles', 'Sign HMAC Attestation', 'Verify WORM Proof']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'এক্সিকিউটিভ হাব ত্রুটি' : 'Executive Metrics Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void loadExecutiveMetrics(tenantId)}
        />
      )}

      {/* Executive Metrics Grid */}
      {loading && !attestation ? (
        <LoadingSkeleton rows={2} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile
              label={bn ? 'সার্বভৌম স্বাস্থ্য সূচক' : 'Sovereign Health Index'}
              value={attestation ? `${attestation.overallReadinessPct}%` : null}
              sourceLabel={
                attestation
                  ? `${attestation.passedGates}/${attestation.totalGates} Gate G6 Passed`
                  : 'Control Plane Attestation'
              }
              helper={
                attestation && !attestation.g6Ready
                  ? [
                      (attestation.notConfiguredGates ?? 0) > 0
                        ? `${attestation.notConfiguredGates} not configured`
                        : null,
                      (attestation.unverifiedGates ?? 0) > 0
                        ? `${attestation.unverifiedGates} unverified`
                        : null,
                      (attestation.failedGates ?? 0) > 0
                        ? `${attestation.failedGates} failed`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : undefined
              }
              tone={
                attestation?.g6Ready
                  ? 'nominal'
                  : (attestation?.failedGates ?? 0) > 0
                    ? 'critical'
                    : attestation
                      ? 'warning'
                      : 'neutral'
              }
            />
            <MetricTile
              label={bn ? 'যাচাইকৃত জাতীয় অ্যাসেট' : 'Verified National Assets'}
              value={`${counts.verifiedAssets}/${counts.totalAssets}`}
              sourceLabel="Phase 2 Registry Inventory"
              helper={counts.totalAssets === 0 ? 'Not configured (0/0)' : undefined}
              tone={counts.verifiedAssets >= 1 ? 'info' : 'neutral'}
            />
            <MetricTile
              label={bn ? 'খোলা CVE ও ক্রিটিক্যাল অ্যালার্ট' : 'Open CVEs & Untriaged Crit'}
              value={`${counts.openVulns} CVEs · ${counts.criticalAlerts} Crit`}
              sourceLabel="Control Plane SIEM & Vuln SLA"
              tone={counts.criticalAlerts > 0 ? 'critical' : counts.openVulns > 0 ? 'warning' : 'nominal'}
            />
            <MetricTile
              label={bn ? 'PQC ও প্যাসিভ OT কভারেজ' : 'PQC & Passive OT Coverage'}
              value={`${counts.pqcReady}/${counts.pqcTotal} PQC · ${counts.otCount} OT`}
              sourceLabel="FIPS 203/204/205 & Passive SPAN"
              helper={
                counts.pqcTotal === 0 && counts.otCount === 0
                  ? 'Not configured (0/0)'
                  : undefined
              }
              tone="neutral"
            />
          </div>

          {/* Explicit Sub-Check Diagnostics for Sovereign Health Index (Gate G6) & Platform Health Score */}
          {(attestation || serverSummary?.healthPillars?.length) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {attestation && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {bn
                          ? `Gate G6 সাব-চেক (${attestation.overallReadinessPct}%)`
                          : `Sovereign Health Index Sub-Checks (${attestation.overallReadinessPct}%)`}
                      </h3>
                    </div>
                    <StatusBadge
                      label={`${attestation.passedGates}/${attestation.totalGates} PASSED`}
                      tone={
                        attestation.g6Ready
                          ? 'nominal'
                          : (attestation.failedGates ?? 0) > 0
                            ? 'critical'
                            : 'warning'
                      }
                    />
                  </div>
                  <div className="space-y-2 text-xs">
                    {attestation.gates.map((gate) => {
                      const status = gate.status ?? (gate.passed ? 'PASSED' : 'UNVERIFIED');
                      return (
                        <div
                          key={gate.id}
                          className="flex items-start justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--text-primary)]">{gate.title}</div>
                            <div className="font-mono text-[11px] text-[var(--text-muted)] mt-0.5">
                              {gate.actual}
                            </div>
                          </div>
                          <StatusBadge
                            label={status.replace('_', ' ')}
                            tone={
                              status === 'PASSED'
                                ? 'nominal'
                                : status === 'FAILED'
                                  ? 'critical'
                                  : status === 'UNVERIFIED'
                                    ? 'warning'
                                    : 'neutral'
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {serverSummary?.healthPillars && serverSummary.healthPillars.length > 0 && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-[var(--status-warning)]" aria-hidden="true" />
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {bn
                          ? `প্ল্যাটফর্ম হেলথ সাব-চেক (${serverSummary.overallHealthScore}%)`
                          : `Platform Health Score Sub-Checks (${serverSummary.overallHealthScore}%)`}
                      </h3>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      /api/v1/governance/executive-summary
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {serverSummary.healthPillars.map((pillar) => (
                      <div
                        key={pillar.id}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--text-primary)]">
                            {pillar.label}{' '}
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">
                              ({pillar.score}%)
                            </span>
                          </span>
                          <StatusBadge
                            label={pillar.status.replace('_', ' ')}
                            tone={
                              pillar.status === 'HEALTHY'
                                ? 'nominal'
                                : pillar.status === 'NOT_CONFIGURED'
                                  ? 'neutral'
                                  : pillar.status === 'DEGRADED'
                                    ? 'warning'
                                    : 'critical'
                            }
                          />
                        </div>
                        {pillar.failingSubChecks.length > 0 && (
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {pillar.failingSubChecks.join(' · ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Sector Compliance Profiles */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {bn ? 'সেক্টরভিত্তিক লাইভ কমপ্লায়েন্স প্রোফাইল' : 'Live Sector Compliance Profiles (CII & Banking)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('sector_modules')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            {bn ? 'সেক্টর মডিউল খুলুন →' : 'Manage in Sector Modules →'}
          </button>
        </div>

        {profiles.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো সেক্টর কমপ্লায়েন্স প্রোফাইল নেই' : 'No Sector Compliance Profiles Recorded'}
            description={
              bn
                ? 'এখনো কোনো সেক্টর কমপ্লায়েন্স প্রোফাইল মূল্যায়ন করা হয়নি। Phase 8 Sector Modules থেকে মূল্যায়ন করুন।'
                : 'No sector compliance profiles recorded yet. Run an evaluation in Phase 8 Sector Modules to populate executive sector scores.'
            }
            actionLabel={bn ? 'সেক্টর মডিউল খুলুন' : 'Open Sector Modules'}
            onAction={() => onNavigateTab('sector_modules')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profiles.map((prof) => (
              <div
                key={prof.id}
                className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{prof.organizationName}</span>
                  <span className="font-mono text-[var(--status-success)] font-bold">
                    {prof.readinessScore}/100 ({prof.complianceGrade})
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] flex items-center justify-between gap-2">
                  <span>
                    {prof.framework} · {prof.targetAssetIdentifier}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--accent-primary)] font-mono font-semibold">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    {prof.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Server-Aggregated Cross-Portal Platform Summary */}
      {serverSummary && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {bn ? 'সার্ভার-যাচাইকৃত জাতীয় সাইবার স্বাস্থ্য মেট্রিক্স (Cross-Portal)' : 'Authoritative Cross-Portal Operations Summary (Z1–Z4)'}
              </h3>
            </div>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              Computed:{' '}
              {serverSummary.generatedAt
                ? new Date(serverSummary.generatedAt).toLocaleTimeString()
                : '—'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-secondary)]">SOC Telemetry</div>
              <div className="text-sm font-bold text-[var(--text-primary)] mt-1 font-mono">
                {serverSummary.soc?.activeConnectors ?? 0} Taps · {serverSummary.soc?.openAlerts ?? 0} Open Alerts
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                {serverSummary.soc?.openIncidents ?? 0} Active Incidents · {serverSummary.soc?.ingestedEvents ?? 0} Events
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Digital Forensics</div>
              <div className="text-sm font-bold text-[var(--text-primary)] mt-1 font-mono">
                {serverSummary.forensics?.sealedCases ?? 0} Sealed · {serverSummary.forensics?.totalCases ?? 0} Cases
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                {serverSummary.forensics?.totalEvidenceArtifacts ?? 0} WORM Custody Artifacts
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Detection Engineering</div>
              <div className="text-sm font-bold text-[var(--text-primary)] mt-1 font-mono">
                {serverSummary.detections?.deployedSignedRules ?? 0} Deployed · {serverSummary.detections?.totalRules ?? 0} Rules
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                {serverSummary.detections?.passingTestRuns ?? 0} Passing Test Runs
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Sovereign Resilience</div>
              <div
                className={`text-sm font-bold mt-1 font-mono ${
                  (serverSummary.resilience?.verifiedBackups ?? 0) > 0
                    ? 'text-[var(--status-success)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {(serverSummary.resilience?.totalBackups ?? 0) === 0
                  ? 'Not Configured (0/0 Backups)'
                  : `${serverSummary.resilience?.verifiedBackups ?? 0}/${serverSummary.resilience?.totalBackups ?? 0} Backups Verified`}
              </div>
              <div
                className={`text-[10px] mt-0.5 ${
                  serverSummary.soc?.auditChainStatus === 'TAMPER_DETECTED'
                    ? 'text-[var(--status-danger)]'
                    : (serverSummary.soc?.auditEventsCount ?? 0) === 0
                      ? 'text-[var(--text-muted)]'
                      : 'text-[var(--status-success)]'
                }`}
              >
                {serverSummary.soc?.auditChainStatus === 'TAMPER_DETECTED'
                  ? 'WORM Audit Tamper Detected'
                  : (serverSummary.soc?.auditEventsCount ?? 0) === 0
                    ? 'WORM Audit Unverified (0 entries)'
                    : 'WORM Audit Intact'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Signed WORM Attestation Ledger */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCheck className="h-4 w-4 text-[var(--status-success)] shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {bn ? 'HMAC-SHA256 WORM স্বাক্ষরিত গভর্ন্যান্স এটেস্টেশন লেজার' : 'HMAC-SHA256 WORM Sovereign Attestation Ledger'}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {bn
                  ? 'সার্বভৌম আইনি ও বোর্ড পর্যালোচনার জন্য WORM অবজেক্ট স্টোরেজে সংরক্ষিত এটেস্টেশন।'
                  : 'Immutable cryptographic attestations signed with SHA-256 HMAC and stored under sovereign WORM lock.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSigningModalOpen(true)}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer self-start sm:self-auto shrink-0 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'নতুন এটেস্টেশন স্বাক্ষর করুন' : 'Sign New Attestation'}</span>
          </button>
        </div>

        <ModalDialog
          open={signingModalOpen}
          title={bn ? 'নতুন সার্বভৌম বোর্ড এটেস্টেশন তৈরি ও স্বাক্ষর করুন' : 'Issue & Cryptographically Sign Sovereign Attestation'}
          subtitle={
            bn
              ? 'স্বাক্ষরিত এটেস্টেশন অপরিবর্তনীয় WORM ভল্টে সংরক্ষিত হবে।'
              : 'Generates an HMAC-SHA256 signed governance record archived in sovereign WORM storage.'
          }
          onClose={() => setSigningModalOpen(false)}
          closeLabel={bn ? 'বন্ধ' : 'Close'}
        >
          <form onSubmit={handleSignAttestation} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label htmlFor="ciso-sign-framework" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {bn ? 'ফ্রেমওয়ার্ক' : 'Compliance Framework'}
                </label>
                <select
                  id="ciso-sign-framework"
                  value={signFramework}
                  onChange={(e) => setSignFramework(e.target.value as ComplianceFramework)}
                  className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="ISO_27001_2022">ISO 27001:2022</option>
                  <option value="BB_ICT_GUIDELINE_2023">Bangladesh Bank ICT Guideline (2023)</option>
                  <option value="DSA_CII_DIRECTIVE">National DSA Critical Info Infrastructure (CII)</option>
                  <option value="SWIFT_CSP_2025">SWIFT Customer Security Programme (CSP 2025)</option>
                  <option value="PCI_DSS_V4">PCI DSS v4.0</option>
                  <option value="NIST_SP800_82">NIST SP 800-82 (OT/ICS Security)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ciso-sign-title" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {bn ? 'শিরোনাম' : 'Attestation Title'}
                </label>
                <input
                  id="ciso-sign-title"
                  type="text"
                  required
                  placeholder="e.g. Q4 2026 National Banking & CII Readiness Attestation"
                  value={signTitle}
                  onChange={(e) => setSignTitle(e.target.value)}
                  className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="ciso-sign-notes" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {bn ? 'বিবরণ ও নোট' : 'Attestation Scope & Executive Notes'}
              </label>
              <textarea
                id="ciso-sign-notes"
                rows={3}
                placeholder="Document all verified controls, OT passive monitoring coverage, and PQC migration progress..."
                value={signNotes}
                onChange={(e) => setSignNotes(e.target.value)}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSigningModalOpen(false)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={signingLoading || !signTitle.trim()}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
              >
                {signingLoading && <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />}
                <span>{bn ? 'HMAC-SHA256 দিয়ে স্বাক্ষর ও লক করুন' : 'Sign & Archive to WORM Vault'}</span>
              </button>
            </div>
          </form>
        </ModalDialog>

        {governanceAttestations.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো WORM এটেস্টেশন স্বাক্ষরিত হয়নি' : 'No Signed Attestations Yet'}
            description={
              bn
                ? 'এই টেন্যান্টের জন্য এখনো কোনো WORM গভর্ন্যান্স এটেস্টেশন স্বাক্ষরিত হয়নি।'
                : 'No signed executive attestations on record yet. Click "Sign New Attestation" to generate an HMAC-SHA256 signed board record in WORM storage.'
            }
            actionLabel={bn ? 'নতুন এটেস্টেশন স্বাক্ষর করুন' : 'Sign New Attestation'}
            onAction={() => setSigningModalOpen(true)}
          />
        ) : (
          <div className="space-y-3">
            {governanceAttestations.map((att) => {
              const verifyRes = verificationMap[att.id];
              const isVerifying = verifyingId === att.id;

              return (
                <div
                  key={att.id}
                  className="p-4 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] space-y-2.5 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-[var(--text-primary)] text-sm">{att.title}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        <span className="font-mono text-[var(--accent-primary)] font-semibold">{att.framework}</span> · Score:{' '}
                        <span className="font-mono text-[var(--status-success)] font-bold">{att.readinessScore}/100</span> · Issued:{' '}
                        <span className="text-[var(--text-primary)]">{new Date(att.createdAtIso).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleVerifyAttestation(att.id)}
                        disabled={isVerifying}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3 w-3 ${isVerifying ? 'animate-spin' : ''}`} aria-hidden="true" />
                        <span>{bn ? 'WORM যাচাই' : 'Verify WORM'}</span>
                      </button>
                    </div>
                  </div>

                  {att.notes && <p className="text-[11px] text-[var(--text-secondary)] italic">{att.notes}</p>}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] font-mono text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                    <div>
                      <span className="text-[var(--text-muted)]">HMAC-SHA256: </span>
                      <span className="text-[var(--status-success)]">{att.hmacSha256Signature.slice(0, 36)}...</span>
                    </div>
                    <div className="truncate">
                      <span className="text-[var(--text-muted)]">Vault: </span>
                      <span className="text-[var(--accent-primary)]">{att.wormObjectUri}</span>
                    </div>
                  </div>

                  {verifyRes && (
                    <div
                      role="status"
                      className={`p-2.5 rounded-md text-[11px] flex flex-wrap items-center justify-between gap-2 border ${
                        verifyRes.verified
                          ? 'bg-[var(--status-success-bg)] border-[var(--status-success-border)] text-[var(--status-success)]'
                          : 'bg-[var(--status-danger-bg)] border-[var(--status-danger-border)] text-[var(--status-danger)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-medium">
                        {verifyRes.verified ? (
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{verifyRes.message}</span>
                      </div>
                      <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                        SHA256 Match: {String(verifyRes.payloadSha256Match)} · HMAC: {String(verifyRes.hmacValid)} · WORM:{' '}
                        {String(verifyRes.wormIntegrityValid)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {attestation && (
        <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[var(--status-success)] font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Signed Server Attestation Digest:{' '}
              <code className="font-mono">{attestation.hmacSha256Signature.slice(0, 32)}...</code>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge label="HMAC-SHA256" tone="nominal" />
            <span className="font-mono text-[11px] text-[var(--text-secondary)]">{attestation.issuedAt}</span>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
