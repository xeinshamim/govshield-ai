import React, { useEffect, useState } from 'react';
import {
  Activity,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Download,
  RefreshCw,
  Copy,
  Check,
  Lock,
  Layers,
  ArrowRight,
} from 'lucide-react';
import {
  AuditEventRecord,
  AuditVerifyResult,
  DEFAULT_PILOT_TENANT_ID,
  listAuditEvents,
  verifyTenantAuditChain,
} from '../../lib/foundationStore';
import { useWorkspace } from '../../context/WorkspaceContext';

interface UnifiedPlatformLogsPanelProps {
  locale?: 'bn' | 'en';
}

export const UnifiedPlatformLogsPanel: React.FC<UnifiedPlatformLogsPanelProps> = ({ locale = 'bn' }) => {
  const bn = locale === 'bn';
  const { user } = useWorkspace();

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
    const loadEvents = async () => {
      try {
        const records = await listAuditEvents(DEFAULT_PILOT_TENANT_ID);
        if (active) {
          setEvents(records);
          setLoading(false);
        }
      } catch (err) {
        console.warn('Audit events load note:', err);
        if (active) setLoading(false);
      }
    };
    void loadEvents();

    return () => {
      active = false;
    };
  }, []);

  const handleVerifyChain = async () => {
    setVerifying(true);
    setVerifyError(null);
    try {
      const res = await verifyTenantAuditChain(DEFAULT_PILOT_TENANT_ID, events);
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <Activity className="w-4 h-4" />
            <span>Z4-OBSERVABILITY · IMMUTABLE AUDIT LOGS</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">
            {bn ? 'ইউনিফাইড প্ল্যাটফর্ম ও WORM অডিট লেজার' : 'Unified Platform Logs & Immutable WORM Ledger'}
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'SHA-256 মারকেল চেইনের মাধ্যমে সমস্ত প্রশাসনিক অ্যাকশন ও সিকিউরিটি ইভেন্টের ট্যাম্পার-প্রুফ অডিট ট্র্যাক করুন।'
              : 'Tamper-evident audit trail backed by a SHA-256 cryptographic Merkle chain for national accountability.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={verifying}
            onClick={handleVerifyChain}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500/50 hover:text-white transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            {verifying ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" /> : <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />}
            {bn ? 'মারকেল চেইন যাচাই করুন' : 'Verify Merkle Chain'}
          </button>
          <button
            type="button"
            onClick={exportLogs}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            <Download className="w-3.5 h-3.5" />
            {bn ? 'লগ এক্সপোর্ট (JSON)' : 'Export Logs'}
          </button>
        </div>
      </div>

      {/* Merkle Chain Verification Banner */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-200">
                {bn ? 'WORM অপরিবর্তনযোগ্য অডিট অখণ্ডতা' : 'Immutable WORM Ledger State'}
              </div>
              <div
                className={`text-[11px] font-mono ${
                  verifyError || verifyReport?.status === 'TAMPER_DETECTED'
                    ? 'text-rose-400'
                    : verifyReport?.status === 'VERIFIED'
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                }`}
              >
                {verifyError
                  ? `UNVERIFIED — ${verifyError}`
                  : verifyReport?.status === 'TAMPER_DETECTED'
                    ? (bn ? 'সতর্কতা: চেইন অখণ্ডতা লঙ্ঘন সনাক্ত হয়েছে!' : 'CRITICAL: Hash mismatch detected!')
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

          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span>{events.length} {bn ? 'টি ইভেন্ট সিল্ড' : 'events sealed'}</span>
            <span>·</span>
            <span>{bn ? 'জেনেটিক্স হ্যাশ: 0x00...00' : 'Genesis: 0x00...00'}</span>
          </div>
        </div>

        {events.length > 0 && (
          <div className="p-2.5 rounded bg-[#0B1120] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-2 truncate">
              <span className="text-slate-500">{bn ? 'সর্বশেষ হেড হ্যাশ:' : 'Head Hash:'}</span>
              <span className="text-cyan-300 truncate max-w-[280px] sm:max-w-md">
                {events[0]?.entryHash || 'Genesis'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyHash(events[0]?.entryHash || '')}
              className="text-[11px] text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>{copiedHash === events[0]?.entryHash ? (bn ? 'কপি হয়েছে' : 'Copied') : (bn ? 'কপি' : 'Copy')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md shrink-0">
          {(['ALL', 'ALLOW', 'DENY'] as const).map((dec) => (
            <button
              key={dec}
              type="button"
              onClick={() => setDecisionFilter(dec)}
              className={`min-h-[34px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                decisionFilter === dec
                  ? dec === 'DENY'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-[#162033] text-slate-100 border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {dec === 'ALL' ? (bn ? 'সব সিদ্ধান্ত' : 'All Decisions') : dec}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bn ? 'অ্যাকশন, অ্যাক্টর বা টার্গেট খুঁজুন...' : 'Filter action, actor, target...'}
            className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400 space-y-2">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-cyan-400" />
            <p>{bn ? 'অডিট লেজার লোড হচ্ছে...' : 'Loading immutable audit ledger...'}</p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {bn ? 'কোনো অডিট ইভেন্ট মেলেনি।' : 'No audit records match the current filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                  <th className="py-3 px-4 font-semibold w-16 text-center">#</th>
                  <th className="py-3 px-4 font-semibold w-40">{bn ? 'সময় ও অভিনেতা' : 'Time & Actor'}</th>
                  <th className="py-3 px-4 font-semibold">{bn ? 'অ্যাকশন ও লক্ষ্য' : 'Action & Target'}</th>
                  <th className="py-3 px-3 font-semibold text-center w-24">{bn ? 'সিদ্ধান্ত' : 'Decision'}</th>
                  <th className="py-3 px-4 font-semibold">{bn ? 'বিবরণ' : 'Summary'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{bn ? 'হ্যাশ অখণ্ডতা' : 'Hash Proof'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-xs font-mono">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#162033]/50 transition-colors">
                    <td className="py-3 px-4 text-center text-slate-400 tabular-nums">
                      {ev.sequence}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-300 font-sans">
                        {new Date(ev.createdAtMs).toLocaleTimeString()}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[130px]" title={ev.actorUid}>
                        {ev.actorUid}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-cyan-300 font-semibold">{ev.action}</div>
                      <div className="text-[11px] text-slate-400">
                        {ev.targetType}: {ev.targetId}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          ev.decision === 'ALLOW'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {ev.decision}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-300 max-w-sm truncate" title={ev.summary}>
                      {ev.summary}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => copyHash(ev.entryHash)}
                        className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-cyan-300 cursor-pointer p-1 rounded hover:bg-slate-800"
                        title={ev.entryHash}
                      >
                        <span className="truncate max-w-[100px]">{ev.entryHash.slice(0, 12)}...</span>
                        {copiedHash === ev.entryHash ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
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
