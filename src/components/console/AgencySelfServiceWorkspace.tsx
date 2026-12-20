import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Database,
  FileCheck2,
  Plug,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import type { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { fetchExecutiveSummary, type ExecutivePlatformSummary } from '../../lib/sectorStore';

interface KillSwitchSnapshot {
  configVersion: number;
  global: { disabled: boolean; reason: string; updatedByUid: string; updatedAtIso: string };
  externalEgress: { disabled: boolean; reason: string };
  agencies: Record<string, { disabled: boolean; reason: string; updatedByUid: string; updatedAtIso: string }>;
}

export const AgencySelfServiceWorkspace: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  actorRole,
  bn,
  verifiedSession,
  onNavigateTab,
}) => {
  const [summary, setSummary] = useState<ExecutivePlatformSummary | null>(null);
  const [killSwitch, setKillSwitch] = useState<KillSwitchSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [partialWarnings, setPartialWarnings] = useState<string[]>([]);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const isPlatformAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);
  const canManageAgencyAi =
    isPlatformAdmin ||
    actorRole === 'ORG_ADMIN' ||
    Boolean(verifiedSession?.identity.roles?.includes('ORG_ADMIN'));

  const loadWorkspaceData = useCallback(async () => {
    if (!tenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setPartialWarnings([]);
    const warnings: string[] = [];
    try {
      const [execResult, ksResult] = await Promise.allSettled([
        fetchExecutiveSummary(tenantId),
        authFetch('/api/v1/ai/kill-switch/status'),
      ]);

      if (execResult.status === 'fulfilled') {
        setSummary(execResult.value);
      } else {
        setSummary(null);
        warnings.push(
          bn
            ? 'এক্সিকিউটিভ সারাংশ লোড করা যায়নি।'
            : 'Executive posture summary could not be loaded.',
        );
      }

      if (ksResult.status === 'fulfilled') {
        if (ksResult.value.ok) {
          const ksBody = (await ksResult.value.json()) as { state?: KillSwitchSnapshot };
          if (ksBody.state) setKillSwitch(ksBody.state);
        } else {
          warnings.push(
            bn
              ? `AI কিল-সুইচ স্ট্যাটাস অনুপলব্ধ (HTTP ${ksResult.value.status})।`
              : `AI kill-switch status unavailable (HTTP ${ksResult.value.status}).`,
          );
        }
      } else {
        warnings.push(
          bn
            ? 'AI কিল-সুইচ সার্ভিসে সংযোগ ব্যর্থ হয়েছে।'
            : 'Unable to reach AI kill-switch service.',
        );
      }

      if (warnings.length > 0) {
        setPartialWarnings(warnings);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load agency telemetry.');
    } finally {
      setLoading(false);
    }
  }, [tenantId, bn]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const agencyEntry = tenantId && killSwitch?.agencies ? killSwitch.agencies[tenantId] : undefined;
  const agencyAiSuspended = Boolean(agencyEntry?.disabled);
  const nationalGlobalActive = Boolean(killSwitch?.global?.disabled);

  const handleToggleAgencyAi = async (disabled: boolean) => {
    if (!tenantId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const resp = await authFetch('/api/v1/ai/kill-switch/agency', {
        method: 'POST',
        body: JSON.stringify({
          tenantId,
          disabled,
          reason:
            reason.trim() ||
            (disabled
              ? `Agency administrator suspended AI capabilities for ${tenantId}`
              : `Agency administrator requested AI restoration for ${tenantId}`),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        detail?: string;
        state?: KillSwitchSnapshot;
      };
      if (!resp.ok) {
        setFeedback({
          kind: 'error',
          text: data.detail || 'Agency AI policy update denied by backend authorization.',
        });
        return;
      }
      if (data.state) setKillSwitch(data.state);
      setReason('');
      setFeedback({
        kind: 'success',
        text: disabled
          ? bn
            ? 'এই সংস্থার জন্য AI ব্যবহার স্থগিত করা হয়েছে। ডিটারমিনিস্টিক নিয়ম চালু আছে।'
            : 'Agency AI execution suspended. Deterministic detection and SOC workflows remain operational.'
          : bn
            ? 'সংস্থার AI নীতি পুনরুদ্ধার করা হয়েছে।'
            : 'Agency AI policy restored.',
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Network error updating agency AI policy.',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!tenantId) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 text-center space-y-2">
        <Building2 className="h-6 w-6 text-[var(--text-muted)] mx-auto" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          {bn ? 'কোনো সংস্থা নির্বাচিত নেই' : 'No Agency Selected'}
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          {bn
            ? 'সংস্থার স্ব-সেবা ড্যাশবোর্ড দেখতে উপরের মেনু থেকে একটি অনুমোদিত সংস্থা নির্বাচন করুন।'
            : 'Select an authorized agency from the top tenant selector to inspect scoped operations.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>{bn ? 'সংস্থা স্ব-সেবা ওয়ার্কস্পেস' : 'Agency Self-Service Workspace'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{tenantId}</span>
          </div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">{tenantName}</h1>
        </div>
        <button
          type="button"
          onClick={() => void loadWorkspaceData()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh Posture'}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {partialWarnings.length > 0 && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-xs text-[var(--status-warning)] flex items-start gap-2.5"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <div className="font-semibold">
              {bn ? 'আংশিক টেলিমেট্রি অনুপলব্ধ' : 'Partial Telemetry Unavailable'}
            </div>
            <div>{partialWarnings.join(' ')}</div>
          </div>
        </div>
      )}

      {/* Agency Operational KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">
            {bn ? 'সামগ্রিক নিরাপত্তা স্কোর' : 'Agency Health Score'}
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {summary ? `${summary.overallHealthScore}%` : '—'}
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            {bn ? 'লাইভ সার্ভার টেলিমেট্রি থেকে গণনাকৃত' : 'Derived from verified tenant telemetry'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">
            {bn ? 'খোলা অ্যালার্ট ও ইনসিডেন্ট' : 'Open Alerts & Incidents'}
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {summary ? `${summary.soc.openAlerts} / ${summary.soc.openIncidents}` : '—'}
          </div>
          <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
            {summary ? `${summary.soc.criticalOpenAlerts} critical open` : 'Awaiting summary'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">
            {bn ? 'সক্রিয় টেলিমেট্রি কানেক্টর' : 'Active Connectors'}
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
            {summary ? `${summary.soc.activeConnectors} / ${summary.soc.totalConnectors}` : '—'}
          </div>
          <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
            {summary ? `${summary.soc.ingestedEvents} events ingested` : 'Tenant-isolated'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">
            {bn ? 'AI সক্ষমতা অবস্থা' : 'Agency AI Policy State'}
          </div>
          <div className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2 pt-1">
            {nationalGlobalActive || agencyAiSuspended ? (
              <>
                <ShieldAlert className="h-4 w-4 text-red-500 shrink-0" aria-hidden="true" />
                <span className="text-red-600 dark:text-red-400">
                  {nationalGlobalActive
                    ? bn
                      ? 'জাতীয় জরুরি বন্ধ'
                      : 'National Shutdown'
                    : bn
                      ? 'সংস্থা স্থগিত'
                      : 'Agency Suspended'}
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
                <span className="text-emerald-700 dark:text-emerald-400">
                  {bn ? 'নিয়ন্ত্রিত সক্রিয়' : 'Governed Active'}
                </span>
              </>
            )}
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            {nationalGlobalActive
              ? bn
                ? 'জাতীয় নির্দেশ সংস্থা থেকে বাতিল করা যাবে না'
                : 'National override locked'
              : bn
                ? 'ডিটারমিনিস্টিক নিয়ম সর্বদা সক্রিয়'
                : 'Deterministic fallback ready'}
          </div>
        </div>
      </div>

      {/* Agency-Scoped AI Isolation Control */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'সংস্থা-ভিত্তিক AI অ্যাক্সেস নিয়ন্ত্রণ (লেভেল ৪)' : 'Agency-Scoped AI Isolation Control (Level 4)'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] max-w-2xl">
              {bn
                ? 'সংস্থা অ্যাডমিনিস্ট্রেটর কেবল নিজস্ব সংস্থার AI ব্যবহার স্থগিত বা পুনরুদ্ধার করতে পারবেন। জাতীয় জরুরি বন্ধ চালু থাকলে সংস্থা তা পরিবর্তন করতে পারবে না।'
                : 'Agency Administrators can suspend AI execution solely for their own agency without impacting other ministries. National emergency restrictions always take precedence.'}
            </p>
          </div>
        </div>

        {nationalGlobalActive && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold">
                {bn ? 'জাতীয় গ্লোবাল AI জরুরি বন্ধ সক্রিয়' : 'National Global AI Emergency Shutdown Active'}
              </div>
              <div className="mt-0.5">
                {killSwitch?.global.reason} — {bn ? 'সংস্থা অ্যাডমিনিস্ট্রেটর এটি অতিক্রম করতে পারবেন না।' : 'Lower-level agency administrators cannot override this restriction.'}
              </div>
            </div>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`rounded-lg border px-3.5 py-2.5 text-xs ${
              feedback.kind === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 space-y-1">
            <label htmlFor="agency-ai-reason" className="block text-xs font-medium text-[var(--text-primary)]">
              {bn ? 'অপারেশনাল কারণ (অডিটের জন্য বাধ্যতামূলক)' : 'Operational Justification (Recorded in Audit Chain)'}
            </label>
            <input
              id="agency-ai-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                bn
                  ? 'যেমন: সন্দেহজনক প্রম্পট অ্যানোমালির কারণে সংস্থার AI সাময়িক স্থগিত'
                  : 'e.g., Suspending agency AI features during incident triage review'
              }
              className="w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!canManageAgencyAi || busy || agencyAiSuspended}
              onClick={() => void handleToggleAgencyAi(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{bn ? 'সংস্থার AI স্থগিত করুন' : 'Suspend Agency AI'}</span>
            </button>
            <button
              type="button"
              disabled={!canManageAgencyAi || busy || !agencyAiSuspended || (nationalGlobalActive && !isPlatformAdmin)}
              onClick={() => void handleToggleAgencyAi(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] hover:bg-[var(--surface)] disabled:opacity-50 text-xs font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সংস্থার AI চালু করুন' : 'Restore Agency AI'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Scoped Agency Functional Modules Directory */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          {bn ? 'সংস্থা-ভিত্তিক অপারেশনাল মডিউলসমূহ' : 'Agency-Scoped Operations & Compliance'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[
            {
              id: 'asset_registry',
              icon: Database,
              titleEn: 'Agency Asset Inventory',
              titleBn: 'সংস্থার অ্যাসেট ইনভেন্টরি',
              descEn: 'Manage registered endpoints, criticality tiers, and asset ownership.',
              descBn: 'নিবন্ধিত এন্ডপয়েন্ট, ক্রিটিক্যালিটি স্তর ও মালিকানা পরিচালনা করুন।',
            },
            {
              id: 'alerts',
              icon: ShieldAlert,
              titleEn: 'Agency Incidents & Alerts',
              titleBn: 'সংস্থার অ্যালার্ট ও ইনসিডেন্ট',
              descEn: 'Triage tenant-isolated security alerts and escalation tickets.',
              descBn: 'সংস্থা-বিচ্ছিন্ন সিকিউরিটি অ্যালার্ট ও ইনসিডেন্ট ট্রায়াজ করুন।',
            },
            {
              id: 'soc_siem',
              icon: Plug,
              titleEn: 'Integrations & Connectors',
              titleBn: 'ইন্টিগ্রেশন ও কানেক্টর অবস্থা',
              descEn: 'Inspect OCSF telemetry connectors and ingestion health.',
              descBn: 'OCSF টেলিমেট্রি কানেক্টর ও ইনজেশন স্বাস্থ্য পর্যবেক্ষণ করুন।',
            },
            {
              id: 'foundation',
              icon: Users,
              titleEn: 'Agency Users & Roles',
              titleBn: 'সংস্থার ব্যবহারকারী ও রোল',
              descEn: 'Review role bindings, access requests, and MFA posture.',
              descBn: 'রোল বাইন্ডিং, অ্যাক্সেস অনুরোধ ও MFA অবস্থান পর্যালোচনা করুন।',
            },
            {
              id: 'compliance',
              icon: FileCheck2,
              titleEn: 'Reports & Compliance Evidence',
              titleBn: 'রিপোর্ট ও কমপ্লায়েন্স প্রমাণপত্র',
              descEn: 'Verify ISO 27001, BB-ICT, and HMAC-signed compliance attestations.',
              descBn: 'ISO 27001, BB-ICT ও স্বাক্ষরিত কমপ্লায়েন্স অ্যাটাস্টেশন যাচাই করুন।',
            },
            {
              id: 'audit',
              icon: Activity,
              titleEn: 'Agency Audit History',
              titleBn: 'সংস্থার অডিট ইতিহাস',
              descEn: 'Inspect tamper-evident SHA-256 WORM operator audit records.',
              descBn: 'অপরিবর্তনীয় SHA-256 WORM অডিট রেকর্ড পরিদর্শন করুন।',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigateTab?.(card.id)}
                className="text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] hover:border-blue-500/60 p-4 space-y-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-xs">
                  <Icon className="h-4 w-4 text-blue-500 shrink-0" aria-hidden="true" />
                  <span>{bn ? card.titleBn : card.titleEn}</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {bn ? card.descBn : card.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
