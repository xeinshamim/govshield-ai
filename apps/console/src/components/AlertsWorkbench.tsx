"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Info,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import {
  ConsoleErrorState,
  ConsoleLoadingSkeleton,
  ConsoleSeverityBadge,
} from "@/components/ui/ConsolePrimitives";
import type {
  AiForensicBrief,
  AlertRecord,
  AlertSeverity,
  AlertStatus,
  AuditLogEntry,
  ShiftHandoverRecord,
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
      return "text-[var(--status-danger)]";
    case "high":
      return "text-[var(--status-high)]";
    case "medium":
      return "text-[var(--status-warning)]";
    case "low":
      return "text-[var(--status-success)]";
    default:
      return "text-[var(--text-muted)]";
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

  const [shiftsOpen, setShiftsOpen] = useState(false);
  const [shifts, setShifts] = useState<ShiftHandoverRecord[]>([]);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [shiftsError, setShiftsError] = useState<string | null>(null);
  const [shiftCode, setShiftCode] = useState("ALPHA-DAY");
  const [incomingAnalyst, setIncomingAnalyst] = useState("");
  const [handoverNotes, setHandoverNotes] = useState("");
  const [shiftSaving, setShiftSaving] = useState(false);
  const [shiftFeedback, setShiftFeedback] = useState<{
    type: "success" | "error";
    message: string;
    entryHash?: string;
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

  const loadShiftHandovers = useCallback(async () => {
    if (!activeTenantId) return;
    setShiftsLoading(true);
    setShiftsError(null);
    try {
      const res = await fetch(
        `/api/console/siem/shifts?tenant_id=${encodeURIComponent(activeTenantId)}`,
        {
          method: "GET",
          headers: authHeaders(),
          cache: "no-store",
        }
      );
      if (res.status === 401) {
        signOut();
        return;
      }
      const payload = (await res.json().catch(() => null)) as {
        handovers?: ShiftHandoverRecord[];
        detail?: string;
      } | null;
      if (!res.ok) {
        setShiftsError(payload?.detail || `HTTP ${res.status}`);
        return;
      }
      setShifts(Array.isArray(payload?.handovers) ? payload.handovers : []);
    } catch {
      setShiftsError("Network failure while loading Track A shift handovers.");
    } finally {
      setShiftsLoading(false);
    }
  }, [activeTenantId, authHeaders, signOut]);

  useEffect(() => {
    if (shiftsOpen) {
      void loadShiftHandovers();
    }
  }, [shiftsOpen, loadShiftHandovers, refreshSignal]);

  async function handleRecordShiftHandover(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeTenantId) return;
    setShiftSaving(true);
    setShiftFeedback(null);
    try {
      const res = await fetch("/api/console/siem/shifts", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
          "X-Request-Id": crypto.randomUUID(),
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          tenant_id: activeTenantId,
          shift_code: shiftCode.trim(),
          incoming_analyst: incomingAnalyst.trim(),
          open_critical_count: severityCounts.critical,
          open_high_count: severityCounts.high,
          handover_notes: handoverNotes.trim(),
        }),
      });
      if (res.status === 401) {
        signOut();
        return;
      }
      const payload = (await res.json().catch(() => null)) as {
        handover?: ShiftHandoverRecord;
        detail?: string;
      } | null;
      if (!res.ok || !payload?.handover) {
        setShiftFeedback({
          type: "error",
          message: payload?.detail || `Shift handover rejected (HTTP ${res.status}).`,
        });
        return;
      }
      setShifts((prev) => [payload.handover!, ...prev]);
      setIncomingAnalyst("");
      setHandoverNotes("");
      setShiftFeedback({
        type: "success",
        message: dict.alerts.shifts.recordedSuccess,
        entryHash: payload.handover.entry_hash,
      });
    } catch {
      setShiftFeedback({
        type: "error",
        message: "Network failure while recording Track A shift handover.",
      });
    } finally {
      setShiftSaving(false);
    }
  }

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

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-secondary)]">
          <span>
            {dict.alerts.countLabel}:{" "}
            <strong className="font-mono-tabular text-[var(--text-primary)]">{alerts.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {dict.statuses.open}:{" "}
            <strong className="font-mono-tabular text-[var(--status-success)]">{severityCounts.open}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {dict.severities.critical}:{" "}
            <strong className="font-mono-tabular text-[var(--status-danger)]">{severityCounts.critical}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {dict.severities.high}:{" "}
            <strong className="font-mono-tabular text-[var(--status-high)]">{severityCounts.high}</strong>
          </span>
          <button
            type="button"
            onClick={() => setShiftsOpen((prev) => !prev)}
            aria-expanded={shiftsOpen}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{shiftsOpen ? dict.alerts.shifts.toggleHide : dict.alerts.shifts.toggleShow}</span>
          </button>
        </div>
      </div>

      {shiftsOpen && (
        <section
          aria-label={dict.alerts.shifts.heading}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
        >
          <div className="flex flex-col gap-1 border-b border-[var(--border-subtle)] pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {dict.alerts.shifts.heading}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {dict.alerts.shifts.subtitle}
              </p>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              {dict.alerts.shifts.wormChainNotice}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {!capabilities?.canTriageAlerts ? (
                <div className="flex items-start gap-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-secondary)]">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
                  <p className="leading-relaxed">{dict.alerts.shifts.readOnlyNotice}</p>
                </div>
              ) : (
                <form onSubmit={handleRecordShiftHandover} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="shift-code-input" className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                        {dict.alerts.shifts.shiftCodeLabel}
                      </label>
                      <input
                        id="shift-code-input"
                        type="text"
                        required
                        minLength={2}
                        maxLength={32}
                        value={shiftCode}
                        onChange={(e) => setShiftCode(e.target.value)}
                        className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="incoming-analyst-input" className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                        {dict.alerts.shifts.incomingAnalystLabel}
                      </label>
                      <input
                        id="incoming-analyst-input"
                        type="text"
                        required
                        minLength={2}
                        maxLength={128}
                        value={incomingAnalyst}
                        onChange={(e) => setIncomingAnalyst(e.target.value)}
                        placeholder="analyst.sultana"
                        className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                    <span>
                      {dict.alerts.shifts.criticalCountLabel}:{" "}
                      <strong className="font-mono-tabular text-[var(--status-danger)]">{severityCounts.critical}</strong>
                    </span>
                    <span>
                      {dict.alerts.shifts.highCountLabel}:{" "}
                      <strong className="font-mono-tabular text-[var(--status-high)]">{severityCounts.high}</strong>
                    </span>
                  </div>

                  <div>
                    <label htmlFor="shift-notes-input" className="mb-1 block text-xs font-medium text-[var(--text-primary)]">
                      {dict.alerts.shifts.notesLabel}
                    </label>
                    <textarea
                      id="shift-notes-input"
                      rows={3}
                      required
                      minLength={5}
                      maxLength={1000}
                      value={handoverNotes}
                      onChange={(e) => setHandoverNotes(e.target.value)}
                      placeholder={dict.alerts.shifts.notesPlaceholder}
                      className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>

                  {shiftFeedback && (
                    <div
                      role="status"
                      className={`rounded-md border px-3 py-2 text-xs ${
                        shiftFeedback.type === "success"
                          ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]"
                          : "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                      }`}
                    >
                      <p>{shiftFeedback.message}</p>
                      {shiftFeedback.entryHash && (
                        <p className="mt-1 break-all font-mono-tabular">
                          {shiftFeedback.entryHash}
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={shiftSaving}
                    className="w-full min-h-[38px] rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
                  >
                    {shiftSaving ? dict.alerts.shifts.submittingButton : dict.alerts.shifts.submitButton}
                  </button>
                </form>
              )}
            </div>

            <div className="lg:col-span-7">
              {shiftsLoading ? (
                <ConsoleLoadingSkeleton rows={3} />
              ) : shiftsError ? (
                <ConsoleErrorState
                  title={dict.alerts.shifts.heading}
                  message={shiftsError}
                  onRetry={() => void loadShiftHandovers()}
                />
              ) : shifts.length === 0 ? (
                <div className="flex min-h-36 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-6 text-center text-xs text-[var(--text-secondary)]">
                  {dict.alerts.shifts.emptyText}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {shifts.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                          {item.shift_code} · {item.outgoing_operator} → {item.incoming_analyst}
                        </span>
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          {formatUtc(item.recorded_at)}
                        </span>
                      </div>
                      <p className="leading-relaxed text-[var(--text-secondary)]">
                        {item.handover_notes}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[var(--text-muted)]">
                        <span>
                          CRIT:{item.open_critical_count} · HIGH:{item.open_high_count}
                        </span>
                        <span className="truncate max-w-xs text-[var(--accent-primary)]">
                          sha256:{item.entry_hash.slice(0, 16)}…
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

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
        <ConsoleErrorState
          title={dict.alerts.errorTitle}
          message={error}
          onRetry={() => void loadAlerts()}
          retryLabel={locale === "bn" ? "পুনরায় চেষ্টা" : "Retry"}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
          {loading ? (
            <div className="p-4">
              <ConsoleLoadingSkeleton rows={4} />
            </div>
          ) : filteredAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <ShieldCheck className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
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
                          ? "bg-[var(--accent-subtle)] ring-1 ring-inset ring-[var(--accent-primary)]/40"
                          : "hover:bg-[var(--surface-secondary)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <ConsoleSeverityBadge level={alert.severity} label={dict.severities[alert.severity]} bn={locale === "bn"} />
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                          {dict.statuses[alert.status]}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                        {primaryTitle}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-[var(--text-muted)]">
                        <span className="truncate">{alert.rule_id}</span>
                        <span>{formatUtc(alert.detected_at)}</span>
                      </div>
                      {alert.mitre_techniques.length > 0 && (
                        <div className="font-mono-tabular text-xs text-[var(--accent-primary)]">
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
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--text-secondary)]">
                      <th scope="col" className="px-4 py-2.5">{dict.alerts.columns.severity}</th>
                      <th scope="col" className="px-4 py-2.5">{dict.alerts.columns.alertTitle}</th>
                      <th scope="col" className="px-4 py-2.5">{dict.alerts.columns.mitre}</th>
                      <th scope="col" className="px-4 py-2.5">{dict.alerts.columns.status}</th>
                      <th scope="col" className="px-4 py-2.5">{dict.alerts.columns.detectedAt}</th>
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
                              ? "bg-[var(--accent-subtle)]"
                              : "hover:bg-[var(--surface-secondary)]"
                          }`}
                        >
                          <td className="whitespace-nowrap px-4 py-2.5 font-semibold">
                            <span className={`inline-flex items-center gap-1.5 ${severityAccent(alert.severity)}`}>
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                              {dict.severities[alert.severity]}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-medium text-[var(--text-primary)]">{primaryTitle}</div>
                            <div className="font-mono-tabular mt-0.5 text-xs text-[var(--text-muted)]">
                              {alert.rule_id}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono-tabular text-xs text-[var(--accent-primary)]">
                            {alert.mitre_techniques.join(", ") || "—"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-[var(--text-secondary)]">
                            {dict.statuses[alert.status]}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono-tabular text-xs text-[var(--text-muted)]">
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
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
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
                  <dd className="font-mono-tabular mt-0.5 text-[var(--accent-primary)]">
                    {selectedAlert.mitre_techniques.join(" · ") || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[var(--text-muted)]">{dict.alerts.sourceEventsLabel}</dt>
                  <dd className="font-mono-tabular mt-1 space-y-1 text-xs text-[var(--text-secondary)] break-all">
                    {selectedAlert.source_event_ids.map((eid) => (
                      <div key={eid}>{eid}</div>
                    ))}
                  </dd>
                </div>
              </dl>

              <div className="flex items-start gap-2 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2.5 text-xs text-[var(--status-success)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{dict.alerts.aiAdvisoryNotice}</span>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    <Cpu className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>{dict.alerts.ai.heading}</span>
                  </h3>
                  {capabilities?.canAnalyzeAi && (
                    <button
                      type="button"
                      onClick={() => void handleGenerateAiBrief()}
                      disabled={aiLoading}
                      className="min-h-[38px] sm:min-h-[32px] rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-success)] transition-colors hover:bg-[var(--accent-subtle)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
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
                  <ConsoleErrorState
                    title={locale === "bn" ? "AI বিশ্লেষণ ত্রুটি" : "AI Analysis Error"}
                    message={aiError}
                  />
                )}

                {aiResult && (
                  <div className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--accent-primary)]">
                        {dict.alerts.ai.modeLabels[aiResult.brief.inference_mode]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">
                        {aiResult.brief.provider}/{aiResult.brief.model}
                      </span>
                    </div>

                    {aiResult.brief.fallback_used && (
                      <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-2 text-xs text-[var(--status-warning)]">
                        {dict.alerts.ai.fallbackNoticePrefix}
                        {aiResult.brief.fallback_reason
                          ? `: ${aiResult.brief.fallback_reason}`
                          : ""}
                      </div>
                    )}

                    {aiResult.brief.guardrails.prompt_injection_detected && (
                      <div className="flex items-start gap-2 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-2 text-xs text-[var(--status-danger)]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                      <div className="text-xs font-medium text-[var(--text-muted)]">
                        {dict.alerts.ai.summaryLabel}
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                        {locale === "bn"
                          ? aiResult.brief.summary_bn
                          : aiResult.brief.summary_en}
                      </p>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-[var(--text-muted)]">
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

                    <div className="border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-secondary)]">
                      <div>
                        {dict.alerts.ai.citationsLabel}:{" "}
                        <span className="font-mono-tabular text-[var(--accent-primary)]">
                          {aiResult.brief.cited_event_ids.join(", ") || "—"}
                        </span>
                      </div>
                      {aiResult.auditHash && (
                        <div className="font-mono-tabular mt-1 break-all text-[var(--accent-primary)]">
                          {dict.alerts.ai.auditCommittedLabel}: {aiResult.auditHash}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                  {dict.alerts.triageHeading}
                </h3>

                {!capabilities?.canTriageAlerts ? (
                  <div className="mt-3 flex items-start gap-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-secondary)]">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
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
                            ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]"
                            : "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {triageFeedback.type === "success" ? (
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p>{triageFeedback.message}</p>
                            {triageFeedback.auditHash && (
                              <p className="font-mono-tabular mt-1 break-all text-xs">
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
