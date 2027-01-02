import React from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { SecurityIncidentRecord } from '../../lib/siemStore';
import {
  ALLOWED_INCIDENT_TRANSITIONS,
  INCIDENT_PRIORITY_VALUES,
  IncidentPriority,
  IncidentStatus,
  SIEM_PROVENANCE_VALUES,
  SIEM_SEVERITY_VALUES,
  SiemProvenance,
  SiemSeverity,
} from '../../shared/siemSchema';
import { ModalDialog } from '../ui/PlatformPrimitives';

const INCIDENT_STATUS_BADGE: Record<IncidentStatus, string> = {
  NEW: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  TRIAGING: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  CONTAINMENT: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40',
  ERADICATION: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/40',
  RECOVERY: 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--status-info-border)]',
  POST_INCIDENT_REVIEW: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/40',
  CLOSED: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
};

export interface SocIncidentsManagerTabProps {
  bn: boolean;
  busy: boolean;
  severityBadge: Record<SiemSeverity, string>;
  incidents: SecurityIncidentRecord[];
  showIncidentForm: boolean;
  setShowIncidentForm: React.Dispatch<React.SetStateAction<boolean>>;
  incTitleEn: string;
  setIncTitleEn: (value: string) => void;
  incTitleBn: string;
  setIncTitleBn: (value: string) => void;
  incSeverity: SiemSeverity;
  setIncSeverity: (value: SiemSeverity) => void;
  incPriority: IncidentPriority;
  setIncPriority: (value: IncidentPriority) => void;
  incProvenance: SiemProvenance;
  setIncProvenance: (value: SiemProvenance) => void;
  incAssetsInput: string;
  setIncAssetsInput: (value: string) => void;
  incEvidenceInput: string;
  setIncEvidenceInput: (value: string) => void;
  incNotesInput: string;
  setIncNotesInput: (value: string) => void;
  selectedIncident: SecurityIncidentRecord | null;
  setSelectedIncident: (incident: SecurityIncidentRecord | null) => void;
  incEditStatus: IncidentStatus;
  setIncEditStatus: (status: IncidentStatus) => void;
  incEditPriority: IncidentPriority;
  setIncEditPriority: (priority: IncidentPriority) => void;
  incEditNewEvidence: string;
  setIncEditNewEvidence: (value: string) => void;
  incEditNotes: string;
  setIncEditNotes: (value: string) => void;
  incEditSummary: string;
  setIncEditSummary: (value: string) => void;
  onCreateIncident: (e: React.FormEvent) => Promise<void>;
  onOpenIncidentEditor: (inc: SecurityIncidentRecord) => void;
  onUpdateIncident: () => Promise<void>;
}

