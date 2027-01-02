import React from 'react';
import type {
  AssuranceEvidenceClient,
  AssuranceFramework,
  AssuranceVaptFindingClient,
  VaptFindingStatus,
  VaptSeverity,
} from '../../../lib/assuranceClient';
import { ModalDialog } from '../../ui/PlatformPrimitives';
import { ASSURANCE_FRAMEWORKS } from './assuranceHelpers';

export interface AssuranceVaptAndGrantModalsProps {
  bn: boolean;
  busyAction: string | null;
  showVaptForm: boolean;
  setShowVaptForm: (open: boolean) => void;
  vaptRef: string;
  setVaptRef: (val: string) => void;
  vaptSeverity: VaptSeverity;
  setVaptSeverity: (val: VaptSeverity) => void;
  vaptTitle: string;
  setVaptTitle: (val: string) => void;
  vaptScope: string;
  setVaptScope: (val: string) => void;
  vaptSla: string;
  setVaptSla: (val: string) => void;
  vaptNotes: string;
  setVaptNotes: (val: string) => void;
  handleCreateVapt: (e: React.FormEvent) => void;
  editingFinding: AssuranceVaptFindingClient | null;
  setEditingFinding: (f: AssuranceVaptFindingClient | null) => void;
  editFindingStatus: VaptFindingStatus;
  setEditFindingStatus: (val: VaptFindingStatus) => void;
  editFindingEvidenceId: string;
  setEditFindingEvidenceId: (val: string) => void;
  editFindingNotes: string;
  setEditFindingNotes: (val: string) => void;
  approvedEvidenceOptions: AssuranceEvidenceClient[];
  handleUpdateVapt: (e: React.FormEvent) => void;
  showGrantForm: boolean;
  setShowGrantForm: (open: boolean) => void;
  grantUid: string;
  setGrantUid: (val: string) => void;
  grantEmail: string;
  setGrantEmail: (val: string) => void;
  grantOrg: string;
  setGrantOrg: (val: string) => void;
  grantTtlHours: number;
  setGrantTtlHours: (val: number) => void;
  grantFrameworks: AssuranceFramework[];
  toggleGrantFramework: (fw: AssuranceFramework) => void;
  grantReason: string;
  setGrantReason: (val: string) => void;
  initiateGrantCreate: (e: React.FormEvent) => void;
}

