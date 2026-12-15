import React, { useCallback, useEffect, useState } from 'react';
import {
  Radio,
  Users,
  Bell,
  Send,
  CheckCircle2,
  Flame,
  ShieldAlert,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { DEFAULT_PILOT_TENANT_ID, RecordProvenance } from '../../lib/foundationStore';
import {
  acknowledgeServerBulletin,
  createServerBulletin,
  DEMO_DISPATCHES,
  DEMO_ON_CALL,
  fetchOperationsBulletins,
  IncidentDispatch,
  IS_PRODUCTION_BUILD,
  OnCallMember,
  TacticalBulletin,
} from '../../lib/operationsStore';

interface SecureTeamCommsPanelProps {
  locale?: 'bn' | 'en';
}

export const SecureTeamCommsPanel: React.FC<SecureTeamCommsPanelProps> = ({ locale = 'bn' }) => {
  const bn = locale === 'bn';

  const [bulletins, setBulletins] = useState<TacticalBulletin[]>([]);
  const [dispatches] = useState<IncidentDispatch[]>(DEMO_DISPATCHES);
  const [onCall] = useState<OnCallMember[]>(DEMO_ON_CALL);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [commsMeta, setCommsMeta] = useState<{
    provenance: RecordProvenance;
    source: string;
    environment: string;
    fetchedAtIso: string;
  } | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newPriority, setNewPriority] = useState<TacticalBulletin['priority']>('P2_HIGH');
  const [posting, setPosting] = useState(false);
  const [activeWarRoomId, setActiveWarRoomId] = useState<string | null>(null);

  const loadBulletins = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const data = await fetchOperationsBulletins(DEFAULT_PILOT_TENANT_ID);
      setBulletins(data.bulletins);
      setCommsMeta({
        provenance: data.provenance,
        source: data.source,
        environment: data.environment,
        fetchedAtIso: data.fetchedAtIso,
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load tactical bulletins.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u && u.emailVerified) {
        void loadBulletins();
      } else {
        setBulletins([]);
        setLoading(false);
      }
    });
    return () => unsub();
  }, [loadBulletins]);

  const handlePostBulletin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newMessage.trim()) return;

    setPosting(true);
    setErrorBanner(null);
    try {
      const res = await createServerBulletin({
        tenantId: DEFAULT_PILOT_TENANT_ID,
        priority: newPriority,
        title: newTitle.trim(),
        message: newMessage.trim(),
      });
      setBulletins((prev) => [res.bulletin, ...prev]);
      setNewTitle('');
      setNewMessage('');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to publish bulletin.');
    } finally {
      setPosting(false);
    }
  };

  const handleAcknowledge = async (id: string) => {
    setErrorBanner(null);
    try {
      const res = await acknowledgeServerBulletin(id, DEFAULT_PILOT_TENANT_ID);
      setBulletins((prev) => prev.map((b) => (b.id === id ? res.bulletin : b)));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to acknowledge bulletin.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <Radio className="w-4 h-4" />
            <span>Z4-INCIDENT-RESPONSE · SECURE SITUATION ROOM</span>
            {commsMeta && (
              <span className="px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-700/40 text-cyan-300 text-[10px]">
                BULLETINS: {commsMeta.provenance} · {commsMeta.source} · {commsMeta.environment}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-slate-100">
            {bn ? 'সিকিউর ওয়ার-রুম, ট্যাকটিক্যাল বুলেটিন ও অন-কল টিম' : 'Secure Situation Room, Tactical Bulletins & On-Call'}
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'সার্ভার-নিয়ন্ত্রিত ট্যাকটিক্যাল বুলেটিন ব্রডকাস্ট, অডিটেবল স্বীকৃতি এবং ডিউটি রোস্টার পরিচালনা করুন।'
              : 'Server-backed tactical bulletins with authenticated acknowledgments and explicitly labeled fixture rosters.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-300 bg-[#111827] px-3.5 py-2 rounded-md border border-slate-800">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{commsMeta ? `Synced ${new Date(commsMeta.fetchedAtIso).toLocaleTimeString()}` : 'Auth Required'}</span>
        </div>
      </div>

      {errorBanner && (
        <div className="p-4 rounded-lg bg-rose-950/40 border border-rose-500/40 flex items-start gap-3 text-xs text-rose-200">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 leading-relaxed">{errorBanner}</div>
        </div>
      )}

      {/* On-Call Duty Roster Strip (Explicitly Marked DEMO Fixture unless Live Directory Connected) */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Users className="w-4 h-4 text-cyan-400" />
            <span>{bn ? 'অন-কল কমান্ডার ও রোস্টার' : 'On-Call Incident Commanders'}</span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 border border-amber-700/40 text-amber-300">
            {IS_PRODUCTION_BUILD
              ? 'UNCONNECTED — Connect enterprise directory / Pager feed'
              : 'PROVENANCE: DEMO FIXTURE (Disabled in Production Builds)'}
          </span>
        </div>

        {onCall.length === 0 ? (
          <div className="text-xs font-mono text-slate-400 py-3">
            No live on-call roster directory configured in production environment.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {onCall.map((member) => (
              <div
                key={member.id}
                className="p-3.5 rounded-md bg-[#0B1120] border border-slate-800/80 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-cyan-400">
                    {bn ? member.roleTitleBn : member.roleTitleEn}
                  </span>
                  <span className="text-[9px] font-mono text-amber-300 px-1.5 py-0.5 rounded bg-amber-950/50 border border-amber-800/40">
                    {member.provenance}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-100">{member.officerName}</div>
                <div className="text-[11px] text-slate-400 truncate">{member.agencyOrUnit}</div>
                <div className="pt-1 flex items-center justify-between text-[10px] font-mono text-slate-500 border-t border-slate-800/60">
                  <span>{member.shiftHours}</span>
                  <span className="text-slate-400">{member.contactSecure}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Split: Left Dispatches / Right Bulletins */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Incident War-Rooms (5 Cols) */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Flame className="w-4 h-4 text-rose-400" />
                <span>{bn ? 'ইনসিডেন্ট ওয়ার-রুম' : 'Incident War-Rooms'}</span>
              </div>
              <span className="text-[10px] font-mono text-amber-300 bg-amber-950/50 px-2 py-0.5 rounded border border-amber-700/40">
                {IS_PRODUCTION_BUILD ? 'NO LIVE FEED' : 'DEMO SCENARIO'}
              </span>
            </div>

            {dispatches.length === 0 ? (
              <div className="text-xs font-mono text-slate-400 py-4">
                No live war-room dispatch feed connected in production.
              </div>
            ) : (
              <div className="space-y-3">
                {dispatches.map((disp) => {
                  const isActive = disp.status === 'ACTIVE_WAR_ROOM';
                  const isSelected = activeWarRoomId === disp.id;
                  return (
                    <div
                      key={disp.id}
                      onClick={() => setActiveWarRoomId(disp.id)}
                      className={`p-4 rounded-lg border transition-colors cursor-pointer space-y-2 ${
                        isSelected
                          ? 'bg-rose-950/20 border-rose-500/60'
                          : isActive
                            ? 'bg-[#0B1120] border-rose-900/40 hover:border-rose-500/40'
                            : 'bg-[#0B1120] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-rose-400">{disp.code}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-700/40">
                          {disp.provenance} · {disp.status}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-slate-100 leading-snug">
                        {bn ? disp.titleBn : disp.titleEn}
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-400 font-mono pt-1">
                        <span>{disp.affectedSector}</span>
                        <span>{disp.participantsCount} {bn ? 'জন কমান্ডার' : 'in bridge'}</span>
                      </div>

                      {isSelected && (
                        <div className="pt-2 border-t border-slate-800 space-y-2">
                          <div className="text-xs text-slate-300 leading-relaxed">
                            <span className="text-slate-400 font-mono">{bn ? 'কমান্ডার:' : 'Lead:'}</span>{' '}
                            {disp.leadCommander}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Tactical Bulletins & Direct Broadcast (7 Cols) */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Bell className="w-4 h-4 text-cyan-400" />
                <span>{bn ? 'ট্যাকটিক্যাল বুলেটিন সম্প্রচার' : 'Publish Server-Backed Tactical Advisory'}</span>
              </div>
              <span className="text-[11px] font-mono text-emerald-400">
                REAL · TENANT-SCOPED API
              </span>
            </div>

            <form onSubmit={handlePostBulletin} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  minLength={4}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={bn ? 'বুলেটিনের শিরোনাম লিখুন...' : 'Advisory headline...'}
                  className="sm:col-span-2 min-h-[38px] px-3 py-1.5 text-xs bg-[#0B1120] border border-slate-800 rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as TacticalBulletin['priority'])}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="P1_CRITICAL">P1 - CRITICAL THREAT</option>
                  <option value="P2_HIGH">P2 - HIGH PRIORITY</option>
                  <option value="P3_NORMAL">P3 - ROUTINE ADVISORY</option>
                </select>
              </div>

              <textarea
                rows={2}
                required
                minLength={8}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={bn ? 'অপারেশনাল দিকনির্দেশনা ও নির্দেশাবলি লিখুন...' : 'Operational guidance and mitigation instructions...'}
                className="w-full p-2.5 text-xs bg-[#0B1120] border border-slate-800 rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 leading-relaxed"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={posting}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {posting
                      ? bn
                        ? 'প্রেরণ হচ্ছে...'
                        : 'Publishing...'
                      : bn
                        ? 'সার্ভারে প্রকাশ করুন'
                        : 'Publish Advisory'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-3">
            {bulletins.length === 0 ? (
              <div className="p-6 rounded-lg border border-slate-800 bg-[#111827] text-center text-xs font-mono text-slate-400">
                {loading
                  ? 'Loading authoritative tenant bulletins...'
                  : bn
                    ? 'এই টেন্যান্টে এখনো কোনো সার্ভার-প্রকাশিত বুলেটিন নেই।'
                    : 'No server-published tactical bulletins for this tenant yet.'}
              </div>
            ) : (
              bulletins.map((bulletin) => {
                const isP1 = bulletin.priority === 'P1_CRITICAL';
                return (
                  <div
                    key={bulletin.id}
                    className={`p-4 rounded-lg border bg-[#111827] space-y-2 ${
                      isP1 ? 'border-rose-500/50' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                            isP1
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          }`}
                        >
                          {bulletin.priority}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-700/40">
                          {bulletin.provenance} · {bulletin.environment}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">
                        {new Date(bulletin.createdAtIso).toLocaleString()}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      {bn ? bulletin.titleBn : bulletin.titleEn}
                    </h3>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {bn ? bulletin.messageBn : bulletin.messageEn}
                    </p>

                    <div className="pt-2 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800">
                      <span className="text-[11px] font-mono">
                        {bulletin.authorOfficer} ({bulletin.department})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(bulletin.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {bn
                            ? `গৃহীত (${bulletin.acknowledgedCount})`
                            : `Acknowledged (${bulletin.acknowledgedCount})`}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
