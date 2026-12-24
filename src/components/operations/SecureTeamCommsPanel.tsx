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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--accent-primary)] mb-1">
            <Radio className="w-4 h-4" />
            <span>Z4-INCIDENT-RESPONSE · SECURE SITUATION ROOM</span>
            {commsMeta && (
              <span className="px-2 py-0.5 rounded bg-[var(--accent-subtle)] border border-[var(--accent-primary)]/40 text-[var(--accent-primary)] text-[10px]">
                BULLETINS: {commsMeta.provenance} · {commsMeta.source} · {commsMeta.environment}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {bn ? 'সিকিউর ওয়ার-রুম, ট্যাকটিক্যাল বুলেটিন ও অন-কল টিম' : 'Secure Situation Room, Tactical Bulletins & On-Call'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'সার্ভার-নিয়ন্ত্রিত ট্যাকটিক্যাল বুলেটিন ব্রডকাস্ট, অডিটেবল স্বীকৃতি এবং ডিউটি রোস্টার পরিচালনা করুন।'
              : 'Server-backed tactical bulletins with authenticated acknowledgments and explicitly labeled fixture rosters.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-secondary)] bg-[var(--surface)] px-3.5 py-2 rounded-md border border-[var(--border-subtle)]">
          <div className="w-2 h-2 rounded-full bg-[var(--status-success)]" />
          <span>{commsMeta ? `Synced ${new Date(commsMeta.fetchedAtIso).toLocaleTimeString()}` : 'Auth Required'}</span>
        </div>
      </div>

      {errorBanner && (
        <div className="p-4 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] flex items-start gap-3 text-xs text-[var(--status-danger)]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 leading-relaxed">{errorBanner}</div>
        </div>
      )}

      {/* On-Call Duty Roster Strip */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Users className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>{bn ? 'অন-কল কমান্ডার ও রোস্টার' : 'On-Call Incident Commanders'}</span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning)]">
            UNCONNECTED — {bn ? 'এন্টারপ্রাইজ ডিরেক্টরি / পেজার ফিড সংযুক্ত নয়' : 'Connect enterprise directory / Pager feed'}
          </span>
        </div>

        {onCall.length === 0 ? (
          <div className="text-xs font-mono text-[var(--text-muted)] py-3">
            {bn
              ? 'লাইভ অন-কল রোস্টার ডিরেক্টরি সংযুক্ত নয়।'
              : 'No live on-call roster directory configured.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {onCall.map((member) => (
              <div
                key={member.id}
                className="p-3.5 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-subtle)] space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[var(--accent-primary)]">
                    {bn ? member.roleTitleBn : member.roleTitleEn}
                  </span>
                  <span className="text-[9px] font-mono text-[var(--status-warning)] px-1.5 py-0.5 rounded bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)]">
                    {member.provenance}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">{member.officerName}</div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">{member.agencyOrUnit}</div>
                <div className="pt-1 flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] border-t border-[var(--border-subtle)]">
                  <span>{member.shiftHours}</span>
                  <span className="text-[var(--text-secondary)]">{member.contactSecure}</span>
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
          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Flame className="w-4 h-4 text-[var(--status-danger)]" />
                <span>{bn ? 'ইনসিডেন্ট ওয়ার-রুম' : 'Incident War-Rooms'}</span>
              </div>
              <span className="text-[10px] font-mono text-[var(--status-warning)] bg-[var(--status-warning-bg)] px-2 py-0.5 rounded border border-[var(--status-warning-border)]">
                NO LIVE FEED
              </span>
            </div>

            {dispatches.length === 0 ? (
              <div className="text-xs font-mono text-[var(--text-muted)] py-4">
                {bn
                  ? 'লাইভ ওয়ার-রুম ডিসপ্যাচ ফিড সংযুক্ত নয়।'
                  : 'No live war-room dispatch feed connected.'}
              </div>
            ) : (
              <div className="space-y-3">
                {dispatches.map((disp) => {
                  const isActive = disp.status === 'ACTIVE_WAR_ROOM';
                  const isSelected = activeWarRoomId === disp.id;
                  return (
                    <button
                      key={disp.id}
                      type="button"
                      onClick={() => setActiveWarRoomId(isSelected ? null : disp.id)}
                      aria-expanded={isSelected}
                      className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer space-y-2 focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none ${
                        isSelected
                          ? 'bg-[var(--status-danger-bg)] border-[var(--status-danger-border)]'
                          : isActive
                            ? 'bg-[var(--surface-secondary)] border-[var(--status-danger-border)]/60 hover:border-[var(--status-danger-border)]'
                            : 'bg-[var(--surface-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[var(--status-danger)]">{disp.code}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]">
                          {disp.provenance} · {disp.status}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                        {bn ? disp.titleBn : disp.titleEn}
                      </div>

                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)] font-mono pt-1">
                        <span>{disp.affectedSector}</span>
                        <span>{disp.participantsCount} {bn ? 'জন কমান্ডার' : 'in bridge'}</span>
                      </div>

                      {isSelected && (
                        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                          <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            <span className="text-[var(--text-muted)] font-mono">{bn ? 'কমান্ডার:' : 'Lead:'}</span>{' '}
                            {disp.leadCommander}
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Tactical Bulletins & Direct Broadcast (7 Cols) */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>{bn ? 'ট্যাকটিক্যাল বুলেটিন সম্প্রচার' : 'Publish Server-Backed Tactical Advisory'}</span>
              </div>
              <span className="text-[11px] font-mono text-[var(--status-success)]">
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
                  aria-label={bn ? 'বুলেটিনের শিরোনাম' : 'Advisory headline'}
                  className="sm:col-span-2 min-h-[38px] px-3 py-1.5 text-xs bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as TacticalBulletin['priority'])}
                  aria-label={bn ? 'অগ্রাধিকার' : 'Priority'}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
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
                aria-label={bn ? 'অপারেশনাল দিকনির্দেশনা' : 'Operational guidance'}
                className="w-full p-2.5 text-xs bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] leading-relaxed"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={posting}
                  className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none"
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
              <div className="p-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] text-center text-xs font-mono text-[var(--text-muted)]">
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
                    className={`p-4 rounded-lg border bg-[var(--surface)] space-y-2 ${
                      isP1 ? 'border-[var(--status-danger-border)]' : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                            isP1
                              ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                              : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]'
                          }`}
                        >
                          {bulletin.priority}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                          {bulletin.provenance} · {bulletin.environment}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {new Date(bulletin.createdAtIso).toLocaleString()}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                      {bn ? bulletin.titleBn : bulletin.titleEn}
                    </h3>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {bn ? bulletin.messageBn : bulletin.messageEn}
                    </p>

                    <div className="pt-2 flex items-center justify-between text-xs text-[var(--text-muted)] border-t border-[var(--border-subtle)]">
                      <span className="text-[11px] font-mono">
                        {bulletin.authorOfficer} ({bulletin.department})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(bulletin.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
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