export const AssuranceVaptAndGrantModals: React.FC<AssuranceVaptAndGrantModalsProps> = ({
  bn,
  busyAction,
  showVaptForm,
  setShowVaptForm,
  vaptRef,
  setVaptRef,
  vaptSeverity,
  setVaptSeverity,
  vaptTitle,
  setVaptTitle,
  vaptScope,
  setVaptScope,
  vaptSla,
  setVaptSla,
  vaptNotes,
  setVaptNotes,
  handleCreateVapt,
  editingFinding,
  setEditingFinding,
  editFindingStatus,
  setEditFindingStatus,
  editFindingEvidenceId,
  setEditFindingEvidenceId,
  editFindingNotes,
  setEditFindingNotes,
  approvedEvidenceOptions,
  handleUpdateVapt,
  showGrantForm,
  setShowGrantForm,
  grantUid,
  setGrantUid,
  grantEmail,
  setGrantEmail,
  grantOrg,
  setGrantOrg,
  grantTtlHours,
  setGrantTtlHours,
  grantFrameworks,
  toggleGrantFramework,
  grantReason,
  setGrantReason,
  initiateGrantCreate,
}) => (
  <>
    {/* Create VAPT Finding Modal */}
    <ModalDialog
      open={showVaptForm}
      title={bn ? 'নতুন VAPT ফাইন্ডিং নিবন্ধন' : 'Record External VAPT Finding'}
      closeLabel={bn ? 'বন্ধ' : 'Close'}
      maxWidthClass="max-w-md"
      onClose={() => setShowVaptForm(false)}
    >
      <form onSubmit={handleCreateVapt} className="space-y-4">
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'অ্যাসেসর রেফ' : 'Assessor Ref'}</span>
              <input
                required
                value={vaptRef}
                onChange={(e) => setVaptRef(e.target.value)}
                placeholder="VAPT-2026-01"
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'তীব্রতা' : 'Severity'}</span>
              <select
                value={vaptSeverity}
                onChange={(e) => setVaptSeverity(e.target.value as VaptSeverity)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              >
                {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as VaptSeverity[]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">{bn ? 'শিরোনাম' : 'Title'}</span>
            <input
              required
              value={vaptTitle}
              onChange={(e) => setVaptTitle(e.target.value)}
              className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">{bn ? 'প্রভাবিত স্কোপ' : 'Affected Scope'}</span>
            <input
              required
              value={vaptScope}
              onChange={(e) => setVaptScope(e.target.value)}
              className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">{bn ? 'SLA সময়সীমা (ঐচ্ছিক)' : 'SLA Due (optional)'}</span>
            <input
              type="date"
              value={vaptSla}
              onChange={(e) => setVaptSla(e.target.value)}
              className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">{bn ? 'রিমেডিয়েশন নোট' : 'Remediation Notes'}</span>
            <textarea
              rows={2}
              value={vaptNotes}
              onChange={(e) => setVaptNotes(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowVaptForm(false)}
            className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
          >
            {bn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={busyAction === 'vapt-create'}
            className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
          >
            {bn ? 'সংরক্ষণ' : 'Save Finding'}
          </button>
        </div>
      </form>
    </ModalDialog>

    {/* Update VAPT Finding Modal */}
    <ModalDialog
      open={Boolean(editingFinding)}
      title={
        editingFinding
          ? `${bn ? 'আপডেট' : 'Update'} ${editingFinding.assessorReference}`
          : ''
      }
      closeLabel={bn ? 'বন্ধ' : 'Close'}
      maxWidthClass="max-w-md"
      onClose={() => setEditingFinding(null)}
    >
      {editingFinding && (
        <form onSubmit={handleUpdateVapt} className="space-y-4">
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'অবস্থা' : 'Status'}</span>
              <select
                value={editFindingStatus}
                onChange={(e) => setEditFindingStatus(e.target.value as VaptFindingStatus)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              >
                {(['OPEN', 'IN_REMEDIATION', 'READY_FOR_RETEST', 'VERIFIED_CLOSED', 'RISK_ACCEPTED'] as VaptFindingStatus[]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">
                {bn ? 'রিমেডিয়েশন এভিডেন্স (VERIFIED_CLOSED-এর জন্য বাধ্যতামূলক)' : 'Remediation Evidence (required for VERIFIED_CLOSED)'}
              </span>
              <select
                value={editFindingEvidenceId}
                onChange={(e) => setEditFindingEvidenceId(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              >
                <option value="">{bn ? 'কোনোটি সংযুক্ত নয়' : 'None linked'}</option>
                {approvedEvidenceOptions.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.controlCode} — {ev.originalFilename}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'রিমেডিয়েশন নোট' : 'Remediation Notes'}</span>
              <textarea
                rows={2}
                value={editFindingNotes}
                onChange={(e) => setEditFindingNotes(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingFinding(null)}
              className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'vapt-update'}
              className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
            >
              {bn ? 'আপডেট' : 'Update Finding'}
            </button>
          </div>
        </form>
      )}
    </ModalDialog>

    {/* External Assessor Grant Modal */}
    <ModalDialog
      open={showGrantForm}
      title={bn ? 'Read-Only এক্সটার্নাল অ্যাসেসর গ্র্যান্ট (MFA)' : 'Grant Read-Only External Assessor Access (MFA)'}
      closeLabel={bn ? 'বন্ধ' : 'Close'}
      maxWidthClass="max-w-md"
      onClose={() => setShowGrantForm(false)}
    >
      <form onSubmit={initiateGrantCreate} className="space-y-4">
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">{bn ? 'অ্যাসেসর UID' : 'Assessor UID'}</span>
            <input
              required
              value={grantUid}
              onChange={(e) => setGrantUid(e.target.value)}
              className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">{bn ? 'অ্যাসেসর ইমেইল' : 'Assessor Email'}</span>
            <input
              type="email"
              required
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'অডিট সংস্থা' : 'Audit Firm'}</span>
              <input
                required
                value={grantOrg}
                onChange={(e) => setGrantOrg(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'মেয়াদ (ঘণ্টা)' : 'TTL Hours'}</span>
              <input
                type="number"
                min={1}
                max={720}
                required
                value={grantTtlHours}
                onChange={(e) => setGrantTtlHours(Number(e.target.value) || 24)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)] font-mono"
              />
            </label>
          </div>
          <div className="space-y-1.5">
            <span className="text-[var(--text-secondary)]">{bn ? 'অনুমোদিত ফ্রেমওয়ার্ক' : 'Allowed Frameworks'}</span>
            <div className="flex flex-wrap gap-2">
              {ASSURANCE_FRAMEWORKS.map((fw) => (
                <label
                  key={fw.id}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={grantFrameworks.includes(fw.id)}
                    onChange={() => toggleGrantFramework(fw.id)}
                  />
                  <span className="font-mono text-xs">{bn ? fw.labelBn : fw.labelEn}</span>
                </label>
              ))}
            </div>
          </div>
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">{bn ? 'অনুমোদন রেফারেন্স' : 'Authorization Reference'}</span>
            <input
              required
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
              placeholder="Engagement letter / SoW ref"
              className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowGrantForm(false)}
            className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
          >
            {bn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={busyAction === 'grant-create' || grantFrameworks.length === 0}
            className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
          >
            {bn ? 'MFA যাচাই ও প্রদান' : 'Verify MFA & Grant'}
          </button>
        </div>
      </form>
    </ModalDialog>
  </>
);
