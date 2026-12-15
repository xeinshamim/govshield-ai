"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Link2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import type { AuditChainResult, AuditLogEntry } from "@/lib/contracts";

interface AuditChainVerifierProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

function formatUtc(iso: string): string {
  try {
    return new Date(iso).toISOString().replace("T", " ").slice(0, 19);
  } catch {
    return iso;
  }
}

function shortHash(value: string): string {
  if (value === "GENESIS") return "GENESIS";
  if (value.length <= 16) return value;
  return `${value.slice(0, 10)}…${value.slice(-8)}`;
}

export function AuditChainVerifier({
  refreshSignal,
  onRefreshingChange,
}: AuditChainVerifierProps) {
  const { dict, activeTenantId, authHeaders, signOut } = useConsoleSession();

  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [verification, setVerification] = useState<AuditChainResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      setError("No tenant UUID is active for audit inspection.");
      return;
    }

    setLoading(true);
    onRefreshingChange(true);
    setForbiddenMessage(null);
    setError(null);

    try {
      const res = await fetch(
        `/api/console/audit?tenant_id=${encodeURIComponent(activeTenantId)}`,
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
        entries?: AuditLogEntry[];
        verification?: AuditChainResult;
        detail?: string;
      } | null;

      if (res.status === 403) {
        setForbiddenMessage(payload?.detail || dict.audit.forbiddenBody);
        setEntries([]);
        setVerification(null);
        return;
      }

      if (!res.ok) {
        setError(payload?.detail || `Audit ledger request failed (HTTP ${res.status}).`);
        return;
      }

      setEntries(Array.isArray(payload?.entries) ? payload.entries : []);
      setVerification(payload?.verification ?? null);
    } catch {
      setError("Network failure while verifying WORM audit chain.");
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [activeTenantId, authHeaders, signOut, dict.audit.forbiddenBody, onRefreshingChange]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit, refreshSignal]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-50">
            {dict.audit.heading}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{dict.audit.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void loadAudit()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? dict.audit.verifyingButton : dict.audit.verifyButton}</span>
        </button>
      </div>

      {forbiddenMessage && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-amber-200">
                {dict.audit.forbiddenTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
                {dict.audit.forbiddenBody}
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

      {verification && (
        <section
          aria-live="polite"
          className={`rounded-lg border p-5 ${
            verification.valid
              ? "border-emerald-500/35 bg-emerald-950/20"
              : "border-rose-500/45 bg-rose-950/25"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              {verification.valid ? (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-400"
                  aria-hidden="true"
                />
              )}
              <div>
                <h2
                  className={`text-sm font-semibold ${
                    verification.valid ? "text-emerald-200" : "text-rose-200"
                  }`}
                >
                  {verification.valid
                    ? dict.audit.chainValidTitle
                    : dict.audit.chainInvalidTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {verification.valid ? dict.audit.chainValidBody : dict.audit.chainInvalidBody}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
              <span>
                {dict.audit.checkedEntriesLabel}:{" "}
                <strong className="font-mono-tabular text-slate-100">
                  {verification.checked_entries}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {dict.audit.tenantScopeLabel}:{" "}
                <strong className="font-mono-tabular text-cyan-300">
                  {verification.tenant_id.slice(0, 8)}…
                </strong>
              </span>
            </div>
          </div>

          <p className="mt-3 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
            {dict.audit.wormPolicyNotice}
          </p>
        </section>
      )}

      {!forbiddenMessage && (
        <section className="overflow-hidden rounded-lg border border-slate-800 bg-[#111827]">
          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-5 w-full animate-pulse rounded bg-slate-800/80" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Link2 className="h-8 w-8 text-slate-500" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-slate-200">
                {dict.audit.emptyTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-400">{dict.audit.emptyBody}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0D1426] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3">{dict.audit.columns.seq}</th>
                    <th className="px-4 py-3">{dict.audit.columns.timestamp}</th>
                    <th className="px-4 py-3">{dict.audit.columns.actor}</th>
                    <th className="px-4 py-3">{dict.audit.columns.action}</th>
                    <th className="px-4 py-3">{dict.audit.columns.resource}</th>
                    <th className="px-4 py-3">{dict.audit.columns.hashLink}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {entries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-800/35">
                      <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-slate-400">
                        #{entry.id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-[11px] text-slate-300">
                        {formatUtc(entry.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono-tabular text-slate-100">{entry.actor_sub}</div>
                        <div className="text-[11px] text-slate-400">{entry.actor_role}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-cyan-300">
                        {entry.action}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-[11px]">
                        <div className="text-slate-200">
                          {entry.resource_type}: {entry.resource_id}
                        </div>
                        <div className="text-slate-500">req: {entry.request_id}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-[11px]">
                        <div className="text-slate-500">prev: {shortHash(entry.prev_hash)}</div>
                        <div className="text-emerald-400">hash: {shortHash(entry.entry_hash)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
