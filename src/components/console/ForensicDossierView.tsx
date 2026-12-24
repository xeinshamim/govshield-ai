import React, { useEffect, useState } from 'react';
import {
  Download,
  CheckCircle2,
  Scale,
  FileCheck,
  RefreshCw,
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
import {
  CodeViewer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  SeverityBadge,
  StatusBadge,
} from '../ui/PlatformPrimitives';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Scale className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn
                ? 'ডিজিটাল ফরেনসিক কেস ও কোর্ট এভিডেন্স ডজিয়ার'
                : 'Digital Forensic Case & Court Evidence Dossier'}
            </h2>
            <StatusBadge label={`LIVE · ${tenantName}`} tone="nominal" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'SHA-256 ইমিউটেবল এভিডেন্স ম্যানিফেস্ট, যাচাইকৃত চেইন-অব-কাস্টডি ও কোর্ট-অ্যাডমিসিবল JSON ডজিয়ার এক্সপোর্ট।'
              : 'Live Firestore forensic cases with SHA-256 chain-of-custody verification and signed court dossier export.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadCases(tenantId)}
            disabled={loading}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            disabled={!selectedCase || isExporting || custodyEvents.length === 0}
            onClick={() => void handleExportDossier()}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isExporting
                ? bn ? 'ডজিয়ার তৈরি হচ্ছে...' : 'Sealing & Exporting...'
                : bn ? 'প্রত্যয়িত ডজিয়ার এক্সপোর্ট' : 'Seal & Export Signed Dossier'}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'ফরেনসিক ডজিয়ার ত্রুটি' : 'Forensic Dossier Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void loadCases(tenantId)}
        />
      )}

      {exportSuccess && (
        <div
          role="status"
          className="p-3 bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-lg flex items-center justify-between text-xs text-[var(--status-success)] font-medium"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{exportSuccess}</span>
          </span>
          <span className="font-mono text-[10px]">SHA-256 SEALED</span>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : cases.length === 0 ? (
        <EmptyState
          title={bn ? 'কোনো ফরেনসিক মামলা তৈরি হয়নি' : 'No Forensic Cases Opened'}
          description={
            bn
              ? 'এই টেন্যান্টে এখনো কোনো ফরেনসিক মামলা তৈরি করা হয়নি। ফেজ ৫ ফরেনসিক স্টুডিও থেকে নতুন মামলা ও এভিডেন্স ম্যানিফেস্ট যোগ করুন।'
              : 'No forensic cases opened in this tenant yet. Open Phase 5 Forensic Studio to open a case and seal evidence manifests.'
          }
          actionLabel={bn ? 'ফেজ ৫ ফরেনসিক স্টুডিও খুলুন' : 'Open Phase 5 Forensic Studio'}
          onAction={() => onNavigateTab('forensic_custody')}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] px-1">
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
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[var(--accent-primary)] font-bold">{c.caseCode}</span>
                      <StatusBadge label={c.status} tone="nominal" />
                    </div>
                    <div className="text-xs font-bold text-[var(--text-primary)] mt-1">
                      {bn && c.titleBn ? c.titleBn : c.titleEn}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
                      Evidence: {c.evidenceCount} · Custody: {c.custodyEventCount} · {c.classificationTier}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCase && (
            <div className="lg:col-span-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-5">
              <div className="border-b border-[var(--border-subtle)] pb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-primary)]">
                    <span>
                      {selectedCase.caseCode} · {selectedCase.classificationTier}
                    </span>
                    <SeverityBadge level={selectedCase.severity} bn={bn} />
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)] mt-0.5">
                    {bn && selectedCase.titleBn ? selectedCase.titleBn : selectedCase.titleEn}
                  </h3>
                </div>
                {custodyVerification && (
                  <span
                    className={`rounded-md px-2.5 py-1 text-[10px] font-mono border flex items-center gap-1 font-semibold ${
                      custodyVerification.status === 'VERIFIED'
                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                        : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    CUSTODY {custodyVerification.status} ({custodyVerification.checkedCount})
                  </span>
                )}
              </div>

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-2 text-xs">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--accent-primary)] flex items-center gap-1.5">
                  <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'কাস্টডি ও স্বাক্ষর প্রোফাইল' : 'Case Custody & Sign-Off Metadata'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                  <div>Lead UID: {selectedCase.leadInvestigatorUid}</div>
                  <div>Sign-off Status: {selectedCase.humanSignOffStatus}</div>
                  <div className="sm:col-span-2">
                    Custody Root SHA-256:{' '}
                    <span className="text-[var(--accent-primary)] break-all">
                      {custodyVerification?.custodyRootSha256 || 'No custody events recorded yet'}
                    </span>
                  </div>
                  {selectedCase.exportPackageSha256 && (
                    <div className="sm:col-span-2">
                      Sealed Export SHA-256:{' '}
                      <span className="text-[var(--status-success)] break-all">{selectedCase.exportPackageSha256}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  {bn ? 'সিলকৃত এভিডেন্স ম্যানিফেস্ট' : 'Sealed Evidence Manifests'} ({manifests.length})
                </div>
                {manifests.length === 0 ? (
                  <EmptyState
                    title={bn ? 'কোনো এভিডেন্স ম্যানিফেস্ট নেই' : 'No Evidence Manifests Sealed'}
                    description={
                      bn
                        ? 'এই মামলায় কোনো এভিডেন্স ম্যানিফেস্ট এখনো যোগ হয়নি।'
                        : 'No evidence manifests sealed for this case yet.'
                    }
                  />
                ) : (
                  <div className="space-y-2.5">
                    {manifests.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 text-xs space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="text-[var(--accent-primary)] font-bold">
                            {ev.evidenceCode} · {ev.label}
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {ev.artifactType} ({ev.sizeBytes}B)
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-[var(--text-muted)] break-all">
                          Host: {ev.sourceHost} | Content SHA-256: {ev.contentSha256}
                        </div>
                        {ev.excerpt && (
                          <CodeViewer
                            code={ev.excerpt}
                            title={ev.evidenceCode}
                            language={ev.artifactType}
                            maxHeightClass="max-h-48"
                          />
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
