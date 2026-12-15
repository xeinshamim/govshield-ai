import React, { useEffect, useState } from 'react';
import {
  Download,
  CheckCircle2,
  Scale,
  FileCheck,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import {
  CustodyEventRecord,
  EvidenceManifestRecord,
  ForensicCaseRecord,
  ForensicSynthesisRecord,
  listCustodyEvents,
  listEvidenceManifests,
  listForensicCases,
  listForensicSyntheses,
  sealAndExportForensicCase,
  verifyCaseCustodyLive,
  VerifyCustodyApiResponse,
} from '../../lib/forensicStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const ForensicDossierView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [cases, setCases] = useState<ForensicCaseRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [manifests, setManifests] = useState<EvidenceManifestRecord[]>([]);
  const [custodyEvents, setCustodyEvents] = useState<CustodyEventRecord[]>([]);
  const [syntheses, setSyntheses] = useState<ForensicSynthesisRecord[]>([]);
  const [custodyVerification, setCustodyVerification] = useState<VerifyCustodyApiResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const loadCases = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listForensicCases(tid);
      setCases(list);
      if (list.length > 0) {
        setSelectedCaseId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0].id));
      } else {
        setSelectedCaseId('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load forensic cases.');
    } finally {
      setLoading(false);
    }
  };

  const loadCaseDetails = async (tid: string, caseId: string) => {
    if (!tid || !caseId) return;
    setErrorMsg(null);
    setCustodyVerification(null);
    try {
      const [evs, custs, syns] = await Promise.all([
        listEvidenceManifests(tid, caseId),
        listCustodyEvents(tid, caseId),
        listForensicSyntheses(tid, caseId),
      ]);
      setManifests(evs);
      setCustodyEvents(custs);
      setSyntheses(syns);
      if (custs.length > 0) {
        const verified = await verifyCaseCustodyLive(tid, caseId, custs);
        setCustodyVerification(verified);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load case evidence & custody chain.');
    }
  };

  useEffect(() => {
    if (!tenantId) return;
    void loadCases(tenantId);
  }, [tenantId]);

  useEffect(() => {
    if (!tenantId || !selectedCaseId) return;
    void loadCaseDetails(tenantId, selectedCaseId);
  }, [tenantId, selectedCaseId]);

  const selectedCase = cases.find((c) => c.id === selectedCaseId) || null;

  const handleExportDossier = async () => {
    if (!selectedCase) return;
    setIsExporting(true);
    setErrorMsg(null);
    setExportSuccess(null);
    try {
      const approvedSyn = syntheses.find((s) => s.reviewStatus === 'APPROVED');
      const pkg = await sealAndExportForensicCase({
        tenantId,
        forensicCase: selectedCase,
        evidenceManifests: manifests,
        custodyEvents,
        approvedSynthesis: approvedSyn,
        actorRole,
      });

      const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `forensic-dossier-${selectedCase.caseCode}.json`;
      a.click();
      URL.revokeObjectURL(url);

      setExportSuccess(
        bn
          ? `মামলা ${selectedCase.caseCode} সিল ও ডাউনলোড সম্পন্ন (SHA-256: ${pkg.packageDigestSha256.slice(0, 16)}…)`
          : `Exported signed forensic dossier for ${selectedCase.caseCode} (SHA-256: ${pkg.packageDigestSha256.slice(0, 16)}…)`,
      );
      await loadCases(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export signed forensic dossier.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!tenantId) {
    return <LiveTenantEmptyState bn={bn} onOpenFoundation={() => onNavigateTab('foundation')} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn
                ? 'ডিজিটাল ফরেনসিক কেস ও কোর্ট এভিডেন্স ডজিয়ার'
                : 'Digital Forensic Case & Court Evidence Dossier'}
            </h2>
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-mono text-emerald-300 border border-emerald-500/30">
              LIVE PHASE 5 · {tenantName}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'SHA-256 ইমিউটেবল এভিডেন্স ম্যানিফেস্ট, যাচাইকৃত চেইন-অব-কাস্টডি ও কোর্ট-অ্যাডমিসিবল JSON ডজিয়ার এক্সপোর্ট।'
              : 'Live Firestore forensic cases with SHA-256 chain-of-custody verification and signed court dossier export.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadCases(tenantId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            disabled={!selectedCase || isExporting || custodyEvents.length === 0}
            onClick={() => void handleExportDossier()}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors shadow-sm cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {isExporting
                ? bn ? 'ডজিয়ার তৈরি হচ্ছে...' : 'Sealing & Exporting...'
                : bn ? 'প্রত্যয়িত ডজিয়ার এক্সপোর্ট' : 'Seal & Export Signed Dossier'}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/20 px-4 py-2.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {exportSuccess && (
        <div className="p-3 bg-emerald-950/20 border border-emerald-500/40 rounded-md flex items-center justify-between text-xs text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{exportSuccess}</span>
          </span>
          <span className="font-mono text-[10px]">SHA-256 SEALED</span>
        </div>
      )}

      {cases.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 bg-[#0F172A] p-8 text-center text-xs text-slate-400 space-y-3">
          <div>
            {bn
              ? 'এই টেন্যান্টে এখনো কোনো ফরেনসিক মামলা তৈরি করা হয়নি। ফেজ ৫ ফরেনসিক স্টুডিও থেকে নতুন মামলা ও এভিডেন্স ম্যানিফেস্ট যোগ করুন।'
              : 'No forensic cases opened in this tenant yet. Open Phase 5 Forensic Studio to open a case and seal evidence manifests.'}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('forensic_custody')}
            className="rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-mono text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
          >
            {bn ? 'ফেজ ৫ ফরেনসিক স্টুডিও খুলুন' : 'Open Phase 5 Forensic Studio'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 px-1">
              {bn ? 'সক্রিয় ফরেনসিক মামলাসমূহ' : 'Tenant Forensic Cases'} ({cases.length})
            </div>

            <div className="space-y-2.5">
              {cases.map((c) => {
                const isSelected = selectedCase?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCaseId(c.id)}
                    className={`w-full p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-cyan-500/60 bg-cyan-950/20 text-cyan-300'
                        : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-cyan-400 font-bold">{c.caseCode}</span>
                      <span className="rounded bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5">
                        {c.status}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-100 mt-1">
                      {bn && c.titleBn ? c.titleBn : c.titleEn}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      Evidence: {c.evidenceCount} · Custody: {c.custodyEventCount} · {c.classificationTier}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCase && (
            <div className="lg:col-span-8 rounded-lg border border-slate-800 bg-[#0F172A] p-5 space-y-5">
              <div className="border-b border-slate-800 pb-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-cyan-400">
                    {selectedCase.caseCode} · {selectedCase.classificationTier} · {selectedCase.severity}
                  </div>
                  <h3 className="text-sm font-bold text-slate-100 mt-0.5">
                    {bn && selectedCase.titleBn ? selectedCase.titleBn : selectedCase.titleEn}
                  </h3>
                </div>
                {custodyVerification && (
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-mono border flex items-center gap-1 ${
                      custodyVerification.status === 'VERIFIED'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    CUSTODY {custodyVerification.status} ({custodyVerification.checkedCount})
                  </span>
                )}
              </div>

              <div className="rounded-md border border-slate-800 bg-[#090E1A] p-4 space-y-2 text-xs">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <FileCheck className="h-3.5 w-3.5" />
                  <span>{bn ? 'কাস্টডি ও স্বাক্ষর প্রোফাইল' : 'Case Custody & Sign-Off Metadata'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px] text-slate-300">
                  <div>Lead UID: {selectedCase.leadInvestigatorUid}</div>
                  <div>Sign-off Status: {selectedCase.humanSignOffStatus}</div>
                  <div className="sm:col-span-2">
                    Custody Root SHA-256:{' '}
                    <span className="text-cyan-300 break-all">
                      {custodyVerification?.custodyRootSha256 || 'No custody events recorded yet'}
                    </span>
                  </div>
                  {selectedCase.exportPackageSha256 && (
                    <div className="sm:col-span-2">
                      Sealed Export SHA-256:{' '}
                      <span className="text-emerald-300 break-all">{selectedCase.exportPackageSha256}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                  {bn ? 'সিলকৃত এভিডেন্স ম্যানিফেস্ট' : 'Sealed Evidence Manifests'} ({manifests.length})
                </div>
                {manifests.length === 0 ? (
                  <div className="rounded border border-dashed border-slate-800 p-4 text-xs text-slate-500">
                    {bn ? 'এই মামলায় কোনো এভিডেন্স ম্যানিফেস্ট এখনো যোগ হয়নি।' : 'No evidence manifests sealed for this case yet.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {manifests.map((ev) => (
                      <div key={ev.id} className="rounded border border-slate-800 bg-[#070B14] p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-cyan-400 font-bold">
                            {ev.evidenceCode} · {ev.label}
                          </span>
                          <span className="text-slate-400">{ev.artifactType} ({ev.sizeBytes}B)</span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 break-all">
                          Host: {ev.sourceHost} | Content SHA-256: {ev.contentSha256}
                        </div>
                        {ev.excerpt && (
                          <pre className="mt-1 rounded bg-[#0B1120] p-2 text-[10px] font-mono text-slate-300 overflow-x-auto">
                            {ev.excerpt}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
