"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertOctagon, CheckCircle2, FileCode2, Search, XCircle } from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import type { AlertSeverity, DetectionRuleSummary } from "@/lib/contracts";

interface RulesInspectorProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

function severityTextClass(severity: AlertSeverity): string {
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

export function RulesInspector({
  refreshSignal,
  onRefreshingChange,
}: RulesInspectorProps) {
  const { locale, dict, authHeaders, signOut } = useConsoleSession();
  const [rules, setRules] = useState<DetectionRuleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const loadRules = useCallback(async () => {
    setLoading(true);
    onRefreshingChange(true);
    setError(null);
    try {
      const res = await fetch("/api/console/rules", {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store",
      });

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        rules?: DetectionRuleSummary[];
        detail?: string;
      } | null;

      if (!res.ok) {
        setError(payload?.detail || `Failed to fetch detection rules (HTTP ${res.status}).`);
        setRules([]);
      } else {
        setRules(Array.isArray(payload?.rules) ? payload.rules : []);
      }
    } catch {
      setError("Network failure while contacting Console BFF for detection rules.");
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [authHeaders, signOut, onRefreshingChange]);

  useEffect(() => {
    void loadRules();
  }, [loadRules, refreshSignal]);

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter(
      (rule) =>
        rule.rule_id.toLowerCase().includes(q) ||
        rule.title_en.toLowerCase().includes(q) ||
        rule.title_bn.toLowerCase().includes(q) ||
        rule.event_type.toLowerCase().includes(q) ||
        rule.mitre_techniques.some((t) => t.toLowerCase().includes(q))
    );
  }, [rules, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {dict.rules.heading}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{dict.rules.subtitle}</p>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={dict.rules.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={dict.rules.searchPlaceholder}
            className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none sm:w-72"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-rose-500/40 bg-rose-950/25 p-4 text-xs text-rose-200"
        >
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-5 w-full animate-pulse rounded bg-[var(--surface-secondary)]" />
            ))}
          </div>
        ) : filteredRules.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <FileCode2 className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
            <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
              {dict.rules.emptyTitle}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{dict.rules.emptyBody}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.ruleId}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.title}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.eventType}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.severity}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.mitre}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.state}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredRules.map((rule) => (
                  <tr key={rule.rule_id} className="hover:bg-slate-800/35">
                    <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-slate-200">
                      <div>{rule.rule_id}</div>
                      <div className="text-[11px] text-slate-500">v{rule.version}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-100">
                        {locale === "bn" ? rule.title_bn : rule.title_en}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {locale === "bn" ? rule.title_en : rule.title_bn}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-slate-300">
                      {rule.event_type}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 font-semibold ${severityTextClass(
                        rule.severity
                      )}`}
                    >
                      {dict.severities[rule.severity]}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-emerald-400">
                      {rule.mitre_techniques.join(", ")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {rule.enabled ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {dict.rules.activeLabel}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {dict.rules.disabledLabel}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
