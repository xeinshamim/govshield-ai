import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, RefreshCw } from 'lucide-react';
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
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'লাইভ পোস্ট-কোয়ান্টাম (PQC) ক্রিপ্টো ইনভেন্টরি' : 'Live Post-Quantum Cryptography (PQC) Readiness Inventory'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'লাইভ TLS হ্যান্ডশেক থেকে আসল সাইফার ও কী অ্যালগরিদম শনাক্ত করে NIST FIPS 203/204 HNDL ঝুঁকি স্কোরিং।'
              : 'Probes live TLS ciphers/certificates to assess Harvest-Now-Decrypt-Later (HNDL) quantum risk and stores audited NIST FIPS 203/204/205 posture.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadPqc(tenantId)}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'HNDL কোয়ান্টাম ঝুঁকি মূল্যায়ন ও FIPS ২০৩/২০৪ মাইগ্রেশন' : 'NIST FIPS 203/204/205 Readiness Workflow'}
        description={
          bn
            ? 'লাইভ TLS সাইফার সুইট ও ডেটা গোপনীয়তার সময়কাল মিলিয়ে প্রতিটি ডোমেইনের Harvest-Now-Decrypt-Later (HNDL) ঝুঁকি সংরক্ষণ করুন।'
            : 'Inspect live TLS handshakes, combine cipher posture with secrecy retention horizon, and persist audited PQC migration targets.'
        }
        steps={
          bn
            ? ['TLS প্রোব চালান', 'গোপনীয়তার মেয়াদ নির্ধারণ', 'FIPS ২০৩ লক্ষ্য সংরক্ষণ']
            : ['Probe Live TLS', 'Set Secrecy Horizon', 'Persist FIPS 203 Target']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'PQC ইনভেন্টরি ত্রুটি' : 'PQC Inspection Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void loadPqc(tenantId)}
        />
      )}
      {actionMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)] font-medium"
        >
          {actionMsg}
        </div>
      )}

      {/* Live TLS-to-PQC Scanner */}
      <form
        onSubmit={(e) => void handleProbeAndAssessPqc(e)}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="md:col-span-2 space-y-1">
            <label htmlFor="pqc-probe-domain" className="block text-[11px] font-medium text-[var(--text-secondary)]">
              {bn ? 'টার্গেট হোস্টনেম / ডোমেইন' : 'Target Hostname / Domain'}
            </label>
            <input
              id="pqc-probe-domain"
              type="text"
              value={probeDomain}
              onChange={(e) => setProbeDomain(e.target.value)}
              placeholder="e.g. google.com or portal.gov.bd"
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="pqc-retention" className="block text-[11px] font-medium text-[var(--text-secondary)]">
              {bn ? 'তথ্য গোপনীয়তার সময়কাল' : 'Data Secrecy Horizon'}
            </label>
            <select
              id="pqc-retention"
              value={retentionYears}
              onChange={(e) => setRetentionYears(Number(e.target.value))}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value={5}>5-Year Data Secrecy</option>
              <option value={15}>15-Year Sovereign Secrecy</option>
              <option value={25}>25-Year CII Classified</option>
            </select>
          </div>
          <div className="flex items-end">
            <label className="w-full min-h-[38px] flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={hsmBacked}
                onChange={(e) => setHsmBacked(e.target.checked)}
                className="accent-[var(--accent-primary)]"
              />
              <span>{bn ? 'HSM-ভিত্তিক কী' : 'HSM-Backed Keys'}</span>
            </label>
          </div>
        </div>
        <button
          type="submit"
          disabled={assessing}
          className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
        >
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {assessing
              ? bn ? 'লাইভ TLS ও HNDL বিশ্লেষণ চলছে...' : 'Inspecting Live TLS & Scoring HNDL...'
              : bn ? 'লাইভ TLS যাচাই ও PQC মূল্যায়ন সংরক্ষণ' : 'Inspect Live TLS & Save PQC Assessment'}
          </span>
        </button>
      </form>

      {/* Persisted PQC Ledger */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {bn ? `সংরক্ষিত ক্রিপ্টোগ্রাফিক PQC ইনভেন্টরি (${pqcAssets.length})` : `Persisted Cryptographic PQC Inventory (${pqcAssets.length})`}
        </h3>
        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : pqcAssets.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো PQC অ্যাসেট এখনো তালিকাভুক্ত হয়নি' : 'No PQC Assets Inventoried Yet'}
            description={
              bn
                ? 'উপর থেকে একটি লাইভ TLS প্রোব চালান অথবা ফেজ ৮ সেক্টর মডিউল থেকে পূর্ণ মাইগ্রেশন পরিচালনা করুন।'
                : 'Run a live TLS probe above or manage full migrations in Phase 8 Sector Modules.'
            }
          />
        ) : (
          <div className="space-y-2.5">
            {pqcAssets.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-mono font-bold text-[var(--accent-primary)]">{item.targetAssetIdentifier}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Current: {item.currentAlgorithm} · TLS: {item.tlsPosture} → Target: {item.targetPqcStandard}
                  </div>
                  <div className="text-[11px] text-[var(--text-primary)] pt-0.5">{item.migrationGuidance}</div>
                </div>
                <div className="text-right space-y-1 shrink-0">
                  <StatusBadge
                    label={item.quantumVulnerability}
                    tone={item.quantumVulnerability === 'PQC_READY' ? 'nominal' : 'warning'}
                  />
                  <div className="font-mono text-[11px] font-semibold text-[var(--status-danger)]">
                    HNDL Risk: {item.harvestRiskScore}/100
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

