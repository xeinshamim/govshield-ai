import React from 'react';
import { Activity, ArrowUpRight, Filter } from 'lucide-react';
import { SecurityAlertRecord } from '../../lib/siemStore';
import {
  ALERT_STATUS_VALUES,
  AlertStatus,
  ALLOWED_ALERT_TRANSITIONS,
  INCIDENT_PRIORITY_VALUES,
  IncidentPriority,
  SIEM_SEVERITY_VALUES,
  SiemSeverity,
} from '../../shared/siemSchema';
import { ModalDialog } from '../ui/PlatformPrimitives';

const ALERT_STATUS_BADGE: Record<AlertStatus, string> = {
  OPEN: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  TRIAGED: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  IN_PROGRESS: 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--status-info-border)]',
  ESCALATED: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/40',
  RESOLVED: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
  FALSE_POSITIVE: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-strong)]',
  SUPPRESSED: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border-subtle)]',
};

export interface SocAlertsWorkbenchTabProps {
  bn: boolean;
  busy: boolean;
  severityBadge: Record<SiemSeverity, string>;
  filteredAlerts: SecurityAlertRecord[];
  alertStatusFilter: string;
  setAlertStatusFilter: (value: string) => void;
  alertSeverityFilter: string;
  setAlertSeverityFilter: (value: string) => void;
  selectedAlert: SecurityAlertRecord | null;
  setSelectedAlert: (alert: SecurityAlertRecord | null) => void;
  alertNextStatus: AlertStatus;
  setAlertNextStatus: (status: AlertStatus) => void;
  alertTriageNotes: string;
  setAlertTriageNotes: (notes: string) => void;
  promotePriority: IncidentPriority;
  setPromotePriority: (priority: IncidentPriority) => void;
  onRunCrossBatchCorrelation: () => Promise<void>;
  onOpenAlertTriage: (alert: SecurityAlertRecord) => void;
  onSubmitAlertTransition: () => Promise<void>;
  onPromoteAlert: () => Promise<void>;
}

