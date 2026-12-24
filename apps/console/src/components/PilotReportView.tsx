"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Info,
  Lock,
  XCircle,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import {
  normalizeUnifiedPilotReport,
  type AuditLogEntry,
  type PilotExecutiveReport,
  type PilotTrack,
} from "@/lib/contracts";

interface PilotReportViewProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

export function PilotReportView({
  refreshSignal,
  onRefreshingChange,
}: PilotReportViewProps) {
  const { locale, dict, activeTenantId, authHeaders, signOut } = useConsoleSession();
  const [track, setTrack] = useState<PilotTrack>("bank_revenue_track");
  const [report, setReport] = useState<PilotExecutiveReport | null>(null);
  const [auditHash, setAuditHash] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      setError("No tenant UUID is active for pilot report generation.");
      return;
    }

    setLoading(true);
    onRefreshingChange(true);
    setForbiddenMessage(null);
    setError(null);

    try {
      const res = await fetch(
        `/api/console/pilots/report?tenant_id=${encodeURIComponent(
          activeTenantId
        )}&track=${encodeURIComponent(track)}`,
        {
          method: "GET",
          headers: {
            ...authHeaders(),
            "X-Request-Id": crypto.randomUUID(),
          },
          cache: "no-store",
        }
      );

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        report?: PilotExecutiveReport;
        audit_entry?: AuditLogEntry;
        detail?: string;
      } | null;

      if (res.status === 403) {
        setForbiddenMessage(payload?.detail || dict.pilots.forbiddenBody);
        setReport(null);
        setAuditHash(null);
        return;
      }

      if (!res.ok || !payload?.report) {
        setError(payload?.detail || `Pilot report request failed (HTTP ${res.status}).`);
        return;
      }

      setReport(normalizeUnifiedPilotReport(payload.report));
      setAuditHash(payload.audit_entry?.entry_hash ?? null);
    } catch {
      setError("Network failure while fetching executive pilot readiness report.");
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [activeTenantId, track, authHeaders, signOut, dict.pilots.forbiddenBody, onRefreshingChange]);

  useEffect(() => {
    void loadReport();
  }, [loadReport, refreshSignal]);

  function handleExportJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `govshield-pilot-report-${report.track.track_id}-${report.tenant_id.slice(
      0,
      8
    )}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const aiTotal = report?.kpis.ai_analyses_recorded ?? 0;
  const aiReviewed = report?.kpis.ai_analyses_reviewed ?? 0;
  const wormEntries = report?.kpis.worm_audit_entries ?? 0;
  const wormValid = Boolean(report?.kpis.worm_chain_valid) && wormEntries > 0;
  const wormLabel =
    report?.kpis.worm_status_label ??
    (wormValid
      ? `VALID (${wormEntries} entries)`
      : wormEntries === 0
        ? "NO ENTRIES (0 entries)"
        : `BROKEN (${wormEntries} entries)`);
  const verifiedAssets = report?.kpis.verified_assets ?? 0;
  const totalAssets = report?.kpis.total_assets ?? 0;
  const isEmptyTelemetry =
    report !== null &&
    report.kpis.total_alerts === 0 &&
    wormEntries === 0 &&
    totalAssets === 0 &&
    aiTotal === 0;
  const passedGates =
    report?.gate_g6_readiness.passed_gates ??
    report?.gate_g6_readiness.checks.filter((c) => c.passed).length ??
    0;
  const totalGates =
    report?.gate_g6_readiness.total_gates ?? report?.gate_g6_readiness.checks.length ?? 0;
  const readinessPct =
    report?.gate_g6_readiness.overall_readiness_pct ??
    (totalGates > 0 ? Math.round((passedGates / totalGates) * 100) : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-50">
            {dict.pilots.heading}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{dict.pilots.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Select pilot track"
            className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-1"
          >
            {(
              [
                { id: "bank_revenue_track", label: dict.pilots.bankTrackLabel },
                { id: "government_reference_track", label: dict.pilots.govTrackLabel },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={track === opt.id}
                onClick={() => setTrack(opt.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  track === opt.id
                    ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] ring-1 ring-[var(--border-strong)]"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportJson}
            disabled={!report || loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dict.pilots.exportJsonButton}</span>
          </button>
        </div>
      </div>

      {forbiddenMessage && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-amber-200">
                {dict.pilots.forbiddenTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
                {dict.pilots.forbiddenBody}
              </p>
              <p className="font-mono-tabular mt-2 text-[11px] text-amber-300/90">
                {forbiddenMessage}
              </p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-rose-500/40 bg-rose-950/25 p-4 text-xs text-rose-200"
        >
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading && !forbiddenMessage && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]" />
          ))}
        </div>
      )}

      {!loading && report && (
        <>
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-950/15 px-4 py-3 text-xs text-emerald-200/90">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <div>
              <div className="font-semibold text-slate-100">
                {locale === "bn" ? report.track.title_bn : report.track.title_en}
              </div>
              <p className="mt-0.5 text-emerald-200/80">
                {locale === "bn"
                  ? report.certification_disclaimer_bn
                  : report.certification_disclaimer_en}
              </p>
            </div>
          </div>

          {isEmptyTelemetry && (
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-3 text-xs text-slate-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{dict.pilots.emptyTelemetryNotice}</span>
            </div>
          )}

          <section className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {[
              {
                label: dict.pilots.kpiLabels.verifiedAssets,
                value: `${verifiedAssets}/${totalAssets}`,
                sublabel:
                  totalAssets === 0
                    ? locale === "bn"
                      ? "০টি নিবন্ধিত এন্ডপয়েন্ট"
                      : "0 enrolled endpoints"
                    : undefined,
                accent: verifiedAssets >= 1 ? "text-emerald-400" : "text-slate-300",
              },
              {
                label: dict.pilots.kpiLabels.totalAlerts,
                value: String(report.kpis.total_alerts),
                sublabel:
                  report.kpis.total_alerts === 0 ? dict.pilots.noAlertsIngestedBadge : undefined,
                accent: "text-slate-100",
              },
              {
                label: dict.pilots.kpiLabels.triageRate,
                value:
                  report.kpis.total_alerts === 0
                    ? "—"
                    : `${report.kpis.triage_completion_rate_pct}%`,
                sublabel:
                  report.kpis.total_alerts === 0
                    ? dict.pilots.noAlertsIngestedBadge
                    : `${report.kpis.open_critical_alerts} ${dict.pilots.kpiLabels.openCritical}`,
                accent:
                  report.kpis.total_alerts === 0
                    ? "text-slate-400"
                    : report.kpis.triage_completion_rate_pct >= 90
                      ? "text-emerald-400"
                      : "text-rose-400",
              },
              {
                label: dict.pilots.kpiLabels.aiAnalyses,
                value: String(aiTotal),
                accent: "text-slate-100",
              },
              {
                label: dict.pilots.kpiLabels.aiReviewed,
                value: `${aiReviewed}/${aiTotal}`,
                accent:
                  aiTotal > 0 && aiReviewed > 0
                    ? "text-emerald-400"
                    : aiTotal === 0
                      ? "text-slate-400"
                      : "text-amber-400",
              },
              {
                label: dict.pilots.kpiLabels.wormStatus,
                value: wormLabel,
                accent: wormValid
                  ? "text-emerald-400"
                  : wormEntries === 0
                    ? "text-slate-300"
                    : "text-rose-400",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4"
              >
                <div className="text-xs text-[var(--text-secondary)]">{kpi.label}</div>
                <div className={`font-mono-tabular mt-2 text-2xl font-semibold ${kpi.accent}`}>
                  {kpi.value}
                </div>
                {kpi.sublabel && (
                  <div className="mt-1 text-[11px] text-[var(--text-muted)]">{kpi.sublabel}</div>
                )}
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <h2 className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <ClipboardCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>{dict.pilots.gateHeading}</span>
                </h2>
                <span
                  className={`font-mono-tabular text-xs font-semibold ${
                    report.gate_g6_readiness.all_passed ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  {passedGates}/{totalGates} PASSED ({readinessPct}%) ·{" "}
                  {report.gate_g6_readiness.all_passed
                    ? dict.pilots.gateReadyLabel
                    : dict.pilots.gateAttentionLabel}
                </span>
              </div>

              <ul className="mt-3 divide-y divide-slate-800/70 text-xs">
                {report.gate_g6_readiness.checks.map((check) => {
                  const status =
                    check.status ?? (check.passed ? "PASSED" : "UNVERIFIED");
                  return (
                    <li key={check.check_id} className="flex items-start justify-between gap-3 py-3">
                      <div>
                        <div className="text-slate-200 font-medium">
                          {locale === "bn" ? check.label_bn : check.label_en}
                        </div>
                        {check.actual && (
                          <div className="font-mono-tabular mt-0.5 text-[11px] text-slate-400">
                            {check.actual}
                          </div>
                        )}
                      </div>
                      {status === "PASSED" ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          PASS
                        </span>
                      ) : status === "NOT_CONFIGURED" ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-slate-400">
                          <Info className="h-3.5 w-3.5" aria-hidden="true" />
                          NOT CONFIGURED
                        </span>
                      ) : status === "UNVERIFIED" ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-amber-400">
                          <Info className="h-3.5 w-3.5" aria-hidden="true" />
                          UNVERIFIED
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-rose-400">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          FAILED
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>

              {report.gate_g6_readiness.hmac_sha256_signature && (
                <div className="mt-4 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                  <div>HMAC-SHA256 Attestation Signature</div>
                  <div className="font-mono-tabular mt-1 break-all text-slate-300">
                    {report.gate_g6_readiness.hmac_sha256_signature}
                  </div>
                </div>
              )}
            </section>

            <aside className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
              <h2 className="border-b border-[var(--border-subtle)] pb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {dict.pilots.alignmentHeading}
              </h2>
              <ul className="space-y-2.5 text-xs text-slate-300">
                {report.track.alignment_frameworks.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {auditHash && (
                <div className="border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                  <div>{dict.pilots.auditExportReceipt}</div>
                  <div className="font-mono-tabular mt-1 break-all text-emerald-400">
                    {auditHash}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
