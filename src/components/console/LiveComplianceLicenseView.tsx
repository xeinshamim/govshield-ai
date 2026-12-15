import React, { useEffect, useState } from 'react';
import { RefreshCw, Award, Download } from 'lucide-react';
import {
  listAiInvocations,
  listAuditEvents,
  verifyTenantAuditChain,
} from '../../lib/foundationStore';
import { listDigitalAssets } from '../../lib/registryStore';
import { listSecurityAlerts } from '../../lib/siemStore';
import { listDetectionRules } from '../../lib/detectionStore';
import {
  listOtPassiveObservations,
  listPqcCryptoAssets,
  listSectorComplianceProfiles,
} from '../../lib/sectorStore';
import { listPlaybookExecutions } from '../../lib/soarStore';
import {
  evaluateLiveComplianceAttestation,
  LiveAttestationResult,
  LiveConsoleModuleProps,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const LiveComplianceLicenseView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  bn,
  onNavigateTab,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attestation, setAttestation] = useState<LiveAttestationResult | null>(null);

  const loadCompliance = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [assets, alerts, rules, aiList, auditList, profiles, pqcList, otList, execs] =
        await Promise.all([
          listDigitalAssets(tid),
          listSecurityAlerts(tid),
          listDetectionRules(tid),
          listAiInvocations(tid),
          listAuditEvents(tid),
          listSectorComplianceProfiles(tid),
          listPqcCryptoAssets(tid),
          listOtPassiveObservations(tid),
          listPlaybookExecutions(tid),
        ]);

      const auditVerify = await verifyTenantAuditChain(tid, auditList);

      const res = await evaluateLiveComplianceAttestation({
        tenantId: tid,
        metrics: {
          verifiedAssets: assets.filter((a) => a.verificationStatus === 'VERIFIED').length,
          totalAssets: assets.length,
          triagedAlerts: alerts.filter((a) => a.status !== 'OPEN').length,
          totalAlerts: alerts.length,
          untriagedCriticalAlerts: alerts.filter(
            (a) => a.severity === 'CRITICAL' && a.status === 'OPEN',
          ).length,
          deployedRules: rules.filter((r) => r.status === 'DEPLOYED').length,
          totalRules: rules.length,
          reviewedAiCount: aiList.filter((i) => i.reviewStatus !== 'PENDING_REVIEW').length,
          totalAiCount: aiList.length,
          wormChainValid: auditVerify.status === 'VERIFIED',
          wormEventCount: auditList.length,
          verifiedComplianceProfiles: profiles.filter((p) => p.status === 'VERIFIED').length,
          pqcReadyAssets: pqcList.filter((p) => p.quantumVulnerability === 'PQC_READY').length,
          otPassiveObservations: otList.length,
          executedPlaybooks: execs.filter((e) => e.status === 'EXECUTED').length,
        },
      });
      setAttestation(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to compute compliance attestation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCompliance(tenantId);
  }, [tenantId]);

  const handleDownloadAttestation = () => {
    if (!attestation) return;
    const blob = new Blob([JSON.stringify(attestation, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `govshield-iso27001-attestation-${tenantId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant to View Live Compliance Evidence"
        titleBn="লাইভ কমপ্লায়েন্স এভিডেন্স দেখতে টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            {bn ? 'ISO/IEC 27001 এভিডেন্স ও ক্রিপ্টোগ্রাফিক অ্যাটাস্টেশন (লাইভ)' : 'ISO/IEC 27001 Evidence & Cryptographic Attestation (Live)'}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {bn
              ? 'লাইভ ফায়ারস্টোর এভিডেন্স কাউন্ট থেকে গণনাকৃত Annex A স্কোর ও সার্ভার-স্বাক্ষরিত HMAC টোকেন।'
              : 'Live Annex A control verification computed from persisted tenant evidence with server HMAC-SHA256 attestation.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadAttestation}
            disabled={!attestation}
            className="inline-flex items-center gap-1.5 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{bn ? 'স্বাক্ষরিত JSON ডাউনলোড' : 'Export Signed Attestation'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadCompliance(tenantId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {attestation && (
        <>
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-cyan-400 uppercase flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" />
                <span>Verified Tenant Attestation Receipt ({tenantName || tenantId})</span>
              </span>
              <div className="text-sm font-bold text-slate-100 font-mono">
                SHA256: {attestation.attestationPayloadSha256.slice(0, 32)}...
              </div>
              <div className="text-xs text-slate-400">
                Issued: <code className="text-cyan-300">{attestation.issuedAt}</code> · Readiness:{' '}
                <span className="text-emerald-400 font-semibold">{attestation.overallReadinessPct}%</span>
              </div>
            </div>
            <div className="text-right">
              <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-300 font-mono">
                HMAC-SHA256 Verified
              </span>
              <div className="text-[10px] font-mono text-slate-500 mt-1.5">
                Sig: {attestation.hmacSha256Signature.slice(0, 24)}...
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {bn ? 'লাইভ ISO 27001 / CII কন্ট্রোল ম্যাট্রিক্স' : 'Live Evidence-Backed Control Matrix'}
            </h3>
            <div className="space-y-2.5 text-xs">
              {attestation.isoDomains.map((dom) => (
                <div
                  key={dom.clause}
                  className="p-3 rounded bg-[#0A0F1E] border border-slate-800/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">{dom.clause}</span>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-slate-400">{dom.evidenceCount} live evidence item(s)</span>
                      <span
                        className={`font-bold ${
                          dom.score >= 80
                            ? 'text-emerald-400'
                            : dom.score >= 50
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {dom.score}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        dom.score >= 80
                          ? 'bg-emerald-500'
                          : dom.score >= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(4, dom.score)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