export const SocIncidentsManagerTab: React.FC<SocIncidentsManagerTabProps> = ({
  bn,
  busy,
  severityBadge,
  incidents,
  showIncidentForm,
  setShowIncidentForm,
  incTitleEn,
  setIncTitleEn,
  incTitleBn,
  setIncTitleBn,
  incSeverity,
  setIncSeverity,
  incPriority,
  setIncPriority,
  incProvenance,
  setIncProvenance,
  incAssetsInput,
  setIncAssetsInput,
  incEvidenceInput,
  setIncEvidenceInput,
  incNotesInput,
  setIncNotesInput,
  selectedIncident,
  setSelectedIncident,
  incEditStatus,
  setIncEditStatus,
  incEditPriority,
  setIncEditPriority,
  incEditNewEvidence,
  setIncEditNewEvidence,
  incEditNotes,
  setIncEditNotes,
  incEditSummary,
  setIncEditSummary,
  onCreateIncident,
  onOpenIncidentEditor,
  onUpdateIncident,
}) => (
  <div className="space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-[var(--text-primary)]">
          {bn ? 'ইনসিডেন্ট লাইফসাইকেল ম্যানেজার' : 'Incident Lifecycle Manager'}
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          NEW → TRIAGING → CONTAINMENT → ERADICATION → RECOVERY → POST_INCIDENT_REVIEW → CLOSED
        </p>
      </div>
      <button
        type="button"
        onClick={() => setShowIncidentForm((p) => !p)}
        className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer shrink-0"
      >
        <Plus className="h-3.5 w-3.5" />
        {bn ? 'নতুন ইনসিডেন্ট খুলুন' : 'Open Standalone Incident'}
      </button>
    </div>

    {showIncidentForm && (
      <form
        onSubmit={(e) => void onCreateIncident(e)}
        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-4 grid grid-cols-1 md:grid-cols-2 gap-3"
      >
        <div>
          <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Title (English)</label>
          <input
            type="text"
            required
            minLength={3}
            value={incTitleEn}
            onChange={(e) => setIncTitleEn(e.target.value)}
            placeholder="e.g., Suspected Webroot Tampering on Ministry Portal"
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">শিরোনাম (বাংলা)</label>
          <input
            type="text"
            value={incTitleBn}
            onChange={(e) => setIncTitleBn(e.target.value)}
            placeholder="মন্ত্রণালয় পোর্টালে সন্দেহজনক ওয়েবরুট পরিবর্তন"
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Severity</label>
            <select
              value={incSeverity}
              onChange={(e) => setIncSeverity(e.target.value as SiemSeverity)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-2 text-xs text-[var(--text-primary)] font-mono"
            >
              {SIEM_SEVERITY_VALUES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Priority</label>
            <select
              value={incPriority}
              onChange={(e) => setIncPriority(e.target.value as IncidentPriority)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-2 text-xs text-[var(--text-primary)] font-mono"
            >
              {INCIDENT_PRIORITY_VALUES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Provenance</label>
            <select
              value={incProvenance}
              onChange={(e) => setIncProvenance(e.target.value as SiemProvenance)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-2 text-xs text-[var(--text-primary)] font-mono"
            >
              {SIEM_PROVENANCE_VALUES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">
            Related Assets (comma-separated)
          </label>
          <input
            type="text"
            value={incAssetsInput}
            onChange={(e) => setIncAssetsInput(e.target.value)}
            placeholder="bangladesh.gov.bd, gw-cbs-prd-01"
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)]"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">
            Initial Evidence Refs (comma-separated)
          </label>
          <input
            type="text"
            value={incEvidenceInput}
            onChange={(e) => setIncEvidenceInput(e.target.value)}
            placeholder="evt_abc123, ticket-CIRT-2026-01"
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)]"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Analyst Notes</label>
          <input
            type="text"
            value={incNotesInput}
            onChange={(e) => setIncNotesInput(e.target.value)}
            placeholder="Initial triage findings..."
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
        <div className="md:col-span-2 flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setShowIncidentForm(false)}
            className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {bn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
          >
            {bn ? 'ইনসিডেন্ট সংরক্ষণ করুন' : 'Create Incident'}
          </button>
        </div>
      </form>
    )}

    <ModalDialog
      open={Boolean(selectedIncident)}
      onClose={() => setSelectedIncident(null)}
      title={
        selectedIncident
          ? bn && selectedIncident.titleBn
            ? selectedIncident.titleBn
            : selectedIncident.titleEn
          : ''
      }
      subtitle={
        selectedIncident
          ? `${selectedIncident.id} · Current: ${selectedIncident.status}`
          : undefined
      }
      closeLabel={bn ? 'বাতিল' : 'Cancel'}
      maxWidthClass="max-w-3xl"
    >
      {selectedIncident && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Next Lifecycle Stage</label>
              <select
                value={incEditStatus}
                onChange={(e) => setIncEditStatus(e.target.value as IncidentStatus)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)] font-mono"
              >
                <option value={selectedIncident.status}>{selectedIncident.status} (Keep Stage)</option>
                {ALLOWED_INCIDENT_TRANSITIONS[selectedIncident.status].map((st) => (
                  <option key={st} value={st}>
                    {selectedIncident.status} → {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Priority</label>
              <select
                value={incEditPriority}
                onChange={(e) => setIncEditPriority(e.target.value as IncidentPriority)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)] font-mono"
              >
                {INCIDENT_PRIORITY_VALUES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Attach Evidence Ref</label>
              <input
                type="text"
                value={incEditNewEvidence}
                onChange={(e) => setIncEditNewEvidence(e.target.value)}
                placeholder="e.g., sha256:9f82a... or pcap-01"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">Analyst Investigation Notes</label>
            <textarea
              rows={2}
              value={incEditNotes}
              onChange={(e) => setIncEditNotes(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-2.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-[var(--text-secondary)] mb-1">
              Post-Incident Closure Summary {incEditStatus === 'CLOSED' && <span className="text-[var(--status-warning)]">(REQUIRED ≥ 8 chars)</span>}
            </label>
            <textarea
              rows={2}
              value={incEditSummary}
              onChange={(e) => setIncEditSummary(e.target.value)}
              placeholder={bn ? 'রুট কজ, কনটেইনমেন্ট ও পুনরুদ্ধার সারাংশ লিখুন...' : 'Document root cause, containment, and recovery verification...'}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setSelectedIncident(null)}
              className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onUpdateIncident()}
              className="rounded bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {bn ? 'হালনাগাদ ও অডিট করুন' : 'Update Incident'}
            </button>
          </div>
        </div>
      )}
    </ModalDialog>

    {incidents.length === 0 ? (
      <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
        {bn
          ? 'কোনো ইনসিডেন্ট নেই। অ্যালার্ট ওয়ার্কবেঞ্চ থেকে প্রমোট করুন অথবা নতুন ইনসিডেন্ট খুলুন।'
          : 'No incidents recorded yet. Promote an alert from the Alerts Workbench or open a standalone incident.'}
      </div>
    ) : (
      <div className="space-y-3">
        {incidents.map((inc) => (
          <div key={inc.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2.5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded bg-[var(--surface-secondary)] border border-[var(--border-strong)] px-1.5 py-0.5 text-xs font-mono font-bold text-[var(--text-primary)]">
                    {inc.priority}
                  </span>
                  <span className={`rounded border px-1.5 py-0.5 text-xs font-mono font-bold ${severityBadge[inc.severity]}`}>
                    {inc.severity}
                  </span>
                  <span className={`rounded border px-1.5 py-0.5 text-xs font-mono font-semibold ${INCIDENT_STATUS_BADGE[inc.status]}`}>
                    {inc.status}
                  </span>
                  <span className="text-xs font-mono text-[var(--text-muted)]">{inc.id} · {inc.provenance}</span>
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {bn && inc.titleBn ? inc.titleBn : inc.titleEn}
                </div>
              </div>

              {inc.status !== 'CLOSED' ? (
                <button
                  type="button"
                  onClick={() => onOpenIncidentEditor(inc)}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer shrink-0"
                >
                  {bn ? 'লাইফসাইকেল আপডেট' : 'Advance Lifecycle'}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-mono text-[var(--status-success)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  CLOSED
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs font-mono">
              <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                <span className="text-[var(--text-muted)]">Linked Alerts: </span>
                <span className="text-[var(--text-primary)]">{inc.linkedAlertIds.length > 0 ? inc.linkedAlertIds.join(', ') : 'None'}</span>
              </div>
              <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                <span className="text-[var(--text-muted)]">Assets: </span>
                <span className="text-[var(--text-primary)]">{inc.relatedAssets.length > 0 ? inc.relatedAssets.join(', ') : 'None'}</span>
              </div>
              <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                <span className="text-[var(--text-muted)]">Evidence Refs: </span>
                <span className="text-[var(--text-primary)]">{inc.evidenceRefs.length}</span>
              </div>
            </div>

            {inc.analystNotes && (
              <div className="text-xs text-[var(--text-secondary)]">
                <span className="font-mono text-xs text-[var(--text-muted)] uppercase mr-1.5">Notes:</span>
                {inc.analystNotes}
              </div>
            )}

            {inc.postIncidentSummary && (
              <div className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs text-[var(--status-success)]">
                <span className="font-mono text-xs uppercase mr-1.5 font-bold">
                  Post-Incident Summary:
                </span>
                {inc.postIncidentSummary}
              </div>
            )}
          </div>
        ))}
      </div>
    )}
  </div>
);
