"use client";

import React, { useEffect, useState } from "react";
import { Building2, ShieldAlert, CheckCircle2, AlertTriangle } from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";

interface AgencyWorkspaceViewProps {
  refreshSignal: number;
  onRefreshingChange: (refreshing: boolean) => void;
}

interface AlertSummaryItem {
  alert_id?: string;
  title_en?: string;
  title_bn?: string;
  severity?: string;
  status?: string;
  detected_at?: string;
}

export function AgencyWorkspaceView({
  refreshSignal,
  onRefreshingChange,
}: AgencyWorkspaceViewProps) {
  const { locale, principal, activeTenantId, authHeaders } = useConsoleSession();
  const bn = locale === "bn";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<AlertSummaryItem[]>([]);
  const [controlPlaneHealthy, setControlPlaneHealthy] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAgencyPosture() {
      setLoading(true);
      onRefreshingChange(true);
      setError(null);
      try {
        const headers = authHeaders();
        const [alertsRes, statusRes] = await Promise.all([
          fetch("/api/console/alerts", { headers, cache: "no-store" }),
          fetch("/api/console/status", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (statusRes.ok) {
          const statusData = (await statusRes.json()) as { reachable?: boolean };
          setControlPlaneHealthy(Boolean(statusData.reachable));
        } else {
          setControlPlaneHealthy(false);
        }

        if (alertsRes.ok) {
          const payload = (await alertsRes.json()) as {
            items?: AlertSummaryItem[];
            alerts?: AlertSummaryItem[];
          };
          const list = Array.isArray(payload.items)
            ? payload.items
            : Array.isArray(payload.alerts)
              ? payload.alerts
              : [];
          setAlerts(list);
        } else {
          const errPayload = (await alertsRes.json().catch(() => null)) as { detail?: string } | null;
          setError(errPayload?.detail ?? `Agency alert telemetry returned HTTP ${alertsRes.status}.`);
        }
      } catch {
        if (active) {
          setError(
            bn
              ? "কনসোল BFF থেকে এজেন্সি টেলিমেট্রি লোড করা যায়নি।"
              : "Unable to load agency telemetry from the Console BFF."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
          onRefreshingChange(false);
        }
      }
    }
    void loadAgencyPosture();
    return () => {
      active = false;
    };
  }, [refreshSignal, authHeaders, onRefreshingChange, bn]);

  const openCount = alerts.filter((a) => (a.status ?? "open") === "open").length;
  const criticalCount = alerts.filter((a) => (a.severity ?? "").toLowerCase() === "critical").length;

  return (
    <section aria-labelledby="agency-workspace-heading" className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-amber-400">
            {bn ? "L4 সীমাবদ্ধ · টেন্যান্ট-বিচ্ছিন্ন এজেন্সি পোর্টাল" : "L4 Restricted · Tenant-Isolated Agency Portal"}
          </p>
          <h1
            id="agency-workspace-heading"
            className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-100"
          >
            <Building2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
            <span>{bn ? "এজেন্সি সেলফ-সার্ভিস ওয়ার্কস্পেস" : "Agency Self-Service Workspace"}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {bn
              ? "মন্ত্রণালয় ও সংস্থার জন্য সম্পূর্ণ টেন্যান্ট-বিচ্ছিন্ন নিরাপত্তা সারসংক্ষেপ, অ্যালার্ট কিউ এবং কমপ্লায়েন্স অবস্থা।"
              : "Tenant-isolated security posture, active alert queue, and compliance readiness scoped strictly to your agency."}
          </p>
        </div>

        <div className="text-xs text-slate-400 font-mono-tabular">
          <div>
            {bn ? "টেন্যান্ট আইডি:" : "Tenant ID:"} {activeTenantId ?? principal?.tenantId ?? "N/A"}
          </div>
          <div>
            {bn ? "অপারেটর রোল:" : "Operator Role:"} {principal?.role ?? "unknown"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#111B2E] p-4">
          <div className="text-xs text-slate-400">{bn ? "মোট এজেন্সি অ্যালার্ট" : "Scoped Agency Alerts"}</div>
          <div className="mt-2 font-mono-tabular text-2xl font-semibold text-slate-100">
            {loading ? "—" : alerts.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {bn ? `খোলা অ্যালার্ট: ${openCount}` : `Open alerts: ${openCount}`}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111B2E] p-4">
          <div className="text-xs text-slate-400">{bn ? "ক্রিটিক্যাল অগ্রাধিকার" : "Critical Priority"}</div>
          <div className="mt-2 font-mono-tabular text-2xl font-semibold text-rose-400">
            {loading ? "—" : criticalCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {bn ? "তাৎক্ষণিক SOC ট্রায়াজ প্রয়োজন" : "Requires immediate SOC triage"}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111B2E] p-4">
          <div className="text-xs text-slate-400">{bn ? "কন্ট্রোল প্লেন সংযোগ" : "Control Plane Link"}</div>
          <div className="mt-2 flex items-center gap-2 text-base font-semibold text-slate-100">
            {controlPlaneHealthy === true ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{bn ? "সংযুক্ত ও যাচাইকৃত" : "Connected & Verified"}</span>
              </>
            ) : controlPlaneHealthy === false ? (
              <>
                <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>{bn ? "বিচ্ছিন্ন / অফলাইন" : "Degraded / Offline"}</span>
              </>
            ) : (
              <span>{bn ? "যাচাই হচ্ছে..." : "Checking..."}</span>
            )}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {bn ? "PostgreSQL RLS টেন্যান্ট গার্ড সক্রিয়" : "PostgreSQL RLS tenant guard active"}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="rounded-lg border border-slate-800 bg-[#111B2E]">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ShieldAlert className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <span>{bn ? "সাম্প্রতিক এজেন্সি অ্যালার্ট" : "Recent Agency Alerts"}</span>
          </h2>
          <span className="text-xs text-slate-400 font-mono-tabular">
            {alerts.length} {bn ? "টি রেকর্ড" : "records"}
          </span>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-400">
            {bn ? "এজেন্সি অ্যালার্ট লোড হচ্ছে..." : "Loading agency alerts..."}
          </div>
        ) : alerts.length === 0 ? (
          <div className="p-6 text-sm text-slate-400">
            {bn
              ? "এই টেন্যান্টে বর্তমানে কোনো সক্রিয় অ্যালার্ট নেই।"
              : "No active security alerts recorded for this agency tenant."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{bn ? "শিরোনাম" : "Alert Title"}</th>
                  <th className="px-4 py-2.5 font-medium">{bn ? "তীব্রতা" : "Severity"}</th>
                  <th className="px-4 py-2.5 font-medium">{bn ? "অবস্থা" : "Status"}</th>
                  <th className="px-4 py-2.5 font-medium text-right">{bn ? "সময়" : "Detected"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {alerts.slice(0, 10).map((item, idx) => (
                  <tr key={item.alert_id ?? idx} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 text-slate-200">
                      {bn ? item.title_bn || item.title_en || "Alert" : item.title_en || "Alert"}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular uppercase text-slate-300">
                      {item.severity ?? "medium"}
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{item.status ?? "open"}</td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-400">
                      {item.detected_at ? new Date(item.detected_at).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
