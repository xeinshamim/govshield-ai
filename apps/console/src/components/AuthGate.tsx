"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  KeyRound,
  Lock,
  Server,
  Shield,
  XCircle,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import type { UpstreamHealthStatus } from "@/lib/contracts";

interface StatusProbeState {
  loading: boolean;
  reachable: boolean;
  upstream: UpstreamHealthStatus | null;
  detail: string | null;
}

export function AuthGate() {
  const { locale, dict, toggleLocale, startSsoLogin, signInWithToken } = useConsoleSession();
  const [tokenInput, setTokenInput] = useState("");
  const [tenantOverride, setTenantOverride] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showManualToken, setShowManualToken] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusProbe, setStatusProbe] = useState<StatusProbeState>({
    loading: true,
    reachable: false,
    upstream: null,
    detail: null,
  });

  const keycloakIssuer =
    process.env.NEXT_PUBLIC_KEYCLOAK_ISSUER || "https://auth.govshield.local/realms/govshield";
  const keycloakClientId = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "govshield-console";

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const authErr = params.get("auth_error");
      if (authErr) {
        setErrorMessage(`SSO authentication error: ${authErr}`);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function checkApiHealth() {
      try {
        const res = await fetch("/api/console/status", { cache: "no-store" });
        const payload = (await res.json()) as {
          reachable?: boolean;
          upstream?: UpstreamHealthStatus;
          detail?: string;
        };
        if (!active) return;
        setStatusProbe({
          loading: false,
          reachable: Boolean(res.ok && payload.reachable),
          upstream: payload.upstream ?? null,
          detail: payload.detail ?? null,
        });
      } catch {
        if (!active) return;
        setStatusProbe({
          loading: false,
          reachable: false,
          upstream: null,
          detail: "Console BFF status check failed.",
        });
      }
    }
    void checkApiHealth();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (!tokenInput.trim()) {
      setErrorMessage("OIDC Bearer JWT is required.");
      return;
    }

    setSubmitting(true);
    const result = await signInWithToken(tokenInput, tenantOverride);
    setSubmitting(false);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    setTokenInput("");
  }

  return (
    <div
      className={`min-h-screen bg-[#0A0F1E] text-slate-100 flex flex-col ${
        locale === "bn" ? "font-bn" : ""
      }`}
    >
      <header className="border-b border-slate-800 bg-[#0A0F1E]/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-slate-100">
                {dict.brand.name}
              </div>
              <div className="text-xs text-slate-400">{dict.brand.consoleLabel}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <Globe className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>{dict.nav.languageSwitch}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-8 px-6 py-10 lg:grid-cols-12 lg:items-start">
        <section className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#111827] p-6 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium uppercase tracking-wider text-cyan-400">
              {dict.brand.sovereignNotice}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
              {dict.auth.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{dict.auth.subtitle}</p>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              onClick={startSsoLogin}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>
                {locale === "bn"
                  ? "সার্বভৌম SSO (Keycloak + MFA) দিয়ে সাইন ইন করুন"
                  : "Sign in with Sovereign SSO (Keycloak + MFA)"}
              </span>
            </button>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-500">
                {locale === "bn"
                  ? "এয়ার-গ্যাপ / CLI অডিট টোকেন ব্যবহার করবেন?"
                  : "Air-gap / CLI operator token?"}
              </span>
              <button
                type="button"
                onClick={() => setShowManualToken((prev) => !prev)}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                {showManualToken
                  ? locale === "bn"
                    ? "টোকেন ফর্ম লুকান"
                    : "Hide manual token"
                  : locale === "bn"
                    ? "ম্যানুয়াল OIDC Bearer টোকেন"
                    : "Manual OIDC Bearer Token"}
              </button>
            </div>
          </div>

          {errorMessage && !showManualToken && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 px-3.5 py-3 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <div>
                <span className="font-semibold">{dict.auth.invalidTokenPrefix}: </span>
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          {showManualToken && (
            <form onSubmit={handleSubmit} className="mt-5 space-y-5 border-t border-slate-800 pt-5" noValidate>
              <div>
                <label
                  htmlFor="oidc-token"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  {dict.auth.tokenLabel}
                </label>
                <textarea
                  id="oidc-token"
                  name="oidcToken"
                  rows={4}
                  autoComplete="off"
                  spellCheck={false}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={dict.auth.tokenPlaceholder}
                  className="font-mono-tabular w-full rounded-md border border-slate-700 bg-[#0A0F1E] px-3.5 py-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="tenant-override"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  {dict.auth.tenantOverrideLabel}
                </label>
                <input
                  id="tenant-override"
                  name="tenantOverride"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={tenantOverride}
                  onChange={(e) => setTenantOverride(e.target.value)}
                  placeholder="11111111-1111-4111-8111-111111111111"
                  className="font-mono-tabular w-full rounded-md border border-slate-700 bg-[#0A0F1E] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
                <p className="mt-1.5 text-xs text-slate-500">{dict.auth.tenantOverrideHint}</p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 px-3.5 py-3 text-xs text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                  <div>
                    <span className="font-semibold">{dict.auth.invalidTokenPrefix}: </span>
                    <span>{errorMessage}</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? dict.auth.verifyingButton : dict.auth.submitButton}</span>
              </button>
            </form>
          )}

          <div className="mt-6 flex items-start gap-2.5 border-t border-slate-800 pt-5 text-xs text-slate-400">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <p className="leading-relaxed">{dict.auth.memoryOnlyNotice}</p>
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Server className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>{dict.auth.apiStatusLabel}</span>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <span className="text-slate-400">Control Plane</span>
                {statusProbe.loading ? (
                  <span className="font-mono-tabular text-slate-400">...</span>
                ) : statusProbe.reachable ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {dict.auth.apiReachable}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-400">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    {dict.auth.apiUnreachable}
                  </span>
                )}
              </div>

              {statusProbe.upstream && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                    <span className="text-slate-400">{dict.auth.profileLabel}</span>
                    <span className="font-mono-tabular text-slate-200">
                      {statusProbe.upstream.deployment_profile}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{dict.auth.rulesLoadedLabel}</span>
                    <span className="font-mono-tabular text-cyan-300">
                      {statusProbe.upstream.rules_loaded}
                    </span>
                  </div>
                </>
              )}

              {!statusProbe.loading && !statusProbe.reachable && statusProbe.detail && (
                <p className="text-xs leading-relaxed text-slate-400">{statusProbe.detail}</p>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {dict.auth.keycloakHeader}
            </h2>
            <dl className="mt-4 space-y-3 text-xs">
              <div>
                <dt className="text-slate-500">{dict.auth.issuerLabel}</dt>
                <dd className="font-mono-tabular mt-1 break-all text-slate-200">
                  {keycloakIssuer}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">{dict.auth.clientIdLabel}</dt>
                <dd className="font-mono-tabular mt-1 text-slate-200">{keycloakClientId}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </main>
    </div>
  );
}
