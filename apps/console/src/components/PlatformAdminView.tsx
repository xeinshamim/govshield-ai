"use client";

import React, { useCallback, useEffect, useState } from "react";
import { OctagonAlert, Power, ShieldCheck, Lock } from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";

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

  const isPrivilegedAdmin =
    principal?.role === "platform_superadmin" || principal?.role === "tenant_admin";

  const loadKillSwitch = useCallback(async () => {
    setLoading(true);
    onRefreshingChange(true);
    setError(null);
    try {
      const res = await fetch("/api/console/ai-kill-switch", {
        headers: authHeaders(),
        cache: "no-store",
      });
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
  }, [authHeaders, onRefreshingChange, bn]);

  useEffect(() => {
    void loadKillSwitch();
  }, [loadKillSwitch, refreshSignal]);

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
      <div className="border-b border-slate-800 pb-4">
        <p className="text-xs font-medium text-rose-400">
          {bn
            ? "L5 সর্বোচ্চ সীমাবদ্ধ · প্ল্যাটফর্ম অ্যাডমিন ও AI জরুরি নিয়ন্ত্রণ"
            : "L5 Highly Restricted · Platform Administration & AI Emergency Governance"}
        </p>
        <h1
          id="platform-admin-heading"
          className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-100"
        >
          <ShieldCheck className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          <span>
            {bn ? "প্ল্যাটফর্ম অ্যাডমিন ও AI কিল সুইচ" : "Platform Admin & AI Kill Switch"}
          </span>
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {bn
            ? "সার্বভৌম AI ইমার্জেন্সি কিল সুইচ, সেশন বাতিলকরণ নীতি এবং ডুয়াল-কন্ট্রোল অডিট পরিচালনা।"
            : "Manage sovereign AI emergency shutdown controls, session revocation posture, and dual-control governance."}
        </p>
      </div>

      {!isPrivilegedAdmin && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200"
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
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200"
        >
          {statusMessage}
        </div>
      )}

      <div className="rounded-lg border border-slate-800 bg-[#111B2E] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <OctagonAlert className="h-4 w-4 text-rose-400" aria-hidden="true" />
            <span>{bn ? "AI জরুরি কিল সুইচ নিয়ন্ত্রণ" : "AI Emergency Kill Switch Controls"}</span>
          </h2>
          <span className="font-mono-tabular text-xs text-slate-400">
            {killSwitchState?.env_hard_override
              ? bn
                ? "ENV হার্ড ওভাররাইড সক্রিয়"
                : "ENV HARD OVERRIDE ACTIVE"
              : bn
                ? "রানটাইম কন্ট্রোল সক্রিয়"
                : "Runtime Control Active"}
          </span>
        </div>

        <div className="space-y-2">
          <label htmlFor="ks-reason" className="block text-xs font-medium text-slate-300">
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
            className="w-full rounded-md border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-50"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!isPrivilegedAdmin || submitting}
            onClick={() => void handleKillSwitchAction("activate", "EXTERNAL_EGRESS")}
            className="inline-flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Power className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? "বহিরাগত AI ইগ্রেস বন্ধ করুন" : "Block External AI Egress"}</span>
          </button>

          <button
            type="button"
            disabled={!isPrivilegedAdmin || submitting}
            onClick={() => void handleKillSwitchAction("activate", "GLOBAL")}
            className="inline-flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <OctagonAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? "গ্লোবাল AI কিল সুইচ চালু করুন" : "Activate Global AI Kill Switch"}</span>
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400">
            {bn ? "কিল সুইচ অবস্থা যাচাই হচ্ছে..." : "Loading kill switch state..."}
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-slate-800 pt-3">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400">
                <tr>
                  <th className="py-2 pr-4 font-medium">{bn ? "স্কোপ" : "Scope"}</th>
                  <th className="py-2 pr-4 font-medium">{bn ? "টার্গেট" : "Target"}</th>
                  <th className="py-2 pr-4 font-medium">{bn ? "অবস্থা" : "State"}</th>
                  <th className="py-2 font-medium">{bn ? "কারণ" : "Reason"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(killSwitchState?.controls ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-3 text-slate-400">
                      {bn
                        ? "কোনো সক্রিয় কিল সুইচ ব্লক নেই (স্বাভাবিক অপারেশন)।"
                        : "No active AI kill switch blocks (nominal operation)."}
                    </td>
                  </tr>
                ) : (
                  (killSwitchState?.controls ?? []).map((ctrl, idx) => (
                    <tr key={`${ctrl.scope}-${ctrl.target}-${idx}`}>
                      <td className="py-2 pr-4 font-mono-tabular text-slate-200">{ctrl.scope}</td>
                      <td className="py-2 pr-4 font-mono-tabular text-slate-300">{ctrl.target}</td>
                      <td className="py-2 pr-4 font-medium text-rose-400">
                        {ctrl.disabled ? "DISABLED" : "ACTIVE"}
                      </td>
                      <td className="py-2 text-slate-400">{ctrl.reason ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
