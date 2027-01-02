import React from 'react';
import { KeyRound } from 'lucide-react';
import {
  type FirestoreAdminAuthority,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  AuthorizationGrantRecord,
  DigitalAssetRecord,
} from '../../lib/registryStore';
import {
  AUTHORIZATION_ACTIVITY_LABELS,
  AUTHORIZATION_ACTIVITY_VALUES,
  AuthorizationActivity,
} from '../../shared/assetRegistryTaxonomy';

const GRANT_STATUS_BADGE_CLASS: Record<AuthorizationGrantRecord['status'], string> = {
  APPROVED: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
  PENDING: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  SUSPENDED: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40',
  REVOKED: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  EXPIRED: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border-subtle)]',
};

export interface RegistryGrantsTabProps {
  bn: boolean;
  busy: boolean;
  assets: DigitalAssetRecord[];
  grants: AuthorizationGrantRecord[];
  session: VerifiedSessionResponse | null;
  fsAuthority: FirestoreAdminAuthority;
  grantAssetId: string;
  setGrantAssetId: (value: string) => void;
  grantWrittenRef: string;
  setGrantWrittenRef: (value: string) => void;
  grantDocSha256Input: string;
  setGrantDocSha256Input: (value: string) => void;
  grantDurationHours: number;
  setGrantDurationHours: (value: number) => void;
  grantMaxRpm: number;
  setGrantMaxRpm: (value: number) => void;
  grantEmergencyDesk: string;
  setGrantEmergencyDesk: (value: string) => void;
  grantActivities: AuthorizationActivity[];
  onToggleGrantActivity: (act: AuthorizationActivity) => void;
  grantPolicy: string;
  setGrantPolicy: (value: string) => void;
  grantExclusions: string;
  setGrantExclusions: (value: string) => void;
  grantDecisionNotes: string;
  setGrantDecisionNotes: (value: string) => void;
  onRequestGrant: (e: React.FormEvent) => Promise<void>;
  onGrantDecision: (
    grant: AuthorizationGrantRecord,
    nextStatus: 'APPROVED' | 'SUSPENDED' | 'REVOKED',
  ) => Promise<void>;
}

