import React from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ExecutivePlatformSummary } from '../../lib/sectorStore';
import type { VerifiedSessionResponse } from '../../lib/foundationStore';
import type { CommandModuleDef } from '../../localization/commandPortalCatalog';
import { MetricTile } from '../ui/PlatformPrimitives';
import { formatRoleLabel } from '../../localization/platformCatalog';

interface CommandExecutiveHeaderProps {
  activeModule: CommandModuleDef;
  bn: boolean;
  verifiedSession: VerifiedSessionResponse | null;
  sessionError: string | null;
  tenantId: string;
  tenantName: string;
  summary: ExecutivePlatformSummary | null;
  summaryLoading: boolean;
  summaryError: string | null;
  canOpenApprovals?: boolean;
  canOpenAuditLogs?: boolean;
  onRefreshSummary: () => void;
  onOpenApprovals: () => void;
  onOpenAuditLogs: () => void;
}

export const CommandExecutiveHeader: React.FC<CommandExecutiveHeaderProps> = ({
  activeModule,
  bn,
  verifiedSession,
  sessionError,
  tenantId,
  tenantName,
  summary,
  summaryLoading,
  summaryError,
  canOpenApprovals = false,
  canOpenAuditLogs = false,
  onRefreshSummary,
  onOpenApprovals,
  onOpenAuditLogs,
}) => {
  const isPlatformAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);
  const primaryRole =
    verifiedSession?.identity.roles[0] ||
    (isPlatformAdmin ? 'PLATFORM_SUPER_ADMIN' : 'UNVERIFIED');
  const mfaVerified = Boolean(verifiedSession?.identity.mfaVerified);
  const sourceTag = bn ? 'ব্যাকএন্ড API' : 'Backend API';
  const unavailableLabel = summaryLoading
    ? bn
      ? 'সিঙ্ক হচ্ছে...'
      : 'Syncing...'
    : !tenantId
      ? bn
        ? 'সংস্থা নির্বাচন করুন'
        : 'Select agency'
      : bn
        ? 'ডেটা অনুপলব্ধ'
        : 'Data unavailable';

  const approvalLabel = (() => {
    switch (activeModule.approvalRequirement) {
      case 'FOUR_EYES':
        return bn ? '৪-আইজ দ্বৈত অনুমোদন বাধ্যতামূলক' : 'Four-Eyes Dual Control Enforced';
      case 'MFA_STEP_UP':
        return bn ? 'MFA স্টেপ-আপ ও RBAC বাধ্যতামূলক' : 'MFA Step-Up & Server RBAC Required';
      case 'HUMAN_REVIEW':
        return bn ? 'মানব যাচাই বাধ্যতামূলক (AI স্বয়ংক্রিয় অনুমোদন নিষিদ্ধ)' : 'Human Verification Required (AI Cannot Authorize)';
      default:
        return bn ? 'সার্ভার-যাচাইকৃত অডিটেড ভিউ' : 'Server-Verified Audited Workspace';
    }
  })();

  const lastSynced = summary?.generatedAt
    ? `${summary.generatedAt.replace('T', ' ').slice(0, 19)} UTC`
    : null;

  return (
    <section
      aria-label={bn ? 'Z4 প্রিভিলেজড কমান্ড সারাংশ' : 'Z4 Privileged Command Context'}
      className="space-y-3"
    >
      {/* Executive Command Banner — Distinct Z4 Governance Identity */}
      <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] gs-card-elevated px-4 py-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="font-semibold text-[var(--accent-primary)]">
                Z4-PRIVILEGED-COMMAND
              </span>
              <span aria-hidden="true" className="text-[var(--gs-text-muted)]">·</span>
              <span className="text-[var(--gs-text-secondary)]">{activeModule.code}</span>
              <span aria-hidden="true" className="text-[var(--gs-text-muted)]">·</span>
              <span
                className={
                  activeModule.approvalRequirement === 'FOUR_EYES'
                    ? 'text-[var(--status-warning)] font-semibold'
                    : 'text-[var(--gs-text-secondary)]'
                }
              >
                {approvalLabel}
              </span>
            </div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--gs-text-primary)]">
              {bn ? activeModule.labelBn : activeModule.labelEn}
            </h1>
            <p className="text-xs text-[var(--gs-text-secondary)] max-w-[65ch] leading-relaxed text-pretty">
              {bn ? activeModule.summaryBn : activeModule.summaryEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canOpenApprovals && (
              <button
                type="button"
                onClick={onOpenApprovals}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-warning)] hover:opacity-90 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'প্রিভিলেজড অনুমোদন কেন্দ্র' : 'Privileged Approvals'}</span>
              </button>
            )}
            {canOpenAuditLogs && (
              <button
                type="button"
                onClick={onOpenAuditLogs}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{bn ? 'WORM লেজার' : 'WORM Ledger'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefreshSummary}
              disabled={summaryLoading || !tenantId}
              aria-label={bn ? 'কমান্ড টেলিমেট্রি সিঙ্ক করুন' : 'Sync command telemetry'}
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-2.5 py-1.5 text-xs font-medium text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${summaryLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{bn ? 'সিঙ্ক' : 'Sync'}</span>
            </button>
          </div>
        </div>

        {/* Authoritative Server Session, MFA & Agency Isolation Metadata Row */}
        <div className="mt-3 pt-2.5 border-t border-[var(--gs-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--gs-text-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[var(--gs-text-secondary)]">
              <KeyRound className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              <span>
                {verifiedSession ? (
                  <>
                    <span className="gs-pii">{verifiedSession.identity.email}</span>
                    {` (${formatRoleLabel(primaryRole, bn)})`}
                  </>
                ) : sessionError ? (
                  bn
                    ? 'সার্ভার সেশন যাচাই ব্যর্থ'
                    : 'Server session verification unavailable'
                ) : bn ? (
                  'সেশন যাচাই হচ্ছে...'
                ) : (
                  'Verifying server session...'
                )}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                mfaVerified
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-amber-600 dark:text-amber-400 font-semibold'
              }
            >
              {mfaVerified
                ? bn
                  ? 'MFA যাচাইকৃত'
                  : 'MFA VERIFIED'
                : bn
                  ? 'প্রিভিলেজড কাজে MFA স্টেপ-আপ প্রযোজ্য'
                  : 'MFA STEP-UP ENFORCED ON MUTATIONS'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[220px]" title={tenantName}>
              {bn ? 'সংস্থা:' : 'Agency:'} {tenantName}
            </span>
          </div>

          <div className="flex items-center gap-2 tabular-nums">
            <span className="hidden sm:inline">{activeModule.apiBacking}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>
              {lastSynced
                ? `${bn ? 'সিঙ্ক:' : 'Synced:'} ${lastSynced}`
                : summaryError
                  ? bn
                    ? 'টেলিমেট্রি অনুপলব্ধ'
                    : 'Telemetry unavailable'
                  : bn
                    ? 'অপেক্ষমাণ'
                    : 'Awaiting telemetry'}
            </span>
          </div>
        </div>
      </div>

      {/* Real-Data Executive Command KPIs (Zero Fabricated Operational Numbers) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricTile
          label={bn ? 'সামগ্রিক নিরাপত্তা হেলথ' : 'Agency Health Score'}
          value={summary ? `${summary.overallHealthScore}%` : null}
          sourceLabel={sourceTag}
          unavailableLabel={unavailableLabel}
          tone={(() => {
            if (!summary) return 'default';
            if (summary.overallHealthScore >= 75) return 'nominal';
            const hasDegraded = (summary.healthPillars ?? []).some(
              (p) => p.status === 'DEGRADED' || p.status === 'FAILING',
            );
            return hasDegraded ? 'critical' : 'warning';
          })()}
          helper={(() => {
            if (!summary) return undefined;
            const pillars = summary.healthPillars ?? [];
            const degradedCount = pillars.filter(
              (p) => p.status === 'DEGRADED' || p.status === 'FAILING',
            ).length;
            const unconfiguredCount = pillars.filter((p) => p.status === 'NOT_CONFIGURED').length;
            if (degradedCount > 0 && unconfiguredCount > 0) {
              return `${degradedCount} ${bn ? 'দুর্বল' : 'degraded'} · ${unconfiguredCount} ${bn ? 'অকনফিগার্ড' : 'not configured'}`;
            }
            if (degradedCount > 0) {
              return `${degradedCount}/4 ${bn ? 'পিলার দুর্বল' : 'pillars degraded'}`;
            }
            if (unconfiguredCount > 0) {
              return `${unconfiguredCount}/4 ${bn ? 'অকনফিগার্ড' : 'pillars not configured'}`;
            }
            return `${summary.soc.openIncidents} ${bn ? 'ইনসিডেন্ট' : 'incidents'}`;
          })()}
        />
        <MetricTile
          label={bn ? 'WORM অডিট লেজার' : 'WORM Audit Ledger'}
          value={
            summary
              ? summary.soc.auditEventsCount === 0
                ? 'UNVERIFIED'
                : summary.soc.auditChainStatus
              : null
          }
          sourceLabel={sourceTag}
          unavailableLabel={unavailableLabel}
          tone={
            summary?.soc.auditEventsCount === 0
              ? 'warning'
              : summary?.soc.auditChainStatus === 'VERIFIED'
                ? 'nominal'
                : summary?.soc.auditChainStatus === 'TAMPER_DETECTED'
                  ? 'critical'
                  : 'default'
          }
          helper={
            summary
              ? `${summary.soc.auditEventsCount} ${bn ? 'রেকর্ড' : 'events'}`
              : undefined
          }
        />
        <MetricTile
          label={bn ? 'যাচাইকৃত ব্যাকআপ ও DR' : 'Verified Backups & DR'}
          value={
            summary
              ? `${summary.resilience.verifiedBackups}/${summary.resilience.totalBackups}`
              : null
          }
          sourceLabel={sourceTag}
          unavailableLabel={unavailableLabel}
          tone={
            summary && summary.resilience.verifiedBackups > 0 ? 'nominal' : 'default'
          }
          helper={
            summary
              ? summary.resilience.totalBackups === 0 && summary.resilience.totalRestoreDrills === 0
                ? bn
                  ? 'অকনফিগার্ড (০/০ DR)'
                  : 'Not configured (0/0 DR)'
                : `${summary.resilience.passedRestoreDrills}/${summary.resilience.totalRestoreDrills} DR`
              : undefined
          }
        />
        <MetricTile
          label={bn ? 'সক্রিয় রোল ও ব্রেক-গ্লাস' : 'IAM Roles & Break-Glass'}
          value={
            summary?.identity
              ? `${summary.identity.activeRoleBindings}`
              : summary
                ? `${summary.detections.deployedSignedRules} ${bn ? 'রুল' : 'rules'}`
                : null
          }
          sourceLabel={sourceTag}
          unavailableLabel={unavailableLabel}
          tone={
            summary?.identity && summary.identity.activeBreakGlassGrants > 0
              ? 'warning'
              : 'default'
          }
          helper={
            summary?.identity
              ? `${summary.identity.activeBreakGlassGrants} ${bn ? 'ব্রেক-গ্লাস' : 'break-glass'}`
              : undefined
          }
        />
      </div>

      {/* Explicit Privileged Governance Guardrail Strip */}
      <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--gs-text-secondary)]">
        <div className="flex items-center gap-2">
          {summary?.soc.auditChainStatus === 'TAMPER_DETECTED' ? (
            <ShieldAlert className="h-3.5 w-3.5 text-red-500 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
          )}
          <span>
            {bn
              ? 'Z4 গভর্নেন্স নীতি: প্রিভিলেজড অপারেশন (ব্যাকআপ, রোল প্রদান, ব্রেক-গ্লাস, রুল প্রকাশ ও SOAR এক্সিকিউশন) ব্যাকএন্ড RBAC, MFA স্টেপ-আপ ও মানব ৪-আইজ অনুমোদন দ্বারা নিয়ন্ত্রিত। AI কখনোই স্বয়ংক্রিয়ভাবে প্রিভিলেজড কমান্ড অনুমোদন করতে পারে না।'
              : 'Z4 Governance Policy: Privileged operations (backups, role grants, break-glass, rule releases, SOAR execution) enforce server-side RBAC, MFA step-up, WORM audit logging, and human four-eyes approval. AI cannot authorize privileged commands.'}
          </span>
        </div>
        <span className="font-mono text-[11px] text-[var(--gs-text-muted)] shrink-0">
          RBAC · MFA · 4-EYES
        </span>
      </div>
    </section>
  );
};
