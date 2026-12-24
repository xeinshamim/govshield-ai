"use client";

import React from "react";
import { CheckCircle2, Lock, ShieldCheck, XCircle } from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";

export function SessionPanel() {
  const { dict, principal, activeTenantId, capabilities } = useConsoleSession();

  if (!principal || !capabilities) {
    return null;
  }

  const expiryIso = new Date(principal.expiresAt * 1000)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19);

  const capabilityRows = [
    { label: "alerts:read", allowed: capabilities.canReadAlerts },
    { label: "alerts:triage", allowed: capabilities.canTriageAlerts },
    { label: "ai:analyze (Sovereign Local AI)", allowed: capabilities.canAnalyzeAi },
    { label: "rules:read", allowed: capabilities.canReadRules },
    { label: "audit_logs:read (WORM)", allowed: capabilities.canReadAudit },
    { label: "cross_tenant_scope", allowed: capabilities.crossTenantAllowed },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-slate-50">
          {dict.session.heading}
        </h1>
        <p className="mt-1 text-sm text-slate-400">{dict.session.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6">
          <dl className="grid grid-cols-1 gap-5 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">{dict.session.principalLabel}</dt>
              <dd className="font-mono-tabular mt-1 text-sm font-medium text-slate-100">
                {principal.sub}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">{dict.session.roleLabel}</dt>
              <dd className="mt-1 text-sm font-medium text-emerald-400">
                {dict.roles[principal.role]} ({principal.role})
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-500">{dict.session.tenantLabel}</dt>
              <dd className="font-mono-tabular mt-1 break-all text-slate-200">
                {activeTenantId || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">{dict.session.mfaLabel}</dt>
              <dd className="mt-1">
                {principal.mfaVerified ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    {dict.session.mfaVerified}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-400">
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    {dict.session.mfaNotVerified}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">{dict.session.expiresLabel}</dt>
              <dd className="font-mono-tabular mt-1 text-slate-200">{expiryIso}</dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-slate-800 pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {dict.session.capabilitiesHeading}
            </h2>
            <ul className="mt-3 divide-y divide-slate-800/70 text-xs">
              {capabilityRows.map((row) => (
                <li key={row.label} className="flex items-center justify-between py-2.5">
                  <span className="font-mono-tabular text-slate-300">{row.label}</span>
                  {row.allowed ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Permitted
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Denied
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <aside className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{dict.session.storagePolicyHeading}</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-300">
            {dict.session.storagePolicyBody}
          </p>
        </aside>
      </div>
    </div>
  );
}
