"use client";

import React, { useCallback, useEffect, useState } from "react";
import { OctagonAlert, Power, ShieldCheck, Lock, LayoutGrid, UserPlus, Ban, RotateCcw } from "lucide-react";
import { AUTHORIZATION_REVOKED_EVENT, useConsoleSession } from "@/context/ConsoleSessionContext";
import { ConsoleErrorState, ConsoleLoadingSkeleton } from "@/components/ui/ConsolePrimitives";

interface PortalAssignmentItem {
  id: string;
  sub: string;
  tenant_id: string;
  portal_id: string;
  authorized_modules: string[];
  scope_type: string;
  status: string;
  reason: string;
  expires_at_iso?: string | null;
}

interface PortalAuditItem {
  event_type: string;
  actor_sub: string;
  target_sub: string;
  tenant_id: string;
  portal_id?: string;
  detail?: string;
  timestamp_iso: string;
}

const PORTAL_IDS = ["soc", "forensics", "rules", "executive", "command"] as const;

interface PlatformAdminViewProps {
  refreshSignal: number;
  onRefreshingChange: (refreshing: boolean) => void;
}

interface KillSwitchStatePayload {
  env_hard_override?: boolean;
  controls?: Array<{
    scope: string;
    target: string;
    disabled: boolean;
    reason?: string;
    updated_at?: string;
  }>;
}

