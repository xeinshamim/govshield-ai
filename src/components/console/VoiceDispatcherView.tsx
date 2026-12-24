import React, { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Radio,
  Play,
  RefreshCw,
  CheckCircle2,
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
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  SeverityBadge,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Radio className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn
                ? 'এসওসি লাইভ ভয়েস এলার্ট ও অডিও ডিসপ্যাচার'
                : 'SOC Live Voice Alert & Audio Dispatcher'}
            </h2>
            <StatusBadge label={`LIVE QUEUE · ${tenantName}`} tone="nominal" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'সক্রিয় সিকিউরিটি অ্যালার্ট ও ইনসিডেন্ট থেকে সরাসরি ওয়েব-অডিও সাইরেন এবং TTS ঘোষণা ও WORM অডিট লগিং।'
              : 'Live Web Audio + SpeechSynthesis dispatch driven by verified tenant alerts and incidents with WORM audit logging.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void refreshData(tenantId)}
            disabled={loading}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAudioEnabled((p) => !p)}
            aria-pressed={isAudioEnabled}
            className={`inline-flex min-h-[36px] items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              isAudioEnabled
                ? 'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)]'
                : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-strong)]'
            }`}
          >
            {isAudioEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'অডিও সক্রিয়' : 'Audio Enabled'}</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'নিঃশব্দ' : 'Muted'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'অপারেটর ভয়েস ডিসপ্যাচ ও স্বীকৃতি' : 'Operator Voice Broadcast & Triage Workflow'}
        description={
          bn
            ? 'উচ্চ-অগ্রাধিকার অ্যালার্ট ও ইনসিডেন্ট সরাসরি স্পিচ সিন্থেসিসের মাধ্যমে ঘোষণা করুন এবং এক ক্লিকে TRIAGED অবস্থায় নিয়ে WORM অডিট লগ তৈরি করুন।'
            : 'Broadcast open tenant alerts and active incidents via Web Speech TTS + alert tone and transition acknowledged items into TRIAGED with immutable WORM audit proof.'
        }
        steps={
          bn
            ? ['অডিও মোড যাচাই', 'অ্যালার্ট ব্রডকাস্ট', 'ট্রিয়াজ স্বীকৃতি', 'WORM লগ যাচাই']
            : ['Check Audio Output', 'Broadcast Alert/Brief', 'Acknowledge -> TRIAGED', 'Verify WORM Log']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'ভয়েস ডিসপ্যাচার ত্রুটি' : 'Voice Dispatcher Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void refreshData(tenantId)}
        />
      )}

      {actionMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-xs text-[var(--status-success)] font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionMsg}</span>
        </div>
      )}

      {activeSpeech && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 bg-[var(--status-info-bg)] border border-[var(--status-info-border)] rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--status-info)]"
        >
          <span className="flex items-center gap-2 font-medium">
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {bn ? 'সম্প্রচারিত হচ্ছে:' : 'Broadcasting:'} &quot;{activeSpeech}&quot;
            </span>
          </span>
          <span className="font-mono text-[10px] font-semibold">
            {speechSupported ? 'WEB_SPEECH_TTS' : 'AUDIO_TONE_FALLBACK'}
          </span>
        </div>
      )}

      {/* Live Tenant Status Brief Trigger */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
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
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-[var(--status-success-bg)] border border-[var(--status-success-border)] px-3 py-1 text-[11px] font-semibold text-[var(--status-success)] hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>{bn ? 'সিস্টেম স্ট্যাটাস ব্রিফ' : 'Broadcast Live Status Brief'}</span>
          </button>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : alerts.length === 0 && incidents.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো সিকিউরিটি অ্যালার্ট বা ইনসিডেন্ট নেই' : 'No Active Alerts or Incidents'}
            description={
              bn
                ? 'এই টেন্যান্টে কোনো সিকিউরিটি অ্যালার্ট বা ইনসিডেন্ট এখনো নেই। SIEM ইনজেশন বা র‍্যাডার প্রোব চালিয়ে অ্যালার্ট তৈরি করুন।'
                : 'No security alerts or incidents in this tenant yet. Run OCSF SIEM ingestion or Threat Radar probe to populate live voice alerts.'
            }
            actionLabel={bn ? 'ফেজ ৩ SOC SIEM খুলুন' : 'Open Phase 3 SOC SIEM'}
            onAction={() => onNavigateTab('soc_siem')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {alerts.slice(0, 6).map((alert) => (
              <div
                key={alert.id}
                className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <SeverityBadge level={alert.severity} bn={bn} />
                  <span className="text-[var(--text-secondary)]">
                    {alert.status} · {alert.mitreTechnique}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {bn && alert.titleBn ? alert.titleBn : alert.titleEn}
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  {alert.targetAsset}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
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
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>{bn ? 'ঘোষণা করুন' : 'Broadcast Alert'}</span>
                  </button>
                  {alert.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() => void handleAcknowledgeAlert(alert)}
                      className="min-h-[32px] rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--status-success)] hover:opacity-90 cursor-pointer"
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
                className="p-3.5 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] space-y-2"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-[var(--status-danger)] font-bold flex items-center gap-1">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" /> INCIDENT · {inc.priority}
                  </span>
                  <span className="text-[var(--text-secondary)]">{inc.status}</span>
                </div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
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
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[var(--status-danger)] hover:opacity-90 px-3 py-1 text-[11px] font-semibold text-[var(--status-danger-fg)] cursor-pointer disabled:opacity-50"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>{bn ? 'ইনসিডেন্ট ঘোষণা' : 'Broadcast Incident'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real WORM Audit Voice Log */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] pb-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <span>{bn ? 'WORM অডিও ডিসপ্যাচ ও স্বীকৃতি লগ' : 'WORM Verified Voice Dispatch & Ack History'}</span>
          <span className="text-[11px] text-[var(--status-success)] font-mono font-semibold">
            {dispatchAudit.length} {bn ? 'টি এন্ট্রি' : 'entries'}
          </span>
        </div>

        {dispatchAudit.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো ভয়েস ডিসপ্যাচ রেকর্ড নেই' : 'No Voice Dispatches Logged Yet'}
            description={
              bn
                ? 'এখনো কোনো ভয়েস ব্রডকাস্ট রেকর্ড করা হয়নি।'
                : 'No voice broadcasts recorded in the WORM ledger yet.'
            }
          />
        ) : (
          <div className="space-y-2">
            {dispatchAudit.map((evt) => (
              <div
                key={evt.id}
                className="p-3 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="text-[var(--accent-primary)] font-semibold">#{evt.sequence}</span>
                    <span className="text-[var(--text-muted)]">{new Date(evt.createdAtMs).toISOString()}</span>
                    <StatusBadge label={evt.action} tone="nominal" />
                  </div>
                  <div className="text-[var(--text-primary)]">{evt.summary}</div>
                </div>
                <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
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