export const SocAlertsWorkbenchTab: React.FC<SocAlertsWorkbenchTabProps> = ({
  bn,
  busy,
  severityBadge,
  filteredAlerts,
  alertStatusFilter,
  setAlertStatusFilter,
  alertSeverityFilter,
  setAlertSeverityFilter,
  selectedAlert,
  setSelectedAlert,
  alertNextStatus,
  setAlertNextStatus,
  alertTriageNotes,
  setAlertTriageNotes,
  promotePriority,
  setPromotePriority,
  onRunCrossBatchCorrelation,
  onOpenAlertTriage,
  onSubmitAlertTransition,
  onPromoteAlert,
}) => (
  <div className="space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-[var(--text-primary)]">
          {bn ? 'লাইভ অ্যালার্ট ট্রায়াজ ও ইনসিডেন্ট প্রমোশন ওয়ার্কবেঞ্চ' : 'Live Alerts Triage & Incident Promotion Workbench'}
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          OPEN → TRIAGED → IN_PROGRESS → ESCALATED → RESOLVED / FALSE_POSITIVE / SUPPRESSED
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void onRunCrossBatchCorrelation()}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer disabled:opacity-50"
        >
          <Activity className="h-3.5 w-3.5" />
          {bn ? 'কোরিলেশন চালান (২৪ঘ)' : 'Run Correlation (24h)'}
        </button>
        <Filter className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <select
          value={alertStatusFilter}
          onChange={(e) => setAlertStatusFilter(e.target.value)}
          className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] font-mono"
        >
          <option value="ALL">ALL STATUSES</option>
          {ALERT_STATUS_VALUES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={alertSeverityFilter}
          onChange={(e) => setAlertSeverityFilter(e.target.value)}
          className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] font-mono"
        >
          <option value="ALL">ALL SEVERITIES</option>
          {SIEM_SEVERITY_VALUES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    </div>

    <ModalDialog
      open={Boolean(selectedAlert)}
      onClose={() => setSelectedAlert(null)}
      title={
        selectedAlert
          ? bn
            ? selectedAlert.titleBn
            : selectedAlert.titleEn
          : ''
      }
      subtitle={
        selectedAlert
          ? `${selectedAlert.ruleId} v${selectedAlert.ruleVersion} · ${selectedAlert.mitreTechnique} · Confidence ${selectedAlert.confidence}%`
          : undefined
      }
      closeLabel={bn ? 'বন্ধ করুন' : 'Close'}
      maxWidthClass="max-w-3xl"
    >
      {selectedAlert && (
        <div className="space-y-4">
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-secondary)]">
            Target: {selectedAlert.targetAsset} · Triggering Events: {selectedAlert.eventIds.join(', ')}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
            {/* Transition Form */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {bn ? 'অ্যালার্টের অবস্থা পরিবর্তন করুন' : 'Transition Alert State'}
              </div>
              {ALLOWED_ALERT_TRANSITIONS[selectedAlert.status].length === 0 ? (
                <div className="text-xs text-[var(--text-secondary)] font-mono">
                  Terminal state ({selectedAlert.status}) — no further non-admin transitions.
                </div>
              ) : (
                <>
                  <select
                    value={alertNextStatus}
                    onChange={(e) => setAlertNextStatus(e.target.value as AlertStatus)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                  >
                    {ALLOWED_ALERT_TRANSITIONS[selectedAlert.status].map((st) => (
                      <option key={st} value={st}>
                        {selectedAlert.status} → {st}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={alertTriageNotes}
                    onChange={(e) => setAlertTriageNotes(e.target.value)}
                    placeholder={bn ? 'ট্রায়াজ নোট লিখুন...' : 'Document analyst triage notes...'}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onSubmitAlertTransition()}
                    className="rounded bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
                  >
                    {bn ? 'অবস্থা সংরক্ষণ ও অডিট করুন' : 'Save Triage Transition'}
                  </button>
                </>
              )}
            </div>

            {/* Promote to Incident */}
            <div className="space-y-2.5 md:border-l md:border-[var(--border-subtle)] md:pl-4">
              <div className="text-xs font-semibold text-[var(--accent-primary)]">
                {bn ? 'ইনসিডেন্টে উন্নীত করুন (এক-ক্লিক)' : 'Promote Alert to Security Incident'}
              </div>
              {selectedAlert.incidentId ? (
                <div className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3 text-xs font-mono text-[var(--status-info)]">
                  Already linked to Incident: {selectedAlert.incidentId}
                </div>
              ) : (
                <>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {bn
                      ? 'একটি নতুন SecurityIncident তৈরি করবে, এই অ্যালার্টকে ESCALATED অবস্থায় লিংক করবে এবং WORM অডিট লগ করবে।'
                      : 'Creates a linked SecurityIncident with triggering event evidence, escalates this alert, and records WORM audit provenance.'}
                  </p>
                  <div className="flex items-center gap-2">
                    <select
                      value={promotePriority}
                      onChange={(e) => setPromotePriority(e.target.value as IncidentPriority)}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] font-mono"
                    >
                      {INCIDENT_PRIORITY_VALUES.map((p) => (
                        <option key={p} value={p}>
                          Priority {p}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onPromoteAlert()}
                      className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      {bn ? 'ইনসিডেন্ট তৈরি করুন' : 'Promote to Incident'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </ModalDialog>

    {filteredAlerts.length === 0 ? (
      <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
        {bn
          ? 'কোনো সংরক্ষিত অ্যালার্ট নেই। ট্যাব ২-এ একটি টেলিমেট্রি ব্যাচ ইনজেস্ট করলে কোরিলেশন ইঞ্জিন স্বয়ংক্রিয়ভাবে অ্যালার্ট তৈরি করবে।'
          : 'No persisted alerts yet. Ingest a telemetry batch in Tab 2 to trigger deterministic baseline correlation alerts.'}
      </div>
    ) : (
      <div className="space-y-2.5">
        {filteredAlerts.map((al) => (
          <div
            key={al.id}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`rounded border px-1.5 py-0.5 text-xs font-mono font-bold ${severityBadge[al.severity]}`}>
                  {al.severity}
                </span>
                <span className={`rounded border px-1.5 py-0.5 text-xs font-mono ${ALERT_STATUS_BADGE[al.status]}`}>
                  {al.status}
                </span>
                <span className="text-xs font-mono text-[var(--accent-primary)]">{al.ruleId}</span>
                <span className="text-xs font-mono text-[var(--status-danger)]">{al.mitreTechnique}</span>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  conf:{al.confidence}% · {al.provenance}
                </span>
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? al.titleBn : al.titleEn}
              </div>
              <div className="text-xs font-mono text-[var(--text-secondary)]">
                Target: {al.targetAsset} · Events: {al.eventIds.length}
                {al.incidentId ? ` · Linked Incident: ${al.incidentId}` : ''}
              </div>
              {al.triageNotes && (
                <div className="text-xs text-[var(--text-secondary)] italic">Note: {al.triageNotes}</div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenAlertTriage(al)}
              className="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer shrink-0"
            >
              {bn ? 'ট্রায়াজ / প্রমোশন' : 'Triage / Promote'}
            </button>
          </div>
        ))}
      </div>
    )}
  </div>
);
