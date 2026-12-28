import React, { useEffect, useState } from 'react';
import {
  Activity,
  ShieldCheck,
  Search,
  Download,
  RefreshCw,
  Copy,
  Check,
  Lock,
} from 'lucide-react';
import {
  AuditEventRecord,
  AuditVerifyResult,
  listAuditEvents,
  listRawAuditEvents,
  verifyTenantAuditChain,
} from '../../lib/foundationStore';
import { useWorkspace } from '../../context/WorkspaceContext';

interface UnifiedPlatformLogsPanelProps {
  locale?: 'bn' | 'en';
  tenantId?: string;
}

export const UnifiedPlatformLogsPanel: React.FC<UnifiedPlatformLogsPanelProps> = ({
  locale = 'bn',
  tenantId = '',
}) => {
  const bn = locale === 'bn';
  const { user } = useWorkspace();
  void user;

  const [events, setEvents] = useState<AuditEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [verifyReport, setVerifyReport] = useState<AuditVerifyResult | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [decisionFilter, setDecisionFilter] = useState<'ALL' | 'ALLOW' | 'DENY'>('ALL');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!tenantId) {
      setEvents([]);
      setVerifyReport(null);
      setVerifyError(null);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setVerifyError(null);
    const loadEvents = async () => {
      try {
        const records = await listAuditEvents(tenantId);
        if (active) {
          setEvents(records);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setEvents([]);
          setVerifyError(
            err instanceof Error
              ? err.message
              : 'Unable to load tenant audit events with current permissions.',
          );
          setLoading(false);
        }
      }
    };
    void loadEvents();

    return () => {
      active = false;
    };
  }, [tenantId]);

  const handleVerifyChain = async () => {
    if (!tenantId) return;
    setVerifying(true);
    setVerifyError(null);
    try {
      // Send complete raw Firestore events so the server verifier inspects all concurrent forks & digests
      const rawEvents = await listRawAuditEvents(tenantId);
      const res = await verifyTenantAuditChain(tenantId, rawEvents);
      setVerifyReport(res);
    } catch (err) {
      setVerifyReport(null);
      setVerifyError(
        err instanceof Error
          ? err.message
          : 'UNVERIFIED: Server Merkle verification endpoint could not be reached.',
      );
    } finally {
      setVerifying(false);
    }
  };

  const copyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const exportLogs = () => {
    const data = JSON.stringify(events, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `govshield-audit-ledger-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredEvents = events.filter((ev) => {
    if (decisionFilter !== 'ALL' && ev.decision !== decisionFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${ev.action} ${ev.actorUid} ${ev.targetType} ${ev.targetId} ${ev.summary} ${ev.entryHash}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-primary)] mb-1">
            <Activity className="w-4 h-4" />
            <span>Z4-OBSERVABILITY · IMMUTABLE AUDIT LOGS</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {bn ? 'ইউনিফাইড প্ল্যাটফর্ম ও WORM অডিট লেজার' : 'Unified Platform Logs & Immutable WORM Ledger'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'SHA-256 মারকেল চেইনের মাধ্যমে সমস্ত প্রশাসনিক অ্যাকশন ও সিকিউরিটি ইভেন্টের ট্যাম্পার-প্রুফ অডিট ট্র্যাক করুন।'
              : 'Tamper-evident audit trail backed by a SHA-256 cryptographic Merkle chain for national accountability.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={verifying || !tenantId || events.length === 0}
            onClick={handleVerifyChain}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md bg-[var(--surface-secondary)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none"
          >
            {verifying ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" /> : <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-success)]" />}
            {bn ? 'মারকেল চেইন যাচাই করুন' : 'Verify Merkle Chain'}
          </button>
          <button
            type="button"
            onClick={exportLogs}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none"
          >
            <Download className="w-3.5 h-3.5" />
            {bn ? 'লগ এক্সপোর্ট (JSON)' : 'Export Logs'}
          </button>
        </div>
      </div>

      {/* Merkle Chain Verification Banner */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[var(--status-success-bg)] border border-[var(--status-success-border)] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-[var(--status-success)]" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {bn ? 'WORM অপরিবর্তনযোগ্য অডিট অখণ্ডতা' : 'Immutable WORM Ledger State'}
              </div>
              <div
                className={`text-xs font-mono ${
                  verifyError || verifyReport?.status === 'TAMPER_DETECTED'
                    ? 'text-[var(--status-danger)]'
                    : verifyReport?.status === 'VERIFIED'
                      ? 'text-[var(--status-success)]'
                      : 'text-[var(--status-warning)]'
                }`}
              >
                {verifyError
                  ? `UNVERIFIED — ${verifyError}`
                  : verifyReport?.status === 'TAMPER_DETECTED'
                    ? (bn
                        ? `সতর্কতা: চেইন অখণ্ডতা লঙ্ঘন সনাক্ত হয়েছে (${verifyReport.brokenSequences.length} টি ত্রুটি)`
                        : `CRITICAL: Hash mismatch detected (${verifyReport.brokenSequences.length} integrity violation${verifyReport.brokenSequences.length === 1 ? '' : 's'})`)
                    : verifyReport?.status === 'VERIFIED'
                      ? (bn
                          ? `ভেরিফায়েড (PROVENANCE: ${verifyReport.provenance}): চেইন অটুট (${verifyReport.checkedCount} টি এন্ট্রি)`
                          : `VERIFIED (PROVENANCE: ${verifyReport.provenance}): ${verifyReport.checkedCount} entries cryptographically intact`)
                      : (bn
                          ? 'UNVERIFIED — অখণ্ডতা প্রমাণ করতে "মারকেল চেইন যাচাই করুন" চাপুন'
                          : 'UNVERIFIED — Run "Verify Merkle Chain" to execute server verification')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-muted)]">
            <span>{events.length} {bn ? 'টি ইভেন্ট সিল্ড' : 'events sealed'}</span>
            <span>·</span>
            <span>{bn ? 'জেনেটিক্স হ্যাশ: 0x00...00' : 'Genesis: 0x00...00'}</span>
          </div>
        </div>

        {verifyReport?.status === 'TAMPER_DETECTED' && (
          <div className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-xs space-y-2.5 text-[var(--status-danger)]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-semibold">
              <span>
                {bn
                  ? `অখণ্ডতা ডায়াগনস্টিক (${verifyReport.checkedCount} এন্ট্রি যাচাইকৃত · ${verifyReport.brokenSequences.length} ত্রুটি)`
                  : `Integrity Diagnostic (${verifyReport.checkedCount} checked · ${verifyReport.brokenSequences.length} violation${verifyReport.brokenSequences.length === 1 ? '' : 's'})`}
              </span>
              <span className="text-xs opacity-80">{verifyReport.correlationId}</span>
            </div>
            {verifyReport.brokenSequences.length > 0 && (
              <ul className="list-disc list-inside space-y-0.5 font-mono text-xs">
                {verifyReport.brokenSequences.slice(0, 10).map((b, idx) => (
                  <li key={`${b.sequence}-${idx}`}>
                    Seq #{b.sequence}: {b.reason}
                  </li>
                ))}
              </ul>
            )}
            {verifyReport.forensicDiffs && verifyReport.forensicDiffs.length > 0 && (
              <div className="space-y-2 pt-1.5 border-t border-[var(--status-danger-border)]/40">
                {verifyReport.forensicDiffs.slice(0, 5).map((diff, idx) => (
                  <div
                    key={`${diff.sequence}-${idx}`}
                    className="rounded border border-[var(--status-danger-border)]/50 bg-[var(--surface)] p-2.5 text-xs font-mono text-[var(--text-primary)] space-y-1"
                  >
                    <div className="font-semibold text-[var(--status-danger)]">
                      Seq #{diff.sequence} · {diff.diagnosticVerdict}
                    </div>
                    <div className="font-sans text-xs text-[var(--text-secondary)]">
                      {diff.driftHint}
                    </div>
                    <div className="break-all text-xs">
                      <span className="text-[var(--text-muted)]">Stored hash: </span>
                      <span className="text-[var(--status-danger)]">{diff.storedEntryHash}</span>
                    </div>
                    <div className="break-all text-xs">
                      <span className="text-[var(--text-muted)]">Recomputed: </span>
                      <span className="text-[var(--status-success)]">{diff.recomputedEntryHash}</span>
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Linkage (Seq #{diff.prevSequence ?? 'GENESIS'} → #{diff.sequence} → #{diff.nextSequence ?? 'HEAD'}): prevMatch=
                      {String(diff.storedPrevHash === diff.expectedPrevHash)} · nextLinksToStoredHash=
                      {String(diff.nextLinksToStoredHash)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {events.length > 0 && (() => {
          const latestHeadHash = verifyReport?.headHash || events[events.length - 1]?.entryHash || 'Genesis';
          return (
            <div className="p-2.5 rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
              <div className="flex items-center gap-2 truncate">
                <span className="text-[var(--text-muted)]">{bn ? 'সর্বশেষ হেড হ্যাশ:' : 'Head Hash:'}</span>
                <span className="text-[var(--accent-primary)] truncate max-w-[280px] sm:max-w-md">
                  {latestHeadHash}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyHash(latestHeadHash)}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedHash === latestHeadHash ? (bn ? 'কপি হয়েছে' : 'Copied') : (bn ? 'কপি' : 'Copy')}</span>
              </button>
            </div>
          );
        })()}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md shrink-0">
          {(['ALL', 'ALLOW', 'DENY'] as const).map((dec) => (
            <button
              key={dec}
              type="button"
              onClick={() => setDecisionFilter(dec)}
              className={`min-h-[34px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none ${
                decisionFilter === dec
                  ? dec === 'DENY'
                    ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              {dec === 'ALL' ? (bn ? 'সব সিদ্ধান্ত' : 'All Decisions') : dec}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bn ? 'অ্যাকশন, অ্যাক্টর বা টার্গেট খুঁজুন...' : 'Filter action, actor, target...'}
            aria-label={bn ? 'অ্যাকশন, অ্যাক্টর বা টার্গেট খুঁজুন' : 'Filter action, actor, target'}
            className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[var(--text-muted)] space-y-2">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[var(--accent-primary)]" />
            <p>{bn ? 'অডিট লেজার লোড হচ্ছে...' : 'Loading immutable audit ledger...'}</p>
          </div>
        ) : !tenantId ? (
          <div className="p-12 text-center text-xs text-[var(--text-muted)]">
            {bn
              ? 'এই অপারেটর অ্যাকাউন্টের সাথে এখনো কোনো সভরেন টেন্যান্ট যুক্ত নয়। Foundation ট্যাব থেকে টেন্যান্ট মেম্বারশিপ যাচাই করুন।'
              : 'No sovereign tenant is currently accessible to this operator account. Verify tenant membership in the Foundation module.'}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-12 text-center text-xs text-[var(--text-muted)]">
            {bn ? 'কোনো অডিট ইভেন্ট মেলেনি।' : 'No audit records match the current filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] bg-[var(--surface-secondary)]">
                  <th scope="col" className="py-3 px-4 font-semibold w-16 text-center">#</th>
                  <th scope="col" className="py-3 px-4 font-semibold w-40">{bn ? 'সময় ও অভিনেতা' : 'Time & Actor'}</th>
                  <th scope="col" className="py-3 px-4 font-semibold">{bn ? 'অ্যাকশন ও লক্ষ্য' : 'Action & Target'}</th>
                  <th scope="col" className="py-3 px-3 font-semibold text-center w-24">{bn ? 'সিদ্ধান্ত' : 'Decision'}</th>
                  <th scope="col" className="py-3 px-4 font-semibold">{bn ? 'বিবরণ' : 'Summary'}</th>
                  <th scope="col" className="py-3 px-4 font-semibold text-right">{bn ? 'হ্যাশ অখণ্ডতা' : 'Hash Proof'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-xs font-mono">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[var(--surface-secondary)]/60 transition-colors">
                    <td className="py-3 px-4 text-center text-[var(--text-muted)] tabular-nums">
                      {ev.sequence}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-[var(--text-primary)] font-sans">
                        {new Date(ev.createdAtMs).toLocaleTimeString()}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate max-w-[130px]" title={ev.actorUid}>
                        {ev.actorUid}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[var(--accent-primary)] font-semibold">{ev.action}</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {ev.targetType}: {ev.targetId}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold border ${
                          ev.decision === 'ALLOW'
                            ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                            : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                        }`}
                      >
                        {ev.decision}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans text-[var(--text-secondary)] max-w-sm truncate" title={ev.summary}>
                      {ev.summary}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => copyHash(ev.entryHash)}
                        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer p-1 rounded hover:bg-[var(--surface-secondary)]"
                        title={ev.entryHash}
                      >
                        <span className="truncate max-w-[100px]">{ev.entryHash.slice(0, 12)}...</span>
                        {copiedHash === ev.entryHash ? <Check className="w-3 h-3 text-[var(--status-success)]" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