export function PlatformAdminView({
  refreshSignal,
  onRefreshingChange,
}: PlatformAdminViewProps) {
  const { locale, principal, authHeaders } = useConsoleSession();
  const bn = locale === "bn";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [killSwitchState, setKillSwitchState] = useState<KillSwitchStatePayload | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [portalCatalog, setPortalCatalog] = useState<Record<string, string[]>>({
    soc: ["alerts", "foundation", "siem", "intel_vuln", "soar_approvals"],
    forensics: ["audit", "forensic_custody"],
    rules: ["rules", "detections"],
    executive: ["compliance", "pilots", "agency_workspace", "session", "platform_admin"],
    command: ["national_cyber_command", "privileged_approvals"],
  });
  const [portalAssignments, setPortalAssignments] = useState<PortalAssignmentItem[]>([]);
  const [portalAuditEvents, setPortalAuditEvents] = useState<PortalAuditItem[]>([]);
  const [paTargetSub, setPaTargetSub] = useState("");
  const [paTenantId, setPaTenantId] = useState(principal?.tenantId ?? "");
  const [paPortalId, setPaPortalId] = useState<string>("soc");
  const [paModules, setPaModules] = useState<string[]>(["alerts", "siem"]);
  const [paScopeType, setPaScopeType] = useState<"STANDARD" | "TEMPORARY" | "EMERGENCY">("STANDARD");
  const [paTtlMinutes, setPaTtlMinutes] = useState<number>(240);
  const [paRenewTtlMinutes, setPaRenewTtlMinutes] = useState<number>(240);
  const [paTicketRef, setPaTicketRef] = useState("");
  const [paReason, setPaReason] = useState("");
  const [paRevokeReason, setPaRevokeReason] = useState("");

  const isSuperAdmin = principal?.role === "platform_superadmin";
  const isPrivilegedAdmin =
    principal?.role === "platform_superadmin" || principal?.role === "tenant_admin";

  const loadKillSwitch = useCallback(async () => {
    setLoading(true);
    onRefreshingChange(true);
    setError(null);
    try {
      const [res, paRes] = await Promise.all([
        fetch("/api/console/ai-kill-switch", {
          headers: authHeaders(),
          cache: "no-store",
        }),
        isSuperAdmin
          ? fetch("/api/console/portal-assignments", {
              headers: authHeaders(),
              cache: "no-store",
            })
          : Promise.resolve(null),
      ]);
      if (res.ok) {
        const data = (await res.json()) as KillSwitchStatePayload;
        setKillSwitchState(data);
      } else {
        const errPayload = (await res.json().catch(() => null)) as { detail?: string } | null;
        setError(
          errPayload?.detail ??
            `Control Plane AI Kill Switch status unavailable (HTTP ${res.status}).`
        );
      }
      if (paRes && paRes.ok) {
        const paData = (await paRes.json()) as {
          portal_catalog?: Record<string, string[]>;
          assignments?: PortalAssignmentItem[];
          audit_events?: PortalAuditItem[];
        };
        if (paData.portal_catalog) {
          setPortalCatalog(paData.portal_catalog);
        }
        setPortalAssignments(paData.assignments ?? []);
        setPortalAuditEvents(paData.audit_events ?? []);
      } else if (paRes && paRes.status === 403) {
        const errPayload = (await paRes.json().catch(() => null)) as { detail?: string } | null;
        setError(errPayload?.detail ?? "Portal assignment administration forbidden (HTTP 403).");
        window.dispatchEvent(new Event(AUTHORIZATION_REVOKED_EVENT));
      }
    } catch {
      setError(
        bn
          ? "AI কিল সুইচ স্ট্যাটাস লোড করা যায়নি।"
          : "Unable to load AI Kill Switch state from the Control Plane BFF."
      );
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [authHeaders, onRefreshingChange, bn, isSuperAdmin]);

  useEffect(() => {
    void loadKillSwitch();
  }, [loadKillSwitch, refreshSignal]);

  function handlePortalChange(nextPortal: string) {
    setPaPortalId(nextPortal);
    setPaModules(portalCatalog[nextPortal] ?? []);
  }

  function toggleModule(mod: string) {
    setPaModules((prev) =>
      prev.includes(mod) ? prev.filter((item) => item !== mod) : [...prev, mod]
    );
  }

  async function handleAssignPortal() {
    if (paTargetSub.trim().length < 2 || paReason.trim().length < 6 || paModules.length === 0) {
      setError(
        bn
          ? "টার্গেট ব্যবহারকারী, কমপক্ষে একটি মডিউল এবং ৬+ অক্ষরের কারণ লিখুন।"
          : "Enter target subject (2+ chars), select at least one module, and provide a 6+ char audit reason."
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/console/portal-assignments", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          target_sub: paTargetSub.trim(),
          tenant_id: paTenantId.trim() || "*",
          portal_id: paPortalId,
          authorized_modules: paModules,
          scope_type: paScopeType,
          reason: paReason.trim(),
          ttl_minutes: paScopeType === "STANDARD" ? undefined : paTtlMinutes,
          incident_ticket_ref: paScopeType === "EMERGENCY" ? paTicketRef.trim() : undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        assignment?: PortalAssignmentItem;
        detail?: string;
      } | null;
      if (!res.ok) {
        setError(data?.detail ?? `Portal assignment rejected (HTTP ${res.status}).`);
        if (res.status === 403) {
          window.dispatchEvent(new Event(AUTHORIZATION_REVOKED_EVENT));
        }
      } else {
        setStatusMessage(
          `Assigned portal '${data?.assignment?.portal_id ?? paPortalId}' to ${paTargetSub.trim()} (${data?.assignment?.id ?? "active"}).`
        );
        setPaReason("");
        setPaTicketRef("");
        if (principal?.sub && paTargetSub.trim() === principal.sub) {
          window.dispatchEvent(new Event(AUTHORIZATION_REVOKED_EVENT));
        }
        await loadKillSwitch();
      }
    } catch {
      setError("Failed to assign portal permissions.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevokePortal(item: PortalAssignmentItem) {
    const cleanReason =
      paRevokeReason.trim().length >= 6
        ? paRevokeReason.trim()
        : `Revoked ${item.portal_id} portal access for ${item.sub}`;
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/console/portal-assignments/revoke", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          assignment_id: item.id,
          reason: cleanReason,
        }),
      });
      const data = (await res.json().catch(() => null)) as { detail?: string } | null;
      if (!res.ok) {
        setError(data?.detail ?? `Portal revocation failed (HTTP ${res.status}).`);
        if (res.status === 403) {
          window.dispatchEvent(new Event(AUTHORIZATION_REVOKED_EVENT));
        }
      } else {
        setStatusMessage(`Revoked portal assignment ${item.id} (${item.portal_id}).`);
        setPaRevokeReason("");
        if (principal?.sub && item.sub === principal.sub) {
          window.dispatchEvent(new Event(AUTHORIZATION_REVOKED_EVENT));
        }
        await loadKillSwitch();
      }
    } catch {
      setError("Failed to revoke portal assignment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRenewPortal(item: PortalAssignmentItem) {
    const safeTtl = Math.min(43200, Math.max(15, Math.round(paRenewTtlMinutes) || 240));
    const cleanReason =
      paRevokeReason.trim().length >= 6
        ? paRevokeReason.trim()
        : `Renewed ${item.portal_id} ${item.scope_type.toLowerCase()} access for ${item.sub}`;
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/console/portal-assignments/renew", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          assignment_id: item.id,
          ttl_minutes: safeTtl,
          reason: cleanReason,
        }),
      });
      const data = (await res.json().catch(() => null)) as { detail?: string } | null;
      if (!res.ok) {
        setError(data?.detail ?? `Portal renewal failed (HTTP ${res.status}).`);
        if (res.status === 403) {
          window.dispatchEvent(new Event(AUTHORIZATION_REVOKED_EVENT));
        }
      } else {
        setStatusMessage(
          `Renewed portal assignment ${item.id} (${item.portal_id}) for ${safeTtl} minutes.`
        );
        setPaRevokeReason("");
        if (principal?.sub && item.sub === principal.sub) {
          window.dispatchEvent(new Event(AUTHORIZATION_REVOKED_EVENT));
        }
        await loadKillSwitch();
      }
    } catch {
      setError("Failed to renew portal assignment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleKillSwitchAction(action: "activate" | "deactivate", scope: string) {
    if (reason.trim().length < 8) {
      setError(
        bn
          ? "কমপক্ষে ৮ অক্ষরের অডিট কারণ লিখুন।"
          : "Provide an audit justification of at least 8 characters."
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/console/ai-kill-switch", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          scope,
          target: "all",
          reason: reason.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as { detail?: string } | null;
      if (!res.ok) {
        setError(data?.detail ?? `Kill switch command rejected (HTTP ${res.status}).`);
      } else {
        setStatusMessage(
          action === "activate"
            ? bn
              ? `${scope} AI কিল সুইচ সক্রিয় করা হয়েছে এবং অডিট চেইনে নথিভুক্ত হয়েছে।`
              : `${scope} AI Kill Switch activated and recorded in the immutable audit ledger.`
            : bn
              ? `${scope} AI পুনরায় চালু করা হয়েছে।`
              : `${scope} AI scope reactivated.`
        );
        setReason("");
        await loadKillSwitch();
      }
    } catch {
      setError(
        bn ? "কিল সুইচ কমান্ড পাঠানো যায়নি।" : "Failed to dispatch AI Kill Switch command."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="platform-admin-heading" className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <p className="text-xs font-medium text-[var(--status-danger)]">
          {bn
            ? "L5 সর্বোচ্চ সীমাবদ্ধ · প্ল্যাটফর্ম অ্যাডমিন ও AI জরুরি নিয়ন্ত্রণ"
            : "L5 Highly Restricted · Platform Administration & AI Emergency Governance"}
        </p>
        <h1
          id="platform-admin-heading"
          className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]"
        >
          <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>
            {bn ? "প্ল্যাটফর্ম অ্যাডমিন ও AI কিল সুইচ" : "Platform Admin & AI Kill Switch"}
          </span>
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {bn
            ? "সার্বভৌম AI ইমার্জেন্সি কিল সুইচ, সেশন বাতিলকরণ নীতি এবং ডুয়াল-কন্ট্রোল অডিট পরিচালনা।"
            : "Manage sovereign AI emergency shutdown controls, session revocation posture, and dual-control governance."}
        </p>
      </div>

      {!isPrivilegedAdmin && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-xs text-[var(--status-warning)]"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            {bn
              ? "আপনার বর্তমান রোল শুধুমাত্র পর্যবেক্ষণের জন্য অনুমোদিত। AI কিল সুইচ পরিবর্তনের জন্য Platform Superadmin বা Agency Admin ও MFA প্রয়োজন।"
              : "Your current role has read-only visibility here. Modifying AI Kill Switch controls requires Platform Superadmin or Agency Admin privileges with verified MFA."}
          </div>
        </div>
      )}

      {error && (
        <ConsoleErrorState
          title={bn ? "প্ল্যাটফর্ম কন্ট্রোল ত্রুটি" : "Platform Control Error"}
          message={error}
          onRetry={() => void loadKillSwitch()}
          retryLabel={bn ? "পুনরায় চেষ্টা" : "Retry"}
        />
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 text-sm text-[var(--status-success)]"
        >
          {statusMessage}
        </div>
      )}

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <OctagonAlert className="h-4 w-4 text-[var(--status-danger)]" aria-hidden="true" />
            <span>{bn ? "AI জরুরি কিল সুইচ নিয়ন্ত্রণ" : "AI Emergency Kill Switch Controls"}</span>
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
            {killSwitchState?.env_hard_override
              ? bn
                ? "ENV হার্ড ওভাররাইড সক্রিয়"
                : "ENV Hard Override Active"
              : bn
                ? "রানটাইম কন্ট্রোল সক্রিয়"
                : "Runtime Control Active"}
          </span>
        </div>

        <div className="space-y-2">
          <label htmlFor="ks-reason" className="block text-xs font-medium text-[var(--text-secondary)]">
            {bn ? "অডিট কারণ (সর্বনিম্ন ৮ অক্ষর)" : "Audit Justification (minimum 8 characters)"}
          </label>
          <input
            id="ks-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={!isPrivilegedAdmin || submitting}
            placeholder={
              bn
                ? "যেমন: সন্দেহজনক প্রম্পট ইনজেকশন বা বহির্গমন সুরক্ষার জন্য জরুরি বন্ধ..."
                : "e.g., Emergency AI containment triggered during incident response..."
            }
            className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-50"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!isPrivilegedAdmin || submitting}
            onClick={() => void handleKillSwitchAction("activate", "EXTERNAL_EGRESS")}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2 text-xs font-semibold text-[var(--status-warning)] hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
          >
            <Power className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? "বহিরাগত AI ইগ্রেস বন্ধ করুন" : "Block External AI Egress"}</span>
          </button>

          <button
            type="button"
            disabled={!isPrivilegedAdmin || submitting}
            onClick={() => void handleKillSwitchAction("activate", "GLOBAL")}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-2 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
          >
            <OctagonAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? "গ্লোবাল AI কিল সুইচ চালু করুন" : "Activate Global AI Kill Switch"}</span>
          </button>
        </div>

        {loading ? (
          <ConsoleLoadingSkeleton rows={2} />
        ) : (
          <div className="overflow-x-auto border-t border-[var(--border-subtle)] pt-3">
            <table className="w-full text-left text-xs">
              <thead className="text-[var(--text-muted)]">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">{bn ? "স্কোপ" : "Scope"}</th>
                  <th scope="col" className="py-2 pr-4 font-medium">{bn ? "টার্গেট" : "Target"}</th>
                  <th scope="col" className="py-2 pr-4 font-medium">{bn ? "অবস্থা" : "State"}</th>
                  <th scope="col" className="py-2 font-medium">{bn ? "কারণ" : "Reason"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {(killSwitchState?.controls ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-3 text-[var(--text-secondary)]">
                      {bn
                        ? "কোনো সক্রিয় কিল সুইচ ব্লক নেই (স্বাভাবিক অপারেশন)।"
                        : "No active AI kill switch blocks (nominal operation)."}
                    </td>
                  </tr>
                ) : (
                  (killSwitchState?.controls ?? []).map((ctrl, idx) => (
                    <tr key={`${ctrl.scope}-${ctrl.target}-${idx}`}>
                      <td className="py-2 pr-4 font-mono-tabular text-[var(--text-primary)]">{ctrl.scope}</td>
                      <td className="py-2 pr-4 font-mono-tabular text-[var(--text-secondary)]">{ctrl.target}</td>
                      <td className="py-2 pr-4 font-medium text-[var(--status-danger)]">
                        {ctrl.disabled ? "DISABLED" : "ACTIVE"}
                      </td>
                      <td className="py-2 text-[var(--text-secondary)]">{ctrl.reason ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assigned-Portal & Module Access Governance */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <LayoutGrid className="h-4 w-4 text-[var(--status-info)]" aria-hidden="true" />
              <span>
                {bn
                  ? "নির্ধারিত-পোর্টাল ও মডিউল অ্যাক্সেস গভর্নেন্স"
                  : "Assigned-Portal & Module Access Governance"}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {bn
                ? "শুধুমাত্র অনুমোদিত পোর্টাল ও মডিউল নির্ধারণ, অস্থায়ী মেয়াদ ও তাৎক্ষণিক অ্যাক্সেস বাতিলকরণ পরিচালনা করুন।"
                : "Enforce least-privilege portal and module assignments, temporary TTL windows, emergency tickets, and immediate revocation."}
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {isSuperAdmin ? "Platform Superadmin Authorized" : "Superadmin Required"}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-5 space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <UserPlus className="h-3.5 w-3.5 text-[var(--status-info)]" aria-hidden="true" />
              <span>{bn ? "পোর্টাল অ্যাক্সেস নির্ধারণ" : "Assign Portal Access"}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="oidc-pa-sub" className="block text-[var(--text-secondary)] mb-1">
                  {bn ? "ব্যবহারকারী সাবজেক্ট (sub)" : "Target Subject (sub)"}
                </label>
                <input
                  id="oidc-pa-sub"
                  type="text"
                  value={paTargetSub}
                  onChange={(e) => setPaTargetSub(e.target.value)}
                  disabled={!isSuperAdmin || submitting}
                  placeholder="analyst-sub-01"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label htmlFor="oidc-pa-tenant" className="block text-[var(--text-secondary)] mb-1">
                  {bn ? "টেন্যান্ট আইডি (বা *)" : "Tenant ID (or *)"}
                </label>
                <input
                  id="oidc-pa-tenant"
                  type="text"
                  value={paTenantId}
                  onChange={(e) => setPaTenantId(e.target.value)}
                  disabled={!isSuperAdmin || submitting}
                  placeholder="tenant-uuid or *"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="oidc-pa-portal" className="block text-[var(--text-secondary)] mb-1">
                  {bn ? "পোর্টাল" : "Portal"}
                </label>
                <select
                  id="oidc-pa-portal"
                  value={paPortalId}
                  onChange={(e) => handlePortalChange(e.target.value)}
                  disabled={!isSuperAdmin || submitting}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[var(--text-primary)]"
                >
                  {PORTAL_IDS.map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="oidc-pa-scope" className="block text-[var(--text-secondary)] mb-1">
                  {bn ? "স্কোপ ধরন" : "Scope Type"}
                </label>
                <select
                  id="oidc-pa-scope"
                  value={paScopeType}
                  onChange={(e) =>
                    setPaScopeType(e.target.value as "STANDARD" | "TEMPORARY" | "EMERGENCY")
                  }
                  disabled={!isSuperAdmin || submitting}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[var(--text-primary)]"
                >
                  <option value="STANDARD">STANDARD</option>
                  <option value="TEMPORARY">TEMPORARY</option>
                  <option value="EMERGENCY">EMERGENCY</option>
                </select>
              </div>
            </div>

            {paScopeType !== "STANDARD" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="oidc-pa-ttl" className="block text-[var(--text-secondary)] mb-1">
                    {bn ? "মেয়াদ (মিনিট)" : "TTL (minutes)"}
                  </label>
                  <input
                    id="oidc-pa-ttl"
                    type="number"
                    min={15}
                    max={43200}
                    value={paTtlMinutes}
                    onChange={(e) => setPaTtlMinutes(Number(e.target.value) || 60)}
                    disabled={!isSuperAdmin || submitting}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                  />
                </div>
                {paScopeType === "EMERGENCY" && (
                  <div>
                    <label htmlFor="oidc-pa-ticket" className="block text-[var(--text-secondary)] mb-1">
                      {bn ? "টিকিট রেফারেন্স" : "Incident Ticket Ref"}
                    </label>
                    <input
                      id="oidc-pa-ticket"
                      type="text"
                      value={paTicketRef}
                      onChange={(e) => setPaTicketRef(e.target.value)}
                      disabled={!isSuperAdmin || submitting}
                      placeholder="INC-2026-0911"
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="oidc-pa-reason" className="block text-[var(--text-secondary)] mb-1">
                {bn ? "অডিট কারণ" : "Audit Justification"}
              </label>
              <input
                id="oidc-pa-reason"
                type="text"
                value={paReason}
                onChange={(e) => setPaReason(e.target.value)}
                disabled={!isSuperAdmin || submitting}
                placeholder="Authorized SOC & Forensics scoped rotation"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[var(--text-primary)]"
              />
            </div>

            <button
              type="button"
              disabled={!isSuperAdmin || submitting}
              onClick={() => void handleAssignPortal()}
              className="w-full min-h-[38px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-2 font-semibold text-[var(--accent-primary-fg)] disabled:opacity-40 cursor-pointer transition-colors"
            >
              {bn ? "পোর্টাল অ্যাসাইনমেন্ট সংরক্ষণ করুন" : "Save Portal Assignment"}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                {bn
                  ? `${paPortalId} পোর্টালের অনুমোদিত মডিউল`
                  : `Authorized Modules for '${paPortalId}'`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPaModules(portalCatalog[paPortalId] ?? [])}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setPaModules([])}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(portalCatalog[paPortalId] ?? []).map((mod) => (
                <label
                  key={mod}
                  className="flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-2 text-[var(--text-primary)] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={paModules.includes(mod)}
                    onChange={() => toggleModule(mod)}
                    disabled={!isSuperAdmin || submitting}
                    className="h-3.5 w-3.5"
                  />
                  <span className="font-mono text-xs">{mod}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-primary)]">
              {bn ? "সক্রিয় ও পূর্ববর্তী পোর্টাল অ্যাসাইনমেন্ট" : "Active & Historical Portal Assignments"}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="oidc-pa-renew-ttl" className="sr-only">
                {bn ? "নবায়ন মেয়াদ (মিনিট)" : "Renewal TTL (minutes)"}
              </label>
              <input
                id="oidc-pa-renew-ttl"
                type="number"
                min={15}
                max={43200}
                value={paRenewTtlMinutes}
                onChange={(e) => setPaRenewTtlMinutes(Number(e.target.value) || 240)}
                title={bn ? "নবায়ন মেয়াদ (মিনিট)" : "Renewal TTL (minutes)"}
                className="w-24 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-[var(--text-primary)]"
              />
              <input
                type="text"
                aria-label={bn ? "বাতিল বা নবায়নের কারণ" : "Revoke or renew justification"}
                value={paRevokeReason}
                onChange={(e) => setPaRevokeReason(e.target.value)}
                placeholder={bn ? "বাতিল বা নবায়নের কারণ লিখুন..." : "Revoke/renew reason (6+ chars)..."}
                className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[var(--text-muted)]">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">Subject</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Portal</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Scope</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Modules</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Status</th>
                  <th scope="col" className="py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {portalAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-3 text-[var(--text-secondary)]">
                      {bn
                        ? "কোনো পোর্টাল অ্যাসাইনমেন্ট রেকর্ড পাওয়া যায়নি।"
                        : "No explicit portal assignment overrides recorded yet."}
                    </td>
                  </tr>
                ) : (
                  portalAssignments.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 pr-3 font-mono-tabular text-[var(--text-primary)]">{item.sub}</td>
                      <td className="py-2 pr-3 font-mono-tabular text-[var(--accent-primary)]">{item.portal_id}</td>
                      <td className="py-2 pr-3 font-mono-tabular text-[var(--text-secondary)]">{item.scope_type}</td>
                      <td className="py-2 pr-3 text-[var(--text-secondary)]">{item.authorized_modules.join(", ")}</td>
                      <td className="py-2 pr-3 font-mono-tabular text-[var(--text-primary)]">{item.status}</td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {(item.status === "ACTIVE" || item.status === "EXPIRED") &&
                            (item.scope_type === "TEMPORARY" || item.scope_type === "EMERGENCY") && (
                              <button
                                type="button"
                                disabled={!isSuperAdmin || submitting}
                                onClick={() => void handleRenewPortal(item)}
                                className="inline-flex items-center gap-1 rounded bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                <span>{bn ? "নবায়ন" : "Renew"}</span>
                              </button>
                            )}
                          {item.status === "ACTIVE" ? (
                            <button
                              type="button"
                              disabled={!isSuperAdmin || submitting}
                              onClick={() => void handleRevokePortal(item)}
                              className="inline-flex items-center gap-1 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                            >
                              <Ban className="h-3 w-3" aria-hidden="true" />
                              <span>{bn ? "বাতিল" : "Revoke"}</span>
                            </button>
                          ) : item.status !== "EXPIRED" ? (
                            <span className="text-[var(--text-muted)]">—</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {portalAuditEvents.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-1">
              <div className="font-semibold text-[var(--text-secondary)]">
                {bn ? "পোর্টাল অনুমোদন ও অস্বীকার অডিট" : "Portal Authorization & Denial Audit"}
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 text-xs text-[var(--text-muted)]">
                {portalAuditEvents.slice(0, 10).map((ev, idx) => (
                  <div key={`${ev.timestamp_iso}-${idx}`} className="font-mono-tabular">
                    [{ev.event_type}] {ev.actor_sub} → {ev.target_sub} ({ev.portal_id ?? "*"}) {ev.detail ?? ""}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
