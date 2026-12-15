import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Download,
  CheckCircle2,
  Clock,
  HardDrive,
  RefreshCw,
  AlertTriangle,
  Copy,
  Check,
  Play,
  Lock,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { DEFAULT_PILOT_TENANT_ID, RecordProvenance } from '../../lib/foundationStore';
import {
  createServerBackup,
  fetchOperationsBackups,
  RecoveryDrillRecord,
  runServerRecoveryDrill,
  SovereignBackupRecord,
} from '../../lib/operationsStore';

interface SovereignBackupPanelProps {
  locale?: 'bn' | 'en';
}

export const SovereignBackupPanel: React.FC<SovereignBackupPanelProps> = ({ locale = 'bn' }) => {
  const bn = locale === 'bn';

  const [backups, setBackups] = useState<SovereignBackupRecord[]>([]);
  const [drills, setDrills] = useState<RecoveryDrillRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [meta, setMeta] = useState<{
    provenance: RecordProvenance;
    source: string;
    environment: string;
    fetchedAtIso: string;
  } | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [runningDrill, setRunningDrill] = useState(false);
  const [lastDrill, setLastDrill] = useState<RecoveryDrillRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedType, setSelectedType] =
    useState<SovereignBackupRecord['type']>('FULL_SOVEREIGN_SNAPSHOT');
  const [selectedTier, setSelectedTier] =
    useState<SovereignBackupRecord['storageTier']>('SOVEREIGN_TIER4_CLOUD');

  const loadVault = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const data = await fetchOperationsBackups(DEFAULT_PILOT_TENANT_ID);
      setBackups(data.backups);
      setDrills(data.drills);
      setLastDrill(data.drills[0] ?? null);
      setMeta({
        provenance: data.provenance,
        source: data.source,
        environment: data.environment,
        fetchedAtIso: data.fetchedAtIso,
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load backup ledger from server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u && u.emailVerified) {
        void loadVault();
      } else {
        setBackups([]);
        setDrills([]);
        setLoading(false);
      }
    });
    return () => unsub();
  }, [loadVault]);

  const copyChecksum = (id: string, hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateBackup = async () => {
    setIsCreating(true);
    setErrorBanner(null);
    try {
      const res = await createServerBackup({
        tenantId: DEFAULT_PILOT_TENANT_ID,
        type: selectedType,
        storageTier: selectedTier,
      });
      setBackups((prev) => [res.backup, ...prev]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Backup creation failed.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleRunRestoreDrill = async () => {
    const target = backups[0];
    if (!target) {
      setErrorBanner(
        bn
          ? 'ড্রিল চালানোর আগে প্রথমে একটি সার্ভার স্ন্যাপশট তৈরি করুন।'
          : 'Create at least one server snapshot before executing an isolated restore drill.',
      );
      return;
    }

    setRunningDrill(true);
    setErrorBanner(null);
    try {
      const res = await runServerRecoveryDrill(target.id, DEFAULT_PILOT_TENANT_ID);
      setLastDrill(res.drill);
      setDrills((prev) => [res.drill, ...prev]);
      await loadVault();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Recovery drill execution failed.');
    } finally {
      setRunningDrill(false);
    }
  };

  const downloadManifest = (backup: SovereignBackupRecord) => {
    const manifest = {
      manifestVersion: '2.0-SOVEREIGN',
      backupId: backup.id,
      jobId: backup.jobId,
      name: backup.name,
      type: backup.type,
      storageTier: backup.storageTier,
      objectLocation: backup.objectLocation,
      encryptionKeyVersion: backup.encryptionKeyVersion,
      retentionPolicy: backup.retentionPolicy,
      byteCount: backup.byteCount,
      sha256: backup.sha256Checksum,
      status: backup.status,
      verificationEvidenceRef: backup.verificationEvidenceRef,
      verifierUid: backup.verifierUid,
      provenance: backup.provenance,
      createdAtIso: backup.createdAtIso,
      verifiedAtIso: backup.verifiedAtIso ?? null,
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manifest-${backup.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const verifiedSnapshots = backups.filter(
    (b) =>
      (b.status === 'CHECKSUM_VERIFIED' || b.status === 'RESTORE_TESTED') &&
      Boolean(b.verificationEvidenceRef),
  );
  const latestVerified = verifiedSnapshots[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <Archive className="w-4 h-4" />
            <span>Z4-SRE-OPERATIONS · SOVEREIGN VAULT</span>
            {meta && (
              <span className="px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-700/40 text-cyan-300 text-[10px]">
                PROVENANCE: {meta.provenance} · {meta.source} · {meta.environment}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-slate-100">
            {bn ? 'সার্বভৌম ব্যাকআপ ও ডিজাস্টার রিকভারি ভল্ট' : 'Sovereign Backup & Disaster Recovery Vault'}
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'সার্ভার-নিয়ন্ত্রিত ব্যাকআপ জব লাইফসাইকেল, SHA-256 ডিস্ক অখণ্ডতা যাচাইকরণ এবং বিচ্ছিন্ন রিস্টোর ড্রিল পরিচালনা করুন।'
              : 'Server-governed snapshot lifecycle (REQUESTED → STORED → CHECKSUM_VERIFIED → RESTORE_TESTED) with cryptographic evidence references.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={runningDrill || backups.length === 0}
            onClick={handleRunRestoreDrill}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500/50 hover:text-white disabled:opacity-50 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            {runningDrill ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
            ) : (
              <Play className="w-3.5 h-3.5 text-emerald-400" />
            )}
            {bn ? 'আইসোলেটেড রিস্টোর ড্রিল চালান' : 'Run Isolated Restore Drill'}
          </button>
          <button
            type="button"
            disabled={isCreating}
            onClick={handleCreateBackup}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            {isCreating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            {bn ? 'নতুন ব্যাকআপ নিন' : 'Create Snapshot'}
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="p-4 rounded-lg bg-rose-950/40 border border-rose-500/40 flex items-start gap-3 text-xs text-rose-200">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 leading-relaxed">{errorBanner}</div>
        </div>
      )}

      {lastDrill && (
        <div
          className={`p-4 rounded-lg border flex flex-col gap-2 text-xs ${
            lastDrill.passed
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-start gap-3">
            {lastDrill.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 space-y-1">
              <div className="font-semibold">
                [{lastDrill.drillMode} · PROVENANCE: {lastDrill.provenance}] {lastDrill.summary}
              </div>
              <div className="font-mono text-[11px] opacity-85">
                Drill ID: {lastDrill.id} · Evidence SHA-256: {lastDrill.evidenceDigestSha256.slice(0, 20)}... · RTO:{' '}
                {lastDrill.measuredRtoMs}ms
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-7">
            {lastDrill.invariantChecks.map((chk) => (
              <div key={chk.check} className="font-mono text-[11px] flex items-center gap-1.5">
                <span className={chk.passed ? 'text-emerald-400' : 'text-rose-400'}>
                  {chk.passed ? 'PASS' : 'FAIL'}
                </span>
                <span className="text-slate-300">{chk.check}:</span>
                <span className="text-slate-400 truncate">{chk.detail}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SRE SLA Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'সর্বশেষ যাচাইকৃত স্ন্যাপশট' : 'Latest Evidence-Verified'}</span>
            {latestVerified ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <div className="text-xl font-bold font-mono text-slate-100">
            {latestVerified
              ? new Date(latestVerified.createdAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : 'NONE'}
          </div>
          <p className="text-[11px] text-slate-400 font-mono truncate">
            {latestVerified
              ? `Ref: ${latestVerified.verificationEvidenceRef}`
              : bn
                ? 'কোনো সার্ভার-যাচাইকৃত স্ন্যাপশট নেই'
                : 'No server-verified snapshot yet'}
          </p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'পরিমাপকৃত RPO (অবস্থা)' : 'Measured RPO (Data Age)'}</span>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xl font-bold font-mono text-cyan-400 tabular-nums">
            {lastDrill && lastDrill.measuredRpoSec !== null ? `${lastDrill.measuredRpoSec}s` : 'NOT RUN'}
          </div>
          <p className="text-[11px] text-slate-400 font-mono">
            {lastDrill ? `Mode: ${lastDrill.drillMode}` : 'Run isolated restore drill to measure'}
          </p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'পরিমাপকৃত RTO (আইসোলেটেড)' : 'Measured RTO (Archive Drill)'}</span>
            <HardDrive className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-bold font-mono text-emerald-400 tabular-nums">
            {lastDrill ? `${lastDrill.measuredRtoMs} ms` : 'NOT RUN'}
          </div>
          <p className="text-[11px] text-slate-400 font-mono">
            {drills.length} {bn ? 'টি ড্রিল সংরক্ষিত' : 'recorded drills'}
          </p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'সংরক্ষিত ব্যাকআপ ভলিউম' : 'Verified Vault Bytes'}</span>
            <Lock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xl font-bold font-mono text-slate-100 tabular-nums">
            {backups.reduce((sum, b) => sum + b.byteCount, 0).toLocaleString()} B
          </div>
          <p className="text-[11px] text-slate-400 font-mono">
            {verifiedSnapshots.length}/{backups.length} {bn ? 'টি প্রমাণ-সহ যাচাইকৃত' : 'evidence-verified'}
          </p>
        </div>
      </div>

      {/* Backup Creation Controls */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-300">
          {bn ? 'স্ন্যাপশট কনফিগারেশন (সার্ভার-পরিচালিত জব)' : 'Snapshot Configuration (Server-Executed Job)'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-mono text-slate-400 mb-1">
              {bn ? 'ব্যাকআপের ধরন (Backup Scope)' : 'Backup Scope'}
            </label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as SovereignBackupRecord['type'])}
              className="w-full min-h-[38px] px-3 py-2 text-xs bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              <option value="FULL_SOVEREIGN_SNAPSHOT">Full Sovereign Platform Snapshot</option>
              <option value="WORM_AUDIT_ARCHIVE">WORM Audit Chain Ledger Archive</option>
              <option value="DETECTION_SIGMA_RULES">Sigma Rules & Detection Studio Backup</option>
              <option value="FIRESTORE_DATA_EXPORT">National Asset Registry Export</option>
              <option value="FORENSIC_EVIDENCE_VAULT">Forensic Evidence Chain Vault</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-slate-400 mb-1">
              {bn ? 'স্টোরেজ টিয়ার (Storage Target)' : 'Storage Target Tier'}
            </label>
            <select
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value as SovereignBackupRecord['storageTier'])}
              className="w-full min-h-[38px] px-3 py-2 text-xs bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              <option value="SOVEREIGN_TIER4_CLOUD">Sovereign Tier-4 Government Cloud</option>
              <option value="ONPREM_AIRGAP_VAULT">On-Prem Air-Gapped Optical/NAS Storage</option>
              <option value="ENCRYPTED_COLD_TAPE">Encrypted Cold Magnetic Tape</option>
            </select>
          </div>
        </div>
      </div>

      {/* Snapshot History Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-100">
            {bn ? 'সার্ভার-যাচাইকৃত স্ন্যাপশট লেজার' : 'Server-Verified Snapshot Ledger'}
          </div>
          <span className="text-xs font-mono text-slate-400">
            {meta
              ? `Last Sync: ${new Date(meta.fetchedAtIso).toLocaleTimeString()}`
              : loading
                ? 'Syncing...'
                : 'Awaiting auth'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                <th className="py-3 px-6 font-semibold">{bn ? 'স্ন্যাপশট ও প্রমাণ' : 'Snapshot & Evidence'}</th>
                <th className="py-3 px-4 font-semibold">{bn ? 'অবস্থা (Lifecycle)' : 'Lifecycle Status'}</th>
                <th className="py-3 px-4 font-semibold text-right">{bn ? 'আকার' : 'Bytes'}</th>
                <th className="py-3 px-6 font-semibold">{bn ? 'SHA-256 চেকসাম' : 'SHA-256 Checksum'}</th>
                <th className="py-3 px-6 font-semibold text-right">{bn ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {backups.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-6 text-center text-xs text-slate-400 font-mono">
                    {loading
                      ? 'Loading server backup ledger...'
                      : bn
                        ? 'এখনো কোনো সার্ভার-নিয়ন্ত্রিত ব্যাকআপ তৈরি হয়নি। উপরে "নতুন ব্যাকআপ নিন" ক্লিক করুন।'
                        : 'No server-controlled backup snapshots yet. Click "Create Snapshot" to execute a verified job.'}
                  </td>
                </tr>
              ) : (
                backups.map((item) => {
                  const statusTone =
                    item.status === 'RESTORE_TESTED'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : item.status === 'CHECKSUM_VERIFIED'
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                        : item.status === 'FAILED'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/40';

                  return (
                    <tr key={item.id} className="hover:bg-[#162033]/50 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="font-medium text-slate-100">{item.name}</div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 mt-0.5">
                          <span className="text-cyan-400">{item.id}</span>
                          <span>·</span>
                          <span>{item.objectLocation}</span>
                          <span>·</span>
                          <span>{item.encryptionKeyVersion}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {item.verificationEvidenceRef
                            ? `Evidence: ${item.verificationEvidenceRef} · Verifier: ${item.verifierUid}`
                            : 'Evidence: pending server verification'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-[11px] font-mono px-2 py-1 rounded border ${statusTone}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {item.byteCount.toLocaleString()} B
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400 truncate max-w-[140px] sm:max-w-[200px]">
                            {item.sha256Checksum}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyChecksum(item.id, item.sha256Checksum)}
                            title="Copy SHA-256"
                            aria-label="Copy SHA-256 Checksum"
                            className="p-1 rounded text-slate-400 hover:text-cyan-300 cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => downloadManifest(item)}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{bn ? 'ম্যানিফেস্ট' : 'Manifest'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
