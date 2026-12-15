import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { DigitalAssetRecord, ensureCandidateAsset, listDigitalAssets } from '../../lib/registryStore';
import {
  assessAndSavePqcCryptoAsset,
  listPqcCryptoAssets,
  PqcCryptoAssetRecord,
} from '../../lib/sectorStore';
import {
  inspectTargetSurfaceLive,
  LiveConsoleModuleProps,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const PqcInventoryView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [pqcAssets, setPqcAssets] = useState<PqcCryptoAssetRecord[]>([]);
  const [probeDomain, setProbeDomain] = useState('google.com');
  const [retentionYears, setRetentionYears] = useState(15);
  const [hsmBacked, setHsmBacked] = useState(true);
  const [loading, setLoading] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadPqc = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    try {
      const [assetList, list] = await Promise.all([
        listDigitalAssets(tid),
        listPqcCryptoAssets(tid),
      ]);
      setAssets(assetList);
      setPqcAssets(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load PQC inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPqc(tenantId);
  }, [tenantId]);

  const handleProbeAndAssessPqc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setAssessing(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const surface = await inspectTargetSurfaceLive({
        target: probeDomain,
        checkType: 'TLS_CERT',
      });
      const resolvedAsset = await ensureCandidateAsset({
        tenantId,
        organizationName: surface.hostname,
        categoryCode: 'other_verified_bd',
        assetType: 'root_domain',
        identifier: surface.hostname,
        criticality: 'HIGH',
        otPassiveOnly: false,
        sourceName: 'GovShield Live TLS Inspector',
        actorRole,
        existingAssets: assets,
      });
      const existing = pqcAssets.find(
        (p) =>
          p.targetAssetId === resolvedAsset.id ||
          p.targetAssetIdentifier.toLowerCase() === surface.hostname.toLowerCase(),
      );
      const assessed = await assessAndSavePqcCryptoAsset({
        tenantId,
        targetAssetId: existing?.targetAssetId && assets.some((a) => a.id === existing.targetAssetId)
          ? existing.targetAssetId
          : resolvedAsset.id,
        targetAssetIdentifier: surface.hostname,
        assetCriticality: 'HIGH',
        sectorTrack: 'PQC_CRYPTO',
        currentAlgorithm: surface.tls.recommendedAlgorithm,
        targetPqcStandard: 'FIPS_203_ML_KEM_768',
        tlsPosture: surface.tls.recommendedTlsPosture,
        dataRetentionYears: retentionYears,
        hsmBackedKeys: hsmBacked,
        existingRecord: existing || null,
      });
      await loadPqc(tenantId);
      setActionMsg(
        `Live TLS handshake inspected (${surface.tls.protocol} / ${surface.tls.cipherName}) and saved PQC HNDL score ${assessed.harvestRiskScore}/100 (${assessed.quantumVulnerability}).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live PQC inspection failed.');
    } finally {
      setAssessing(false);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Post-Quantum Cryptography Inventory"
        titleBn="পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি ইনভেন্টরির জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'লাইভ পোস্ট-কোয়ান্টাম (PQC) ক্রিপ্টো ইনভেন্টরি' : 'Live Post-Quantum Cryptography (PQC) Readiness Inventory'}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'লাইভ TLS হ্যান্ডশেক থেকে আসল সাইফার ও কী অ্যালগরিদম শনাক্ত করে NIST FIPS 203/204 HNDL ঝুঁকি স্কোরিং।'
              : 'Probes live TLS ciphers/certificates to assess Harvest-Now-Decrypt-Later (HNDL) quantum risk and stores audited NIST FIPS 203/204/205 posture.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadPqc(tenantId)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">{actionMsg}</div>
      )}

      {/* Live TLS-to-PQC Scanner */}
      <form onSubmit={(e) => void handleProbeAndAssessPqc(e)} className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <input
            type="text"
            value={probeDomain}
            onChange={(e) => setProbeDomain(e.target.value)}
            placeholder="e.g. google.com or portal.gov.bd"
            className="md:col-span-2 rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 font-mono text-slate-100"
          />
          <select
            value={retentionYears}
            onChange={(e) => setRetentionYears(Number(e.target.value))}
            className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-200"
          >
            <option value={5}>5-Year Data Secrecy</option>
            <option value={15}>15-Year Sovereign Secrecy</option>
            <option value={25}>25-Year CII Classified</option>
          </select>
          <label className="flex items-center gap-2 rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-200 cursor-pointer">
            <input type="checkbox" checked={hsmBacked} onChange={(e) => setHsmBacked(e.target.checked)} />
            <span>HSM-Backed Keys</span>
          </label>
        </div>
        <button
          type="submit"
          disabled={assessing}
          className="inline-flex items-center gap-2 rounded bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>{assessing ? 'Inspecting Live TLS & Scoring HNDL...' : 'Inspect Live TLS & Save PQC Assessment'}</span>
        </button>
      </form>

      {/* Persisted PQC Ledger */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Persisted Cryptographic PQC Inventory ({pqcAssets.length})
        </h3>
        {pqcAssets.length === 0 ? (
          <div className="p-4 text-xs text-slate-400 border border-dashed border-slate-800 rounded">
            No PQC assets inventoried yet. Run a live TLS probe above or manage full migrations in Phase 8 Sector Modules.
          </div>
        ) : (
          <div className="space-y-2.5">
            {pqcAssets.map((item) => (
              <div key={item.id} className="p-3.5 rounded bg-[#0A0F1E] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-mono font-bold text-cyan-300">{item.targetAssetIdentifier}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Current: {item.currentAlgorithm} · TLS: {item.tlsPosture} → Target: {item.targetPqcStandard}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">{item.migrationGuidance}</div>
                </div>
                <div className="text-right space-y-1">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                      item.quantumVulnerability === 'PQC_READY'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {item.quantumVulnerability === 'PQC_READY' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <ShieldAlert className="w-3 h-3" />
                    )}
                    {item.quantumVulnerability}
                  </span>
                  <div className="font-mono text-[11px] text-rose-300">HNDL Risk: {item.harvestRiskScore}/100</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
