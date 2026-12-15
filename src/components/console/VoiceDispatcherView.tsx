import React, { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Radio,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import {
  appendAuditEvent,
  AuditEventRecord,
  listAuditEvents,
} from '../../lib/foundationStore';
import {
  listSecurityAlerts,
  listSecurityIncidents,
  SecurityAlertRecord,
  SecurityIncidentRecord,
  transitionSecurityAlert,
} from '../../lib/siemStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const VoiceDispatcherView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSpeech, setActiveSpeech] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [alerts, setAlerts] = useState<SecurityAlertRecord[]>([]);
  const [incidents, setIncidents] = useState<SecurityIncidentRecord[]>([]);
  const [dispatchAudit, setDispatchAudit] = useState<AuditEventRecord[]>([]);

  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const refreshData = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [alertList, incList, auditList] = await Promise.all([
        listSecurityAlerts(tid),
        listSecurityIncidents(tid),
        listAuditEvents(tid),
      ]);
      setAlerts(alertList);
      setIncidents(incList);
      setDispatchAudit(
        auditList
          .filter((e) => e.action === 'soc.voice_dispatched' || e.action === 'siem.alert_transitioned')
          .reverse()
          .slice(0, 15),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load SOC voice queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!tenantId) return;
    void refreshData(tenantId);
  }, [tenantId]);

  const playAlertTone = () => {
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      const audioCtx = new AudioCtor();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1180, audioCtx.currentTime + 0.25);
      osc.frequency.exponentialRampToValueAtTime(760, audioCtx.currentTime + 0.5);
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.55);
    } catch {
      // Browser audio context may require prior gesture
    }
  };

  const broadcastAndAudit = async (input: {
    targetType: 'security_alert' | 'security_incident' | 'system_status';
    targetId: string;
    textBn: string;
    textEn: string;
  }) => {
    setErrorMsg(null);
    setActionMsg(null);
    const spokenText = bn ? input.textBn : input.textEn;

    if (isAudioEnabled) {
      setIsPlaying(true);
      setActiveSpeech(spokenText);
      playAlertTone();

      if (speechSupported) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = bn ? 'bn-BD' : 'en-US';
        utterance.rate = 1.0;
        utterance.onend = () => {
          setIsPlaying(false);
          setActiveSpeech(null);
        };
        utterance.onerror = () => {
          setIsPlaying(false);
          setActiveSpeech(null);
        };
        window.speechSynthesis.speak(utterance);
      } else {
        setTimeout(() => {
          setIsPlaying(false);
          setActiveSpeech(null);
        }, 1800);
      }
    }

    try {
      await appendAuditEvent({
        tenantId,
        actorRole,
        action: 'soc.voice_dispatched',
        targetType: input.targetType,
        targetId: input.targetId,
        decision: 'ALLOW',
        summary: `SOC Voice Broadcast (${isAudioEnabled ? 'AUDIO_ON' : 'SILENT_LOG'}): ${input.textEn}`.slice(0, 390),
      });
      setActionMsg(
        bn
          ? 'ভয়েস ব্রডকাস্ট WORM অডিট লেজারে রেকর্ড হয়েছে।'
          : 'Voice dispatch recorded in tenant WORM audit ledger.',
      );
      await refreshData(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log voice dispatch.');
    }
  };

  const handleAcknowledgeAlert = async (alert: SecurityAlertRecord) => {
    if (alert.status !== 'OPEN') return;
    setErrorMsg(null);
    try {
      await transitionSecurityAlert({
        tenantId,
        alert,
        nextStatus: 'TRIAGED',
        triageNotes: 'Acknowledged via SOC Live Voice Dispatcher.',
        assignToSelf: true,
        actorRole,
      });
      setActionMsg(bn ? 'অ্যালার্ট TRIAGED হিসেবে চিহ্নিত হয়েছে।' : 'Alert acknowledged and transitioned to TRIAGED.');
      await refreshData(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to acknowledge alert.');
    }
  };

  if (!tenantId) {
    return <LiveTenantEmptyState bn={bn} onOpenFoundation={() => onNavigateTab('foundation')} />;
  }

  const openAlerts = alerts.filter((a) => a.status === 'OPEN' || a.status === 'ESCALATED');
  const criticalCount = openAlerts.filter((a) => a.severity === 'CRITICAL').length;
  const activeIncidents = incidents.filter((i) => i.status !== 'CLOSED');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn
                ? 'এসওসি লাইভ ভয়েস এলার্ট ও অডিও ডিসপ্যাচার'
                : 'SOC Live Voice Alert & Audio Dispatcher'}
            </h2>
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-mono text-emerald-300 border border-emerald-500/30">
              LIVE QUEUE · {tenantName}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'সক্রিয় সিকিউরিটি অ্যালার্ট ও ইনসিডেন্ট থেকে সরাসরি ওয়েব-অডিও সাইরেন এবং TTS ঘোষণা ও WORM অডিট লগিং।'
              : 'Live Web Audio + SpeechSynthesis dispatch driven by verified tenant alerts and incidents with WORM audit logging.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshData(tenantId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAudioEnabled((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
              isAudioEnabled
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-[#111827] text-slate-400 border border-slate-700'
            }`}
          >
            {isAudioEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                <span>{bn ? 'অডিও সক্রিয়' : 'Audio Enabled'}</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                <span>{bn ? 'নিঃশব্দ' : 'Muted'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/20 px-4 py-2.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {actionMsg && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {activeSpeech && (
        <div className="p-3 bg-cyan-950/20 border border-cyan-500/40 rounded-md flex items-center justify-between text-xs text-cyan-300">
          <span className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span>{bn ? 'সম্প্রচারিত হচ্ছে:' : 'Broadcasting:'} &quot;{activeSpeech}&quot;</span>
          </span>
          <span className="font-mono text-[10px]">
            {speechSupported ? 'WEB_SPEECH_TTS' : 'AUDIO_TONE_FALLBACK'}
          </span>
        </div>
      )}

      {/* Live Tenant Status Brief Trigger */}
      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
            {bn ? 'টেন্যান্ট-ভিত্তিক লাইভ ভয়েস অ্যালার্ট কিউ' : 'Live Tenant Alert & Incident Broadcast Queue'}
          </span>
          <button
            type="button"
            disabled={isPlaying}
            onClick={() =>
              void broadcastAndAudit({
                targetType: 'system_status',
                targetId: tenantId,
                textBn: `টেন্যান্ট ${tenantName}: মোট ${openAlerts.length}টি সক্রিয় অ্যালার্ট, ${criticalCount}টি ক্রিটিক্যাল এবং ${activeIncidents.length}টি চলমান ইনসিডেন্ট রয়েছে।`,
                textEn: `Tenant ${tenantName} status brief: ${openAlerts.length} open alerts (${criticalCount} critical) and ${activeIncidents.length} active incidents.`,
              })
            }
            className="inline-flex items-center gap-1.5 rounded bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
          >
            <Play className="h-3 w-3" />
            <span>{bn ? 'সিস্টেম স্ট্যাটাস ব্রিফ' : 'Broadcast Live Status Brief'}</span>
          </button>
        </div>

        {alerts.length === 0 && incidents.length === 0 ? (
          <div className="rounded border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400 space-y-2">
            <div>
              {bn
                ? 'এই টেন্যান্টে কোনো সিকিউরিটি অ্যালার্ট বা ইনসিডেন্ট এখনো নেই। SIEM ইনজেশন বা র‍্যাডার প্রোব চালিয়ে অ্যালার্ট তৈরি করুন।'
                : 'No security alerts or incidents in this tenant yet. Run OCSF SIEM ingestion or Threat Radar probe to populate live voice alerts.'}
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('soc_siem')}
              className="rounded border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-[11px] font-mono text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
            >
              {bn ? 'ফেজ ৩ SOC SIEM খুলুন' : 'Open Phase 3 SOC SIEM'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {alerts.slice(0, 6).map((alert) => (
              <div
                key={alert.id}
                className="p-3.5 rounded-lg border border-slate-800 bg-[#090E1A] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      alert.severity === 'CRITICAL'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {alert.severity}
                  </span>
                  <span className="text-slate-400">
                    {alert.status} · {alert.mitreTechnique}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-100">
                  {bn && alert.titleBn ? alert.titleBn : alert.titleEn}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {alert.targetAsset}
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    disabled={isPlaying}
                    onClick={() =>
                      void broadcastAndAudit({
                        targetType: 'security_alert',
                        targetId: alert.id,
                        textBn: `${alert.severity} অ্যালার্ট: ${alert.titleBn || alert.titleEn}। লক্ষ্যবস্তু ${alert.targetAsset}।`,
                        textEn: `${alert.severity} security alert: ${alert.titleEn} targeting ${alert.targetAsset}. MITRE ${alert.mitreTechnique}.`,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded bg-cyan-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                    <span>{bn ? 'ঘোষণা করুন' : 'Broadcast Alert'}</span>
                  </button>
                  {alert.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() => void handleAcknowledgeAlert(alert)}
                      className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      {bn ? 'স্বীকার করুন (Triage)' : 'Acknowledge -> TRIAGED'}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {incidents.slice(0, 4).map((inc) => (
              <div
                key={inc.id}
                className="p-3.5 rounded-lg border border-rose-500/30 bg-rose-950/10 space-y-2"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-rose-300 font-bold flex items-center gap-1">
                    <ShieldAlert className="h-3 w-3" /> INCIDENT · {inc.priority}
                  </span>
                  <span className="text-slate-400">{inc.status}</span>
                </div>
                <div className="text-xs font-semibold text-slate-100">
                  {bn && inc.titleBn ? inc.titleBn : inc.titleEn}
                </div>
                <button
                  type="button"
                  disabled={isPlaying}
                  onClick={() =>
                    void broadcastAndAudit({
                      targetType: 'security_incident',
                      targetId: inc.id,
                      textBn: `সক্রিয় ইনসিডেন্ট ${inc.priority}: ${inc.titleBn || inc.titleEn}। অবস্থা ${inc.status}।`,
                      textEn: `Active incident ${inc.priority}: ${inc.titleEn}. Current status ${inc.status}.`,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-rose-400 cursor-pointer"
                >
                  <Play className="h-3 w-3" />
                  <span>{bn ? 'ইনসিডেন্ট ঘোষণা' : 'Broadcast Incident'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real WORM Audit Voice Log */}
      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-5 space-y-3">
        <div className="text-xs font-mono uppercase tracking-wider text-slate-300 pb-2 border-b border-slate-800 flex items-center justify-between">
          <span>{bn ? 'WORM অডিও ডিসপ্যাচ ও স্বীকৃতি লগ' : 'WORM Verified Voice Dispatch & Ack History'}</span>
          <span className="text-[11px] text-emerald-400 font-normal">
            {dispatchAudit.length} {bn ? 'টি এন্ট্রি' : 'entries'}
          </span>
        </div>

        {dispatchAudit.length === 0 ? (
          <div className="text-xs text-slate-400 py-3">
            {bn ? 'এখনো কোনো ভয়েস ব্রডকাস্ট রেকর্ড করা হয়নি।' : 'No voice broadcasts recorded in the WORM ledger yet.'}
          </div>
        ) : (
          <div className="space-y-2">
            {dispatchAudit.map((evt) => (
              <div
                key={evt.id}
                className="p-3 rounded bg-[#090E1A] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-cyan-400">#{evt.sequence}</span>
                    <span className="text-slate-400">{new Date(evt.createdAtMs).toISOString()}</span>
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                      {evt.action}
                    </span>
                  </div>
                  <div className="text-slate-200">{evt.summary}</div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  sha256:{evt.entryHash.slice(0, 12)}…
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
