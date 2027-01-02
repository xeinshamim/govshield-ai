"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Download,
  FileCheck2,
  Info,
  KeyRound,
  Lock,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import { EnterpriseGovernancePanel } from "@/components/EnterpriseGovernancePanel";
import type {
  AuditLogEntry,
  ComplianceRegion,
  Iso27001EvidencePack,
  LicenseEntitlementResult,
} from "@/lib/contracts";

interface ComplianceLicensingViewProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

export function ComplianceLicensingView({
  refreshSignal,
  onRefreshingChange,
}: ComplianceLicensingViewProps) {
  const { locale, dict, activeTenantId, authHeaders, signOut } = useConsoleSession();
  const [viewMode, setViewMode] = useState<"iso" | "governance">("iso");
  const [region, setRegion] = useState<ComplianceRegion>("bd_primary");
  const [pack, setPack] = useState<Iso27001EvidencePack | null>(null);
  const [auditHash, setAuditHash] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [licenseInput, setLicenseInput] = useState("");
  const [verifyingLicense, setVerifyingLicense] = useState(false);
  const [licenseResult, setLicenseResult] = useState<LicenseEntitlementResult | null>(null);
  const [licenseError, setLicenseError] = useState<string | null>(null);

  const loadEvidencePack = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      setError("No tenant UUID is active for ISO/IEC 27001 readiness evaluation.");
      return;
    }

    setLoading(true);
    onRefreshingChange(true);
    setForbiddenMessage(null);
    setError(null);

    try {
      const res = await fetch(
        `/api/console/compliance/iso27001?tenant_id=${encodeURIComponent(
          activeTenantId
        )}&region=${encodeURIComponent(region)}`,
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
        evidence_pack?: Iso27001EvidencePack;
        audit_entry?: AuditLogEntry;
        detail?: string;
      } | null;

      if (res.status === 403) {
        setForbiddenMessage(payload?.detail || dict.compliance.forbiddenBody);
        setPack(null);
        setAuditHash(null);
        return;
      }

      if (!res.ok || !payload?.evidence_pack) {
        setError(payload?.detail || `ISO/IEC 27001 readiness request failed (HTTP ${res.status}).`);
        return;
      }

      setPack(payload.evidence_pack);
      setAuditHash(payload.audit_entry?.entry_hash ?? null);
    } catch {
      setError("Network failure while loading ISO/IEC 27001 operational readiness pack.");
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [activeTenantId, region, authHeaders, signOut, dict.compliance.forbiddenBody, onRefreshingChange]);

  useEffect(() => {
    void loadEvidencePack();
  }, [loadEvidencePack, refreshSignal]);

  async function handleVerifyLicense(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTenantId || !licenseInput.trim()) return;

    setVerifyingLicense(true);
    setLicenseError(null);

    try {
      const res = await fetch("/api/console/licensing/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
          "X-Request-Id": crypto.randomUUID(),
        },
        body: JSON.stringify({
          tenant_id: activeTenantId,
          license_token: licenseInput.trim(),
          region,
        }),
        cache: "no-store",
      });

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        entitlement?: LicenseEntitlementResult;
        audit_entry?: AuditLogEntry;
        detail?: string;
      } | null;

      if (!res.ok || !payload?.entitlement) {
        setLicenseResult(null);
        setLicenseError(payload?.detail || `License verification failed (HTTP ${res.status}).`);
        return;
      }

      setLicenseResult(payload.entitlement);
      if (payload.audit_entry?.entry_hash) {
        setAuditHash(payload.audit_entry.entry_hash);
      }
      void loadEvidencePack();
    } catch {
      setLicenseError("Network failure while verifying offline license token.");
    } finally {
      setVerifyingLicense(false);
    }
  }

  function handleExportJson() {
    if (!pack) return;
    const blob = new Blob([JSON.stringify(pack, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `govshield-iso27001-readiness-${pack.region.region_id}-${pack.tenant_id.slice(
      0,
      8
    )}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label={locale === "bn" ? "কমপ্লায়েন্স ও গভর্নেন্স ভিউ" : "Compliance and governance view"}
        className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-1"
      >
        <button
          role="tab"
          type="button"
          aria-selected={viewMode === "iso"}
          onClick={() => setViewMode("iso")}
          className={`min-h-[36px] whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            viewMode === "iso"
              ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          {locale === "bn" ? "ISO 27001 ও লাইসেন্সিং" : "ISO 27001 & Licensing"}
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={viewMode === "governance"}
          onClick={() => setViewMode("governance")}
          className={`min-h-[36px] whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            viewMode === "governance"
              ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          {locale === "bn" ? "এন্টারপ্রাইজ গভর্নেন্স (M1–M7)" : "Enterprise Governance (M1–M7)"}
        </button>
      </div>

      {viewMode === "governance" ? (
        <EnterpriseGovernancePanel
          refreshSignal={refreshSignal}
          onRefreshingChange={onRefreshingChange}
        />
      ) : (
        <>
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-50">
            {dict.compliance.heading}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{dict.compliance.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Select compliance region"
            className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-1"
          >
            {(
              [
                { id: "bd_primary", label: dict.compliance.regionLabels.bd_primary },
                { id: "south_asia", label: dict.compliance.regionLabels.south_asia },
                { id: "gcc", label: dict.compliance.regionLabels.gcc },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={region === opt.id}
                onClick={() => setRegion(opt.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  region === opt.id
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
            disabled={!pack || loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dict.compliance.exportJsonButton}</span>
          </button>
        </div>
      </div>

      {forbiddenMessage && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-amber-200">
                {dict.compliance.forbiddenTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
                {dict.compliance.forbiddenBody}
              </p>
              <p className="font-mono-tabular mt-2 text-xs text-amber-300/90">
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

      {!loading && pack && (
        <>
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-950/15 px-4 py-3 text-xs text-emerald-200/90">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <div>
              <div className="font-semibold text-slate-100">
                {locale === "bn" ? pack.region.title_bn : pack.region.title_en} ·{" "}
                <span className="font-mono-tabular text-emerald-400">
                  {pack.region.default_timezone}
                </span>
              </div>
              <p className="mt-0.5 text-emerald-200/80">
                {locale === "bn"
                  ? pack.certification_disclaimer_bn
                  : pack.certification_disclaimer_en}
              </p>
            </div>
          </div>

          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">
                {dict.compliance.summaryLabels.readinessScore}
              </div>
              <div className="font-mono-tabular mt-2 text-2xl font-semibold text-emerald-400">
                {pack.summary.readiness_score_pct}%
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">
                {dict.compliance.summaryLabels.triageSla}
              </div>
              <div className="font-mono-tabular mt-2 text-2xl font-semibold text-[var(--text-primary)]">
                {pack.summary.triage_sla_compliance_pct}%
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">
                {dict.compliance.summaryLabels.wormStatus}
              </div>
              <div
                className={`font-mono-tabular mt-2 text-lg font-semibold ${
                  pack.summary.worm_chain_valid ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {pack.summary.worm_chain_valid ? "VERIFIED" : "ALERT"} ({pack.summary.worm_audit_entries})
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">
                {dict.compliance.summaryLabels.licenseStatus}
              </div>
              <div
                className={`font-mono-tabular mt-2 text-lg font-semibold ${
                  pack.summary.license_entitlement_verified
                    ? "text-emerald-400"
                    : "text-amber-300"
                }`}
              >
                {pack.summary.license_entitlement_verified ? "ACTIVE" : "PENDING"}
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
              <h2 className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <FileCheck2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{dict.compliance.controlsHeading}</span>
              </h2>
              <ul className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
                {pack.controls.map((ctrl) => (
                  <li key={ctrl.control_id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-[var(--text-primary)]">
                        <span className="font-mono-tabular text-emerald-400 mr-2">
                          {ctrl.control_id}
                        </span>
                        {locale === "bn" ? ctrl.title_bn : ctrl.title_en}
                      </span>
                      <span
                        className={`font-mono-tabular text-xs font-semibold ${
                          ctrl.status === "implemented_verified"
                            ? "text-emerald-400"
                            : "text-amber-300"
                        }`}
                      >
                        {ctrl.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">{ctrl.evidence}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
              <h2 className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <KeyRound className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{dict.compliance.licenseHeading}</span>
              </h2>

              <form onSubmit={handleVerifyLicense} className="space-y-3">
                <textarea
                  aria-label={dict.compliance.licenseHeading}
                  value={licenseInput}
                  onChange={(e) => setLicenseInput(e.target.value)}
                  rows={3}
                  placeholder={dict.compliance.licensePlaceholder}
                  className="font-mono-tabular w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={verifyingLicense || !licenseInput.trim()}
                  className="w-full rounded-md bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {verifyingLicense
                    ? dict.compliance.verifyingButton
                    : dict.compliance.verifyButton}
                </button>
              </form>

              {licenseError && (
                <div className="rounded-md border border-rose-500/40 bg-rose-950/25 p-3 text-xs text-rose-200">
                  {licenseError}
                </div>
              )}

              {licenseResult && (
                <div className="rounded-md border border-emerald-500/35 bg-emerald-950/20 p-3 text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{dict.compliance.licenseValidTitle}</span>
                  </div>
                  <div className="font-mono-tabular text-xs text-slate-300">
                    {licenseResult.organization} · {licenseResult.tier} · max_endpoints=
                    {licenseResult.max_endpoints}
                  </div>
                  <div className="font-mono-tabular text-xs text-slate-400">
                    Expires: {licenseResult.expires_at}
                  </div>
                </div>
              )}

              {auditHash && (
                <div className="border-t border-slate-800 pt-3 text-xs text-slate-400">
                  <div>{dict.compliance.auditReceiptLabel}</div>
                  <div className="font-mono-tabular mt-1 break-all text-emerald-400">
                    {auditHash}
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      )}
        </>
      )}
    </div>
  );
}
