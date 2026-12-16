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

export const CisoExecutiveView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  bn,
  onNavigateTab,
}) => {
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
      // Automatically verify newly created attestation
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'সিআইএসও এক্সিকিউটিভ হাব (লাইভ)' : 'CISO Executive Hub & Sovereign Cyber Health Index (Live)'}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'সকল মডিউলের রিয়েল ফায়ারস্টোর মেট্রিক্স ও HMAC-SHA256 স্বাক্ষরিত বোর্ড ব্রিফিং।'
              : 'Live cross-platform readiness index computed from Firestore records with signed HMAC-SHA256 attestation.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadExecutiveMetrics(tenantId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            disabled={!attestation}
            onClick={handleDownloadBoardDossier}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{bn ? 'বোর্ড ব্রিফ ডাউনলোড' : 'Export Board Dossier'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}

      {/* Executive Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
          <div className="text-[11px] text-slate-400 uppercase font-mono">Sovereign Health Index</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono mt-1">
            {attestation ? `${attestation.overallReadinessPct}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {attestation ? `${attestation.passedGates}/${attestation.totalGates} Gate G6 Criteria Passed` : ''}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
          <div className="text-[11px] text-slate-400 uppercase font-mono">Verified National Assets</div>
          <div className="text-2xl font-bold text-cyan-400 font-mono mt-1">
            {counts.verifiedAssets}/{counts.totalAssets}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Phase 2 Registry Inventory</div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
          <div className="text-[11px] text-slate-400 uppercase font-mono">Open CVEs & Untriaged Crit</div>
          <div className="text-2xl font-bold text-amber-300 font-mono mt-1">
            {counts.openVulns} CVEs · {counts.criticalAlerts} Crit
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Live SIEM & Vulnerability SLA</div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-4">
          <div className="text-[11px] text-slate-400 uppercase font-mono">PQC & Passive OT Coverage</div>
          <div className="text-2xl font-bold text-indigo-300 font-mono mt-1">
            {counts.pqcReady}/{counts.pqcTotal} PQC · {counts.otCount} OT
          </div>
          <div className="text-[11px] text-slate-400 mt-1">FIPS 203/204/205 & Passive SPAN</div>
        </div>
      </div>

      {/* Live Sector Compliance Profiles */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-cyan-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              {bn ? 'সেক্টরভিত্তিক লাইভ কমপ্লায়েন্স প্রোফাইল' : 'Live Sector Compliance Profiles (CII & Banking)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('sector_modules')}
            className="text-xs text-cyan-400 hover:underline cursor-pointer"
          >
            {bn ? 'সেক্টর মডিউল খুলুন →' : 'Manage in Sector Modules →'}
          </button>
        </div>

        {profiles.length === 0 ? (
          <div className="p-4 rounded border border-dashed border-slate-800 text-xs text-slate-400">
            {bn
              ? 'এখনো কোনো সেক্টর কমপ্লায়েন্স প্রোফাইল মূল্যায়ন করা হয়নি। Phase 8 Sector Modules থেকে মূল্যায়ন করুন।'
              : 'No sector compliance profiles recorded yet. Run an evaluation in Phase 8 Sector Modules to populate executive sector scores.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profiles.map((prof) => (
              <div key={prof.id} className="p-3.5 rounded bg-[#0A0F1E] border border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">{prof.organizationName}</span>
                  <span className="font-mono text-emerald-400 font-bold">{prof.readinessScore}/100 ({prof.complianceGrade})</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>{prof.framework} · {prof.targetAssetIdentifier}</span>
                  <span className="inline-flex items-center gap-1 text-cyan-300">
                    <CheckCircle2 className="w-3 h-3" />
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
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                {bn ? 'সার্ভার-যাচাইকৃত জাতীয় সাইবার স্বাস্থ্য মেট্রিক্স (Cross-Portal)' : 'Authoritative Cross-Portal Operations Summary (Z1–Z4)'}
              </h3>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Computed:{' '}
              {serverSummary.generatedAt
                ? new Date(serverSummary.generatedAt).toLocaleTimeString()
                : '—'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded bg-[#0A0F1E] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">SOC Telemetry</div>
              <div className="text-base font-bold text-slate-200 mt-1 font-mono">
                {serverSummary.soc?.activeConnectors ?? 0} Taps · {serverSummary.soc?.openAlerts ?? 0} Open Alerts
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {serverSummary.soc?.openIncidents ?? 0} Active Incidents · {serverSummary.soc?.ingestedEvents ?? 0} Events
              </div>
            </div>

            <div className="p-3 rounded bg-[#0A0F1E] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">Digital Forensics</div>
              <div className="text-base font-bold text-slate-200 mt-1 font-mono">
                {serverSummary.forensics?.sealedCases ?? 0} Sealed · {serverSummary.forensics?.totalCases ?? 0} Cases
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {serverSummary.forensics?.totalEvidenceArtifacts ?? 0} WORM Custody Artifacts
              </div>
            </div>

            <div className="p-3 rounded bg-[#0A0F1E] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">Detection Engineering</div>
              <div className="text-base font-bold text-slate-200 mt-1 font-mono">
                {serverSummary.detections?.deployedSignedRules ?? 0} Deployed · {serverSummary.detections?.totalRules ?? 0} Rules
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {serverSummary.detections?.passingTestRuns ?? 0} Passing Test Runs
              </div>
            </div>

            <div className="p-3 rounded bg-[#0A0F1E] border border-slate-800/80">
              <div className="text-[11px] text-slate-400">Sovereign Resilience</div>
              <div className="text-base font-bold text-emerald-400 mt-1 font-mono">
                {serverSummary.resilience?.verifiedBackups ?? 0} Backups Verified
              </div>
              <div className="text-[10px] text-emerald-500 mt-0.5">
                {serverSummary.soc?.auditChainStatus === 'VERIFIED' ? 'WORM Audit Intact' : 'Audit Check Pending'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Signed WORM Attestation Ledger */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCheck className="h-4 w-4 text-emerald-400" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                {bn ? 'HMAC-SHA256 WORM স্বাক্ষরিত গভর্ন্যান্স এটেস্টেশন লেজার' : 'HMAC-SHA256 WORM Sovereign Attestation Ledger'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {bn
                  ? 'সার্বভৌম আইনি ও বোর্ড পর্যালোচনার জন্য WORM অবজেক্ট স্টোরেজে সংরক্ষিত এটেস্টেশন।'
                  : 'Immutable cryptographic attestations signed with SHA-256 HMAC and stored under sovereign WORM lock.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSigningModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{bn ? 'নতুন এটেস্টেশন স্বাক্ষর করুন' : 'Sign New Attestation'}</span>
          </button>
        </div>

        {signingModalOpen && (
          <form onSubmit={handleSignAttestation} className="rounded-lg border border-slate-700 bg-[#0A0F1E] p-4 space-y-3">
            <div className="text-xs font-bold text-slate-200">
              {bn ? 'নতুন সার্বভৌম বোর্ড এটেস্টেশন তৈরি ও স্বাক্ষর করুন' : 'Issue & Cryptographically Sign Sovereign Attestation'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{bn ? 'ফ্রেমওয়ার্ক' : 'Compliance Framework'}</label>
                <select
                  value={signFramework}
                  onChange={(e) => setSignFramework(e.target.value as ComplianceFramework)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200"
                >
                  <option value="ISO_27001_2022">ISO 27001:2022</option>
                  <option value="BB_ICT_GUIDELINE_2023">Bangladesh Bank ICT Guideline (2023)</option>
                  <option value="DSA_CII_DIRECTIVE">National DSA Critical Info Infrastructure (CII)</option>
                  <option value="SWIFT_CSP_2025">SWIFT Customer Security Programme (CSP 2025)</option>
                  <option value="PCI_DSS_V4">PCI DSS v4.0</option>
                  <option value="NIST_SP800_82">NIST SP 800-82 (OT/ICS Security)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{bn ? 'শিরোনাম' : 'Attestation Title'}</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q4 2026 National Banking & CII Readiness Attestation"
                  value={signTitle}
                  onChange={(e) => setSignTitle(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 placeholder-slate-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{bn ? 'বিবরণ ও নোট' : 'Attestation Scope & Executive Notes'}</label>
              <textarea
                rows={2}
                placeholder="Document all verified controls, OT passive monitoring coverage, and PQC migration progress..."
                value={signNotes}
                onChange={(e) => setSignNotes(e.target.value)}
                className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 placeholder-slate-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSigningModalOpen(false)}
                className="px-3 py-1.5 rounded border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={signingLoading || !signTitle.trim()}
                className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
              >
                {signingLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
                <span>{bn ? 'HMAC-SHA256 দিয়ে স্বাক্ষর ও লক করুন' : 'Sign & Archive to WORM Vault'}</span>
              </button>
            </div>
          </form>
        )}

        {governanceAttestations.length === 0 ? (
          <div className="p-4 rounded border border-dashed border-slate-800 text-xs text-slate-400">
            {bn
              ? 'এই টেন্যান্টের জন্য এখনো কোনো WORM গভর্ন্যান্স এটেস্টেশন স্বাক্ষরিত হয়নি।'
              : 'No signed executive attestations on record yet. Click "Sign New Attestation" to generate an HMAC-SHA256 signed board record in WORM storage.'}
          </div>
        ) : (
          <div className="space-y-3">
            {governanceAttestations.map((att) => {
              const verifyRes = verificationMap[att.id];
              const isVerifying = verifyingId === att.id;

              return (
                <div key={att.id} className="p-4 rounded bg-[#0A0F1E] border border-slate-800 space-y-2 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-100 text-sm">{att.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        <span className="font-mono text-cyan-400">{att.framework}</span> · Score:{' '}
                        <span className="font-mono text-emerald-400 font-bold">{att.readinessScore}/100</span> · Issued:{' '}
                        <span className="text-slate-300">{new Date(att.createdAtIso).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleVerifyAttestation(att.id)}
                        disabled={isVerifying}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        <RefreshCw className={`h-3 w-3 ${isVerifying ? 'animate-spin' : ''}`} />
                        <span>{bn ? 'WORM যাচাই' : 'Verify WORM'}</span>
                      </button>
                    </div>
                  </div>

                  {att.notes && <p className="text-[11px] text-slate-300 italic">{att.notes}</p>}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/60">
                    <div>
                      <span className="text-slate-500">HMAC-SHA256: </span>
                      <span className="text-emerald-300">{att.hmacSha256Signature.slice(0, 36)}...</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Vault: </span>
                      <span className="text-cyan-300">{att.wormObjectUri}</span>
                    </div>
                  </div>

                  {verifyRes && (
                    <div
                      className={`p-2 rounded text-[11px] flex items-center justify-between ${
                        verifyRes.verified
                          ? 'bg-emerald-950/30 border border-emerald-500/40 text-emerald-300'
                          : 'bg-rose-950/30 border border-rose-500/40 text-rose-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {verifyRes.verified ? (
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        )}
                        <span>{verifyRes.message}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        SHA256 Match: {String(verifyRes.payloadSha256Match)} · HMAC: {String(verifyRes.hmacValid)} · WORM: {String(verifyRes.wormIntegrityValid)}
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
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-4 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Signed Server Attestation Digest: <code className="font-mono">{attestation.hmacSha256Signature.slice(0, 32)}...</code>
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">{attestation.issuedAt}</span>
        </div>
      )}
    </div>
  );
};