export const RegistryGrantsTab: React.FC<RegistryGrantsTabProps> = ({
  bn,
  busy,
  assets,
  grants,
  session,
  fsAuthority,
  grantAssetId,
  setGrantAssetId,
  grantWrittenRef,
  setGrantWrittenRef,
  grantDocSha256Input,
  setGrantDocSha256Input,
  grantDurationHours,
  setGrantDurationHours,
  grantMaxRpm,
  setGrantMaxRpm,
  grantEmergencyDesk,
  setGrantEmergencyDesk,
  grantActivities,
  onToggleGrantActivity,
  grantPolicy,
  setGrantPolicy,
  grantExclusions,
  setGrantExclusions,
  grantDecisionNotes,
  setGrantDecisionNotes,
  onRequestGrant,
  onGrantDecision,
}) => (
  <div className="space-y-5">
    <form
      onSubmit={(e) => void onRequestGrant(e)}
      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
    >
      <div className="border-b border-[var(--border-subtle)] pb-3">
        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>
            {bn
              ? 'নতুন এক্সিকিউশন অথরাইজেশন গ্র্যান্ট অনুরোধ (PENDING)'
              : 'Request Execution Authorization Grant (Time-Bounded & Scoped)'}
          </span>
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          {bn
            ? 'লিখিত অনুমোদন রেফারেন্স, SHA-256 ডকুমেন্ট ডাইজেস্ট, রেট লিমিট এবং সময়সীমা বাধ্যতামূলক। কেবলমাত্র VERIFIED অ্যাসেটের গ্র্যান্ট অনুমোদন করা যায়।'
            : 'Requires written authorization reference, SHA-256 digest, explicit activity scope, rate cap, and time window. Security policy strictly blocks approving a grant unless the target asset is VERIFIED.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'লক্ষ্য অ্যাসেট *' : 'Target Digital Asset *'}</span>
          <select
            required
            value={grantAssetId}
            onChange={(e) => setGrantAssetId(e.target.value)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
          >
            <option value="">{bn ? '-- অ্যাসেট নির্বাচন করুন --' : '-- Select Asset --'}</option>
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.canonicalIdentifier} [{a.verificationStatus}] {a.otPassiveOnly ? '(OT PASSIVE)' : ''}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'লিখিত অনুমোদন রেফারেন্স *' : 'Written Authority Reference *'}</span>
          <input
            required
            minLength={3}
            maxLength={120}
            value={grantWrittenRef}
            onChange={(e) => setGrantWrittenRef(e.target.value)}
            placeholder="e.g., CIRT-MEMO-AUTH-2026-088"
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">
            {bn ? 'নথির SHA-256 (বা নথি-টেক্সট স্বয়ংক্রিয় হ্যাশ)' : 'Document SHA-256 (or text auto-hashed)'}
          </span>
          <input
            value={grantDocSha256Input}
            onChange={(e) => setGrantDocSha256Input(e.target.value)}
            placeholder="64-char hex SHA-256 or signed directive text"
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সময়সীমা (ঘণ্টা)' : 'Validity Window (Hours)'}</span>
          <input
            type="number"
            min={1}
            max={8760}
            value={grantDurationHours}
            onChange={(e) => setGrantDurationHours(Number(e.target.value))}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সর্বোচ্চ রেট লিমিট (req/min)' : 'Rate Limit Cap (req/min)'}</span>
          <input
            type="number"
            min={1}
            max={10000}
            value={grantMaxRpm}
            onChange={(e) => setGrantMaxRpm(Number(e.target.value))}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'জরুরি ডেস্ক রেফারেন্স (PII-মুক্ত)' : 'Emergency Desk Handle (No PII)'}</span>
          <input
            required
            minLength={2}
            maxLength={120}
            value={grantEmergencyDesk}
            onChange={(e) => setGrantEmergencyDesk(e.target.value)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-[var(--text-secondary)]">
          {bn ? 'অনুমোদিত কার্যক্রম (Approved Activities) *' : 'Approved Activities Scope *'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {AUTHORIZATION_ACTIVITY_VALUES.map((act) => {
            const meta = AUTHORIZATION_ACTIVITY_LABELS[act];
            const checked = grantActivities.includes(act);
            return (
              <label
                key={act}
                className={`flex items-start gap-2 rounded border px-3 py-2 text-xs cursor-pointer ${
                  checked
                    ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleGrantActivity(act)}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-medium">{bn ? meta.bn : meta.en}</div>
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    {act} {meta.activeProbe ? '· ACTIVE PROBE' : '· PASSIVE'}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'প্রযোজ্য নীতি (Policy)' : 'Applicable Policy'}</span>
          <input
            required
            value={grantPolicy}
            onChange={(e) => setGrantPolicy(e.target.value)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'সুস্পষ্ট বর্জন (Explicit Exclusions)' : 'Explicit Exclusions'}</span>
          <input
            value={grantExclusions}
            onChange={(e) => setGrantExclusions(e.target.value)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
          />
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy || assets.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{bn ? 'PENDING গ্র্যান্ট অনুরোধ জমা দিন' : 'Submit PENDING Grant Request'}</span>
        </button>
      </div>
    </form>

    {/* Grants Ledger */}
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-primary)]">
          {bn ? 'অথরাইজেশন গ্র্যান্ট লেজার (ইমিউটেবল রিভোকেশন)' : 'Authorization Grants Ledger (Immutable Revocation)'}
        </span>
        <input
          type="text"
          value={grantDecisionNotes}
          onChange={(e) => setGrantDecisionNotes(e.target.value)}
          placeholder={bn ? 'অনুমোদন/প্রত্যাহার নোট (ঐচ্ছিক)...' : 'Approval / revocation note (audited)...'}
          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-primary)] sm:w-72"
        />
      </div>

      {grants.length === 0 ? (
        <div className="p-6 text-center text-xs text-[var(--text-muted)]">
          {bn ? 'কোনো অথরাইজেশন গ্র্যান্ট এখনো তৈরি হয়নি।' : 'No execution authorization grants requested yet.'}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)]">
          {grants.map((grant) => {
            const targetAsset = assets.find((a) => a.id === grant.assetId);
            const isTerminal = grant.status === 'REVOKED' || grant.status === 'EXPIRED';
            return (
              <div key={grant.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-semibold text-[var(--accent-primary)] text-xs">{grant.assetIdentifier}</span>
                    <span
                      className={`px-2 py-0.5 text-xs font-mono font-semibold rounded border ${
                        GRANT_STATUS_BADGE_CLASS[grant.status]
                      }`}
                    >
                      {grant.status}
                    </span>
                    <span className="text-xs font-mono text-[var(--text-muted)]">{grant.writtenAuthRef}</span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {grant.organizationName} · Cap: {grant.maxRequestsPerMinute} req/min · Desk:{' '}
                    <span className="font-mono">{grant.emergencyDeskRef}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {grant.allowedActivities.map((act) => (
                      <span
                        key={act}
                        className="px-1.5 py-0.5 text-xs font-mono rounded bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                      >
                        {act}
                      </span>
                    ))}
                  </div>
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    SHA-256: {grant.documentSha256.slice(0, 24)}... · Window:{' '}
                    {new Date(grant.validFromMs).toLocaleString()} -&gt;{' '}
                    {new Date(grant.validUntilMs).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {!isTerminal && (grant.status === 'PENDING' || grant.status === 'SUSPENDED') && (() => {
                    const assetUnverified = targetAsset?.verificationStatus !== 'VERIFIED';
                    const selfApprovalBlocked =
                      grant.requesterUid === session?.identity.uid && !fsAuthority.isFirestorePlatformAdmin;
                    const tenantAdminMissing = !fsAuthority.isFirestoreTenantAdmin;
                    const approveDisabled = busy || assetUnverified || selfApprovalBlocked || tenantAdminMissing;
                    const approveTitle = assetUnverified
                      ? 'Asset must be VERIFIED before grant can be approved'
                      : selfApprovalBlocked
                        ? 'Self-approval requires active Platform Super Admin role or a second ORG_ADMIN reviewer'
                        : tenantAdminMissing
                          ? 'Requires active ORG_ADMIN or PLATFORM_SUPER_ADMIN role'
                          : 'Approve grant';
                    return (
                      <button
                        type="button"
                        disabled={approveDisabled}
                        title={approveTitle}
                        onClick={() => void onGrantDecision(grant, 'APPROVED')}
                        className="rounded bg-[var(--status-success)] px-3 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {bn ? 'অনুমোদন (APPROVE)' : 'Approve'}
                      </button>
                    );
                  })()}
                  {!isTerminal && grant.status === 'APPROVED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onGrantDecision(grant, 'SUSPENDED')}
                      className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-warning)] hover:opacity-90 cursor-pointer"
                    >
                      {bn ? 'স্থগিত (SUSPEND)' : 'Suspend'}
                    </button>
                  )}
                  {!isTerminal && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onGrantDecision(grant, 'REVOKED')}
                      className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 cursor-pointer"
                    >
                      {bn ? 'বাতিল (REVOKE)' : 'Revoke'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  </div>
);
