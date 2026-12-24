"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Info,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import type {
  AiForensicBrief,
  AlertRecord,
  AlertSeverity,
  AlertStatus,
  AuditLogEntry,
  TriageTargetStatus,
} from "@/lib/contracts";

interface AlertsWorkbenchProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

const STATUS_TABS: Array<"all" | AlertStatus> = [
  "all",
  "open",
  "triaged",
  "in_progress",
  "resolved",
  "false_positive",
];

const TRIAGE_OPTIONS: TriageTargetStatus[] = [
  "triaged",
  "in_progress",
  "resolved",
  "false_positive",
];

function severityAccent(severity: AlertSeverity): string {
  switch (severity) {
    case "critical":
      return "text-rose-400";
    case "high":
      return "text-orange-400";
    case "medium":
      return "text-amber-300";
    case "low":
      return "text-emerald-400";
    default:
      return "text-slate-400";
  }
}

function formatUtc(iso: string): string {
  try {
    return new Date(iso).toISOString().replace("T", " ").slice(0, 19);
  } catch {
    return iso;
  }
}

export function AlertsWorkbench({
  refreshSignal,
  onRefreshingChange,
}: AlertsWorkbenchProps) {
  const { locale, dict, activeTenantId, capabilities, authHeaders, signOut } =
    useConsoleSession();

  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | AlertStatus>("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | AlertSeverity>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  const [triageStatus, setTriageStatus] = useState<TriageTargetStatus>("triaged");
  const [triageNote, setTriageNote] = useState("");
  const [triageSaving, setTriageSaving] = useState(false);
  const [triageFeedback, setTriageFeedback] = useState<{
    type: "success" | "error";
    message: string;
    auditHash?: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{
    brief: AiForensicBrief;
    auditHash?: string;
  } | null>(null);

  const loadAlerts = useCallback(async () => {
    if (!activeTenantId) {
      setAlerts([]);
      setLoading(false);
      setError("No tenant UUID is active for this session.");
      return;
    }

    setLoading(true);
    onRefreshingChange(true);
    setError(null);

    const query = new URLSearchParams({ tenant_id: activeTenantId });
    if (statusFilter !== "all") {
      query.set("status", statusFilter);
    }

    try {
      const res = await fetch(`/api/console/alerts?${query.toString()}`, {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store",
      });

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        alerts?: AlertRecord[];
        detail?: string;
      } | null;

      if (!res.ok) {
        setError(payload?.detail || `Upstream returned HTTP ${res.status}.`);
        setAlerts([]);
      } else {
        const list = Array.isArray(payload?.alerts) ? payload.alerts : [];
        setAlerts(list);
        setSelectedAlertId((prev) =>
          prev && list.some((a) => a.alert_id === prev) ? prev : list[0]?.alert_id ?? null
        );
      }
    } catch {
      setError("Network failure while contacting Console BFF for alerts.");
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [activeTenantId, statusFilter, authHeaders, signOut, onRefreshingChange]);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts, refreshSignal]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alerts.filter((alert) => {
      if (severityFilter !== "all" && alert.severity !== severityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        alert.title_en.toLowerCase().includes(q) ||
        alert.title_bn.toLowerCase().includes(q) ||
        alert.rule_id.toLowerCase().includes(q) ||
        alert.alert_id.toLowerCase().includes(q) ||
        alert.mitre_techniques.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [alerts, severityFilter, searchQuery]);

  const selectedAlert = useMemo(
    () => filteredAlerts.find((a) => a.alert_id === selectedAlertId) ?? null,
    [filteredAlerts, selectedAlertId]
  );

  useEffect(() => {
    if (selectedAlert) {
      const nextTarget: TriageTargetStatus =
        selectedAlert.status === "open"
          ? "triaged"
          : (selectedAlert.status as TriageTargetStatus);
      setTriageStatus(nextTarget);
      setTriageFeedback(null);
      setAiError(null);
      setAiResult(null);
    }
  }, [selectedAlert]);

  async function handleGenerateAiBrief() {
    if (!selectedAlert || !activeTenantId) return;
    setAiLoading(true);
    setAiError(null);

    try {
      const res = await fetch(
        `/api/console/alerts/${encodeURIComponent(selectedAlert.alert_id)}/analyze`,
        {
          method: "POST",
          headers: {
            ...authHeaders(),
            "Content-Type": "application/json",
            "X-Request-Id": crypto.randomUUID(),
          },
          body: JSON.stringify({ tenant_id: activeTenantId }),
        }
      );

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        brief?: AiForensicBrief;
        audit_entry?: AuditLogEntry;
        detail?: string;
      } | null;

      if (!res.ok || !payload?.brief) {
        setAiError(payload?.detail || `AI forensic analysis failed (HTTP ${res.status}).`);
        return;
      }

      setAiResult({
        brief: payload.brief,
        auditHash: payload.audit_entry?.entry_hash,
      });
    } catch {
      setAiError("Network failure while contacting Console BFF for local AI analysis.");
    } finally {
      setAiLoading(false);
    }
  }

  const severityCounts = useMemo(() => {
    return alerts.reduce(
      (acc, item) => {
        if (item.severity === "critical") acc.critical += 1;
        if (item.severity === "high") acc.high += 1;
        if (item.status === "open") acc.open += 1;
        return acc;
      },
      { critical: 0, high: 0, open: 0 }
    );
  }, [alerts]);

  async function handleTriageSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAlert || !activeTenantId) return;

    setTriageSaving(true);
    setTriageFeedback(null);

    try {
      const res = await fetch(
        `/api/console/alerts/${encodeURIComponent(selectedAlert.alert_id)}/triage`,
        {
          method: "PATCH",
          headers: {
            ...authHeaders(),
            "Content-Type": "application/json",
            "X-Request-Id": crypto.randomUUID(),
          },
          body: JSON.stringify({
            tenant_id: activeTenantId,
            status: triageStatus,
            note: triageNote.trim(),
          }),
        }
      );

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        alert?: AlertRecord;
        audit_entry?: AuditLogEntry;
        detail?: string;
      } | null;

      if (!res.ok || !payload?.alert) {
        setTriageFeedback({
          type: "error",
          message: payload?.detail || `Triage update rejected (HTTP ${res.status}).`,
        });
        return;
      }

      setAlerts((prev) =>
        prev.map((item) =>
          item.alert_id === payload.alert!.alert_id ? payload.alert! : item
        )
      );
      setTriageNote("");
      setTriageFeedback({
        type: "success",
        message: `${dict.alerts.triageSuccessPrefix} (${dict.statuses[payload.alert.status]}).`,
        auditHash: payload.audit_entry?.entry_hash,
      });
    } catch {
      setTriageFeedback({
        type: "error",
        message: "Network failure while submitting triage update.",
      });
    } finally {
      setTriageSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {dict.alerts.heading}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{dict.alerts.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
          <span>
            {dict.alerts.countLabel}:{" "}
            <strong className="font-mono-tabular text-[var(--text-primary)]">{alerts.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {dict.statuses.open}:{" "}
            <strong className="font-mono-tabular text-emerald-500 dark:text-emerald-400">{severityCounts.open}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {dict.severities.critical}:{" "}
            <strong className="font-mono-tabular text-rose-500 dark:text-rose-400">{severityCounts.critical}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {dict.severities.high}:{" "}
            <strong className="font-mono-tabular text-orange-500 dark:text-orange-400">{severityCounts.high}</strong>
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filter alerts by status"
          className="flex flex-nowrap overflow-x-auto sm:inline-flex sm:flex-wrap items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-1"
        >
          {STATUS_TABS.map((statusKey) => {
            const active = statusFilter === statusKey;
            const label =
              statusKey === "all" ? dict.alerts.filterAll : dict.statuses[statusKey];
            return (
              <button
                key={statusKey}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setStatusFilter(statusKey)}
                className={`min-h-[38px] sm:min-h-[30px] rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] ring-1 ring-[var(--border-strong)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={dict.alerts.searchPlaceholder}
              className="w-full min-h-[44px] sm:min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-base sm:text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none sm:w-64"
            />
          </div>

          <select
            aria-label={dict.alerts.severityFilterLabel}
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as "all" | AlertSeverity)}
            className="min-h-[44px] sm:min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-base sm:text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="all">
              {dict.alerts.severityFilterLabel}: {dict.alerts.filterAll}
            </option>
            <option value="critical">{dict.severities.critical}</option>
            <option value="high">{dict.severities.high}</option>
            <option value="medium">{dict.severities.medium}</option>
            <option value="low">{dict.severities.low}</option>
            <option value="info">{dict.severities.info}</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-rose-500/40 bg-rose-950/25 p-4 text-xs text-rose-200"
        >
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <div className="font-semibold">{dict.alerts.errorTitle}</div>
            <p className="mt-0.5 text-rose-200/85">{error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
          {loading ? (
            <div className="divide-y divide-[var(--border-subtle)] p-4 space-y-3">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="pt-3 first:pt-0">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--surface-secondary)]" />
                  <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[var(--surface-secondary)]" />
                </div>
              ))}
            </div>
          ) : filteredAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <ShieldCheck className="h-8 w-8 text-slate-500" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                {alerts.length === 0 && statusFilter === "all" && severityFilter === "all" && !searchQuery.trim()
                  ? dict.alerts.noAlertsIngestedTitle
                  : dict.alerts.emptyTitle}
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
                {alerts.length === 0 && statusFilter === "all" && severityFilter === "all" && !searchQuery.trim()
                  ? dict.alerts.noAlertsIngestedBody
                  : dict.alerts.emptyBody}
              </p>
              {(statusFilter !== "all" || severityFilter !== "all" || searchQuery.trim().length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setSeverityFilter("all");
                    setSearchQuery("");
                  }}
                  className="mt-4 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  {dict.alerts.resetFiltersButton}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Responsive Alert Cards (<md) */}
              <div className="md:hidden divide-y divide-[var(--border-subtle)]">
                {filteredAlerts.map((alert) => {
                  const selected = alert.alert_id === selectedAlertId;
                  const primaryTitle = locale === "bn" ? alert.title_bn : alert.title_en;
                  return (
                    <button
                      key={alert.alert_id}
                      type="button"
                      onClick={() => setSelectedAlertId(alert.alert_id)}
                      aria-pressed={selected}
                      className={`w-full min-h-[44px] p-3.5 text-left space-y-1.5 transition-colors cursor-pointer ${
                        selected
                          ? "bg-emerald-500/10 border-l-2 border-l-[var(--accent-primary)]"
                          : "hover:bg-[var(--surface-secondary)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`inline-flex items-center gap-1.5 font-semibold ${severityAccent(alert.severity)}`}>
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          {dict.severities[alert.severity]}
                        </span>
                        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                          {dict.statuses[alert.status]}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                        {primaryTitle}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                        <span className="truncate">{alert.rule_id}</span>
                        <span>{formatUtc(alert.detected_at)}</span>
                      </div>
                      {alert.mitre_techniques.length > 0 && (
                        <div className="font-mono-tabular text-[11px] text-emerald-600 dark:text-emerald-400">
                          {alert.mitre_techniques.join(", ")}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Tablet & Desktop Keyboard-Accessible Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      <th scope="col" className="px-4 py-3">{dict.alerts.columns.severity}</th>
                      <th scope="col" className="px-4 py-3">{dict.alerts.columns.alertTitle}</th>
                      <th scope="col" className="px-4 py-3">{dict.alerts.columns.mitre}</th>
                      <th scope="col" className="px-4 py-3">{dict.alerts.columns.status}</th>
                      <th scope="col" className="px-4 py-3">{dict.alerts.columns.detectedAt}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredAlerts.map((alert) => {
                      const selected = alert.alert_id === selectedAlertId;
                      const primaryTitle = locale === "bn" ? alert.title_bn : alert.title_en;
                      return (
                        <tr
                          key={alert.alert_id}
                          tabIndex={0}
                          aria-selected={selected}
                          onClick={() => setSelectedAlertId(alert.alert_id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedAlertId(alert.alert_id);
                            }
                          }}
                          className={`cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent-primary)] ${
                            selected
                              ? "bg-emerald-500/10"
                              : "hover:bg-[var(--surface-secondary)]"
                          }`}
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-semibold">
                            <span className={`inline-flex items-center gap-1.5 ${severityAccent(alert.severity)}`}>
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                              {dict.severities[alert.severity]}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-[var(--text-primary)]">{primaryTitle}</div>
                            <div className="font-mono-tabular mt-0.5 text-[11px] text-[var(--text-muted)]">
                              {alert.rule_id}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-[11px] text-emerald-600 dark:text-emerald-400">
                            {alert.mitre_techniques.join(", ") || "—"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-[var(--text-secondary)]">
                            {dict.statuses[alert.status]}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {formatUtc(alert.detected_at)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <aside className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
          {!selectedAlert ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center text-center text-xs text-[var(--text-secondary)]">
              <Info className="h-6 w-6 text-[var(--text-muted)]" aria-hidden="true" />
              <p className="mt-2 max-w-xs leading-relaxed">{dict.alerts.selectPrompt}</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`font-semibold ${severityAccent(selectedAlert.severity)}`}>
                    {dict.severities[selectedAlert.severity]}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                    {dict.statuses[selectedAlert.status]}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                  {locale === "bn" ? selectedAlert.title_bn : selectedAlert.title_en}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {dict.alerts.bilingualTitleLabel}:{" "}
                  <span className="text-[var(--text-primary)]">
                    {locale === "bn" ? selectedAlert.title_en : selectedAlert.title_bn}
                  </span>
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--text-muted)]">{dict.alerts.alertIdLabel}</dt>
                  <dd className="font-mono-tabular mt-0.5 break-all text-[var(--text-primary)]">
                    {selectedAlert.alert_id}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">{dict.alerts.ruleVersionLabel}</dt>
                  <dd className="font-mono-tabular mt-0.5 text-[var(--text-primary)]">
                    {selectedAlert.rule_id} · v{selectedAlert.rule_version}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[var(--text-muted)]">{dict.alerts.columns.mitre}</dt>
                  <dd className="font-mono-tabular mt-0.5 text-emerald-600 dark:text-emerald-400">
                    {selectedAlert.mitre_techniques.join(" · ") || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[var(--text-muted)]">{dict.alerts.sourceEventsLabel}</dt>
                  <dd className="font-mono-tabular mt-1 space-y-1 text-[11px] text-[var(--text-secondary)] break-all">
                    {selectedAlert.source_event_ids.map((eid) => (
                      <div key={eid}>{eid}</div>
                    ))}
                  </dd>
                </div>
              </dl>

              <div className="flex items-start gap-2 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-200">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>{dict.alerts.aiAdvisoryNotice}</span>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    <Cpu className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    <span>{dict.alerts.ai.heading}</span>
                  </h3>
                  {capabilities?.canAnalyzeAi && (
                    <button
                      type="button"
                      onClick={() => void handleGenerateAiBrief()}
                      disabled={aiLoading}
                      className="min-h-[38px] sm:min-h-[30px] rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                      {aiLoading
                        ? dict.alerts.ai.generatingButton
                        : dict.alerts.ai.generateButton}
                    </button>
                  )}
                </div>

                {!capabilities?.canAnalyzeAi && (
                  <p className="text-xs text-[var(--text-secondary)]">{dict.alerts.ai.readOnlyNotice}</p>
                )}

                {aiError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-950/25 px-3 py-2.5 text-xs text-rose-200"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                    <span>{aiError}</span>
                  </div>
                )}

                {aiResult && (
                  <div className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {dict.alerts.ai.modeLabels[aiResult.brief.inference_mode]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">
                        {aiResult.brief.provider}/{aiResult.brief.model}
                      </span>
                    </div>

                    {aiResult.brief.fallback_used && (
                      <div className="rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                        {dict.alerts.ai.fallbackNoticePrefix}
                        {aiResult.brief.fallback_reason
                          ? `: ${aiResult.brief.fallback_reason}`
                          : ""}
                      </div>
                    )}

                    {aiResult.brief.guardrails.prompt_injection_detected && (
                      <div className="flex items-start gap-2 rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-800 dark:text-rose-200">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                        <div>
                          <div className="font-semibold">
                            {dict.alerts.ai.injectionWarningTitle}
                          </div>
                          <div className="font-mono-tabular mt-0.5">
                            {aiResult.brief.guardrails.matched_patterns.join(", ")}
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">
                        {dict.alerts.ai.summaryLabel}
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                        {locale === "bn"
                          ? aiResult.brief.summary_bn
                          : aiResult.brief.summary_en}
                      </p>
                    </div>

                    <div>
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">
                        {dict.alerts.ai.actionsLabel}
                      </div>
                      <ol className="mt-1 list-decimal space-y-1 pl-4 text-[var(--text-primary)]">
                        {(locale === "bn"
                          ? aiResult.brief.recommended_actions_bn
                          : aiResult.brief.recommended_actions_en
                        ).map((step, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="border-t border-[var(--border-subtle)] pt-2.5 text-[11px] text-[var(--text-secondary)]">
                      <div>
                        {dict.alerts.ai.citationsLabel}:{" "}
                        <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                          {aiResult.brief.cited_event_ids.join(", ") || "—"}
                        </span>
                      </div>
                      {aiResult.auditHash && (
                        <div className="font-mono-tabular mt-1 break-all text-emerald-600 dark:text-emerald-400">
                          {dict.alerts.ai.auditCommittedLabel}: {aiResult.auditHash}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {dict.alerts.triageHeading}
                </h3>

                {!capabilities?.canTriageAlerts ? (
                  <div className="mt-3 flex items-start gap-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-secondary)]">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                    <p className="leading-relaxed">{dict.alerts.triageReadOnlyNotice}</p>
                  </div>
                ) : (
                  <form onSubmit={handleTriageSubmit} className="mt-3 space-y-3">
                    <div>
                      <label
                        htmlFor="triage-status"
                        className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
                      >
                        {dict.alerts.newStatusLabel}
                      </label>
                      <select
                        id="triage-status"
                        value={triageStatus}
                        onChange={(e) => setTriageStatus(e.target.value as TriageTargetStatus)}
                        className="w-full min-h-[44px] sm:min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-base sm:text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      >
                        {TRIAGE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {dict.statuses[opt]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="triage-note"
                        className="mb-1 block text-xs font-medium text-[var(--text-primary)]"
                      >
                        {dict.alerts.noteLabel}
                      </label>
                      <textarea
                        id="triage-note"
                        rows={3}
                        maxLength={500}
                        value={triageNote}
                        onChange={(e) => setTriageNote(e.target.value)}
                        placeholder={dict.alerts.notePlaceholder}
                        className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-base sm:text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>

                    {triageFeedback && (
                      <div
                        role="status"
                        className={`rounded-md border px-3 py-2.5 text-xs ${
                          triageFeedback.type === "success"
                            ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                            : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {triageFeedback.type === "success" ? (
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p>{triageFeedback.message}</p>
                            {triageFeedback.auditHash && (
                              <p className="font-mono-tabular mt-1 break-all text-[11px] text-emerald-600 dark:text-emerald-300">
                                {dict.alerts.auditHashLabel}: {triageFeedback.auditHash}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={triageSaving}
                      className="w-full min-h-[44px] sm:min-h-[38px] rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                      {triageSaving ? dict.alerts.submittingTriage : dict.alerts.submitTriage}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
