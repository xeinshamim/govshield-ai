"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  KeyRound,
  Lock,
  Server,
  XCircle,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import type { UpstreamHealthStatus } from "@/lib/contracts";
import { GovShieldMark } from "@/components/GovShieldMark";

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
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const authErr = params.get("auth_error")?.trim().toLowerCase();
      if (authErr && /^[a-z0-9_]{1,64}$/.test(authErr)) {
        setErrorMessage(`SSO authentication error: ${authErr}`);
      } else if (authErr) {
        setErrorMessage("SSO authentication error: oidc_callback_error");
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
      className={`min-h-screen bg-[var(--background)] text-[var(--text-primary)] flex flex-col ${
        locale === "bn" ? "font-bn" : ""
      }`}
    >
      <header className="border-b border-[var(--border-subtle)] bg-[var(--surface)]/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <GovShieldMark className="h-8 w-8 text-[var(--accent-primary)]" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                {dict.brand.name}
              </div>
              <div className="truncate text-xs text-[var(--text-secondary)]">
                {dict.brand.consoleLabel}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] whitespace-nowrap shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{dict.nav.languageSwitch}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-8 px-6 py-10 lg:grid-cols-12 lg:items-start">
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
              {dict.brand.sovereignNotice}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {dict.auth.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {dict.auth.subtitle}
            </p>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              onClick={startSsoLogin}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>
                {locale === "bn"
                  ? "সার্বভৌম SSO (Keycloak + MFA) দিয়ে সাইন ইন করুন"
                  : "Sign in with Sovereign SSO (Keycloak + MFA)"}
              </span>
            </button>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[var(--text-muted)]">
                {locale === "bn"
                  ? "এয়ার-গ্যাপ / CLI অডিট টোকেন ব্যবহার করবেন?"
                  : "Air-gap / CLI operator token?"}
              </span>
              <button
                type="button"
                onClick={() => setShowManualToken((prev) => !prev)}
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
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
            <form onSubmit={handleSubmit} className="mt-5 space-y-5 border-t border-[var(--border-subtle)] pt-5" noValidate>
              <div>
                <label
                  htmlFor="oidc-token"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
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
                  className="font-mono-tabular w-full rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="tenant-override"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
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
                  className="font-mono-tabular w-full rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                />
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">{dict.auth.tenantOverrideHint}</p>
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition-colors hover:bg-[var(--accent-primary)]/25 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? dict.auth.verifyingButton : dict.auth.submitButton}</span>
              </button>
            </form>
          )}

          <div className="mt-6 flex items-start gap-2.5 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--text-secondary)]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
            <p className="leading-relaxed">{dict.auth.memoryOnlyNotice}</p>
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <Server className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{dict.auth.apiStatusLabel}</span>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <span className="text-[var(--text-secondary)]">Control Plane</span>
                {statusProbe.loading ? (
                  <span className="font-mono-tabular text-[var(--text-muted)]">...</span>
                ) : statusProbe.reachable ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-500">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {dict.auth.apiReachable}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-500">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    {dict.auth.apiUnreachable}
                  </span>
                )}
              </div>

              {statusProbe.upstream && (
                <>
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                    <span className="text-[var(--text-secondary)]">{dict.auth.profileLabel}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">
                      {statusProbe.upstream.deployment_profile}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">{dict.auth.rulesLoadedLabel}</span>
                    <span className="font-mono-tabular text-[var(--accent-primary)]">
                      {statusProbe.upstream.rules_loaded}
                    </span>
                  </div>
                </>
              )}

              {!statusProbe.loading && !statusProbe.reachable && statusProbe.detail && (
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {statusProbe.detail}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {dict.auth.keycloakHeader}
            </h2>
            <dl className="mt-4 space-y-3 text-xs">
              <div>
                <dt className="text-[var(--text-muted)]">{dict.auth.issuerLabel}</dt>
                <dd className="font-mono-tabular mt-1 break-all text-[var(--text-primary)]">
                  {keycloakIssuer}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">{dict.auth.clientIdLabel}</dt>
                <dd className="font-mono-tabular mt-1 text-[var(--text-primary)]">
                  {keycloakClientId}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </main>
    </div>
  );
}
