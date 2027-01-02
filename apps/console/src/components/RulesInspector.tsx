"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertOctagon, CheckCircle2, FileCode2, FlaskConical, Search, XCircle } from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import type {
  AlertSeverity,
  DetectionRuleSummary,
  RuleFixtureValidationResult,
} from "@/lib/contracts";
import { ConsoleLoadingSkeleton } from "./ui/ConsolePrimitives";

interface RulesInspectorProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

function severityTextClass(severity: AlertSeverity): string {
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
      return "text-[var(--text-secondary)]";
  }
}

export function RulesInspector({
  refreshSignal,
  onRefreshingChange,
}: RulesInspectorProps) {
  const { locale, dict, activeTenantId, authHeaders, signOut } = useConsoleSession();
  const [rules, setRules] = useState<DetectionRuleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedRule, setSelectedRule] = useState<DetectionRuleSummary | null>(null);
  const [positiveJson, setPositiveJson] = useState("{}");
  const [negativeJson, setNegativeJson] = useState("{}");
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [validationResult, setValidationResult] =
    useState<RuleFixtureValidationResult | null>(null);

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

  function openRuleValidator(rule: DetectionRuleSummary) {
    if (selectedRule?.rule_id === rule.rule_id) {
      setSelectedRule(null);
      return;
    }
    setSelectedRule(rule);
    setValidationError(null);
    setValidationResult(null);
    setPositiveJson(
      JSON.stringify(
        {
          event_type: rule.event_type,
          host: { hostname: "soc-node-01" },
          payload: {},
        },
        null,
        2
      )
    );
    setNegativeJson(
      JSON.stringify(
        {
          event_type: rule.event_type,
          host: { hostname: "soc-node-01" },
          payload: { benign: true },
        },
        null,
        2
      )
    );
  }

  async function handleRunFixtureValidation(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedRule) return;
    setValidationError(null);
    setValidationResult(null);

    let parsedPositive: unknown;
    let parsedNegative: unknown = null;
    try {
      parsedPositive = JSON.parse(positiveJson);
      if (negativeJson.trim()) {
        parsedNegative = JSON.parse(negativeJson);
      }
    } catch {
      setValidationError(dict.rules.validator.invalidJsonError);
      return;
    }

    if (
      !parsedPositive ||
      typeof parsedPositive !== "object" ||
      Array.isArray(parsedPositive) ||
      (parsedNegative !== null &&
        (typeof parsedNegative !== "object" || Array.isArray(parsedNegative)))
    ) {
      setValidationError(dict.rules.validator.invalidJsonError);
      return;
    }

    setValidating(true);
    try {
      const res = await fetch(
        `/api/console/rules/${encodeURIComponent(selectedRule.rule_id)}/validate`,
        {
          method: "POST",
          headers: {
            ...authHeaders(),
            "Content-Type": "application/json",
            "X-Request-Id": crypto.randomUUID(),
          },
          body: JSON.stringify({
            ...(activeTenantId ? { tenant_id: activeTenantId } : {}),
            positive_event: parsedPositive,
            negative_event: parsedNegative,
          }),
        }
      );

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as
        | (RuleFixtureValidationResult & { detail?: string })
        | { detail?: string }
        | null;

      if (!res.ok) {
        setValidationError(
          payload && "detail" in payload && payload.detail
            ? payload.detail
            : `Rule validation failed (HTTP ${res.status}).`
        );
        return;
      }

      if (payload && "validated" in payload) {
        setValidationResult(payload);
      }
    } catch {
      setValidationError("Network failure while validating detection rule fixtures.");
    } finally {
      setValidating(false);
    }
  }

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

      {selectedRule && (
        <section
          aria-label={dict.rules.validator.heading}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {dict.rules.validator.heading} ·{" "}
                <span className="font-mono-tabular text-[var(--accent-primary)]">
                  {selectedRule.rule_id}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {dict.rules.validator.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedRule(null)}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              {dict.rules.validator.closeButton}
            </button>
          </div>

          <form onSubmit={handleRunFixtureValidation} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="rule-positive-fixture"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {dict.rules.validator.positiveLabel}
                </label>
                <textarea
                  id="rule-positive-fixture"
                  rows={5}
                  value={positiveJson}
                  onChange={(e) => setPositiveJson(e.target.value)}
                  required
                  className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="rule-negative-fixture"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {dict.rules.validator.negativeLabel}
                </label>
                <textarea
                  id="rule-negative-fixture"
                  rows={5}
                  value={negativeJson}
                  onChange={(e) => setNegativeJson(e.target.value)}
                  className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>

            {validationError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger)]"
              >
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            )}

            {validationResult && (
              <div
                aria-live="polite"
                className={`rounded-md border p-3.5 text-xs ${
                  validationResult.validated
                    ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]"
                    : "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                }`}
              >
                <div className="font-semibold">
                  {validationResult.validated
                    ? dict.rules.validator.passedTitle
                    : dict.rules.validator.failedTitle}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 font-mono-tabular text-[var(--text-secondary)]">
                  <span>
                    {dict.rules.validator.positiveResultLabel}:{" "}
                    <strong>
                      {validationResult.positive_fixture.passed ? "PASS" : "FAIL"}
                    </strong>{" "}
                    (matched={String(validationResult.positive_fixture.matched)})
                  </span>
                  {validationResult.negative_fixture && (
                    <span>
                      {dict.rules.validator.negativeResultLabel}:{" "}
                      <strong>
                        {validationResult.negative_fixture.passed ? "PASS" : "FAIL"}
                      </strong>{" "}
                      (matched={String(validationResult.negative_fixture.matched)})
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={validating}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {validating
                    ? dict.rules.validator.submittingButton
                    : dict.rules.validator.submitButton}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
        {loading ? (
          <div className="p-4">
            <ConsoleLoadingSkeleton rows={4} />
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
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.ruleId}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.title}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.eventType}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.severity}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.mitre}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.state}</th>
                  <th scope="col" className="px-4 py-3">{dict.rules.columns.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredRules.map((rule) => (
                  <tr key={rule.rule_id} className="hover:bg-slate-800/35">
                    <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-slate-200">
                      <div>{rule.rule_id}</div>
                      <div className="text-xs text-slate-500">v{rule.version}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-100">
                        {locale === "bn" ? rule.title_bn : rule.title_en}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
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
                    <td className="whitespace-nowrap px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openRuleValidator(rule)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                      >
                        <FlaskConical className="h-3 w-3" aria-hidden="true" />
                        <span>{dict.rules.validator.openButton}</span>
                      </button>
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
