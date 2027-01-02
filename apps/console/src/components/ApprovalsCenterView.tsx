"use client";

import React, { useState } from "react";
import { CheckCircle2, Play, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import {
  UuidSchema,
  type ApprovalCategory,
  type ApprovalDecision,
  type ApprovalRecord,
} from "@/lib/contracts";

interface ApprovalsCenterViewProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

const CATEGORIES: Array<{ id: ApprovalCategory; labelEn: string; labelBn: string }> = [
  {
    id: "incident_response",
    labelEn: "Incident Response Containment",
    labelBn: "ইনসিডেন্ট রেসপন্স কনটেইনমেন্ট",
  },
  {
    id: "privileged_operation",
    labelEn: "Privileged Configuration Operation",
    labelBn: "প্রিভিলেজড কনফিগারেশন অপারেশন",
  },
  {
    id: "production_deploy",
    labelEn: "Production Rule / Release Deployment",
    labelBn: "প্রোডাকশন রুল / রিলিজ ডিপ্লয়মেন্ট",
  },
];

export function ApprovalsCenterView({ onRefreshingChange }: ApprovalsCenterViewProps) {
  const { locale, activeTenantId, principal, authHeaders } = useConsoleSession();
  const bn = locale === "bn";

  // Proposal creation state
  const [category, setCategory] = useState<ApprovalCategory>("incident_response");
  const [actionName, setActionName] = useState("");
  const [targetResource, setTargetResource] = useState("");
  const [justification, setJustification] = useState("");
  const [ttlMinutes, setTtlMinutes] = useState(120);

  // Decision / Execution state (operators can act on a tracked record or enter an approval UUID handed off by a peer)
  const [targetApprovalId, setTargetApprovalId] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [expectedCategory, setExpectedCategory] = useState<ApprovalCategory>("incident_response");

  // Session-scoped ledger of server-returned proposals (zero fabricated data)
  const [records, setRecords] = useState<ApprovalRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; message: string } | null>(null);

  function upsertRecord(raw: unknown) {
    if (!raw || typeof raw !== "object") return;
    const obj = raw as Record<string, unknown>;
    const candidate = (obj.approval && typeof obj.approval === "object"
      ? obj.approval
      : obj) as Partial<ApprovalRecord>;
    if (typeof candidate.approval_id !== "string") return;
    const normalized: ApprovalRecord = {
      approval_id: candidate.approval_id,
      tenant_id: String(candidate.tenant_id ?? activeTenantId ?? ""),
      category: (candidate.category as ApprovalCategory) ?? category,
      action_name: String(candidate.action_name ?? actionName),
      target_resource: String(candidate.target_resource ?? targetResource),
      justification: String(candidate.justification ?? justification),
      status: (candidate.status as ApprovalRecord["status"]) ?? "pending",
      requested_by: String(candidate.requested_by ?? principal?.sub ?? ""),
      approved_by: candidate.approved_by ?? null,
      decision_note: candidate.decision_note ?? null,
      created_at: candidate.created_at,
      expires_at: candidate.expires_at,
      decided_at: candidate.decided_at ?? null,
      executed_at: candidate.executed_at ?? null,
      audit_entry_hash:
        typeof obj.audit_entry_hash === "string"
          ? obj.audit_entry_hash
          : candidate.audit_entry_hash ?? null,
    };
    setTargetApprovalId(normalized.approval_id);
    setExpectedCategory(normalized.category);
    setRecords((prev) => {
      const idx = prev.findIndex((item) => item.approval_id === normalized.approval_id);
      if (idx === -1) return [normalized, ...prev];
      const next = [...prev];
      next[idx] = { ...prev[idx], ...normalized };
      return next;
    });
  }

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    onRefreshingChange(true);
    try {
      const payload: Record<string, unknown> = {
        category,
        action_name: actionName.trim(),
        target_resource: targetResource.trim(),
        justification: justification.trim(),
        ttl_minutes: Number(ttlMinutes),
      };
      if (activeTenantId) {
        payload.tenant_id = activeTenantId;
      }

      const res = await fetch("/api/console/approvals/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
          ...authHeaders(),
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok) {
        setFeedback({
          kind: "error",
          message:
            (typeof data?.detail === "string" && data.detail) ||
            (bn
              ? `প্রস্তাব তৈরি ব্যর্থ হয়েছে (HTTP ${res.status})।`
              : `Approval proposal rejected by Control Plane (HTTP ${res.status}).`),
        });
        return;
      }
      upsertRecord(data);
      setActionName("");
      setTargetResource("");
      setJustification("");
      setFeedback({
        kind: "ok",
        message: bn
          ? "ফোর-আইজ অনুমোদন প্রস্তাব WORM অডিট লেজারে সংরক্ষিত হয়েছে। এখন একজন ভিন্ন অনুমোদিত MFA অপারেটর এটি পর্যালোচনা করবেন।"
          : "Four-eyes approval proposal recorded in the WORM audit ledger. A separate MFA-verified approver must now review and decide.",
      });
    } catch {
      setFeedback({
        kind: "error",
        message: bn
          ? "Control Plane API-এর সাথে যোগাযোগ করা যায়নি।"
          : "Unable to contact GovShield Control Plane API.",
      });
    } finally {
      setBusy(false);
      onRefreshingChange(false);
    }
  }

  async function handleDecide(decision: ApprovalDecision) {
    setFeedback(null);
    const idValid = UuidSchema.safeParse(targetApprovalId.trim());
    if (!idValid.success) {
      setFeedback({
        kind: "error",
        message: bn
          ? "সঠিক Approval UUID প্রদান করুন।"
          : "Provide a valid Approval UUID before submitting a decision.",
      });
      return;
    }

    setBusy(true);
    onRefreshingChange(true);
    try {
      const payload: Record<string, unknown> = {
        decision,
        note: decisionNote.trim(),
      };
      if (activeTenantId) {
        payload.tenant_id = activeTenantId;
      }

      const res = await fetch(
        `/api/console/approvals/${encodeURIComponent(idValid.data)}/decide`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok) {
        setFeedback({
          kind: "error",
          message:
            (typeof data?.detail === "string" && data.detail) ||
            (bn
              ? `সিদ্ধান্ত প্রত্যাখ্যাত হয়েছে (HTTP ${res.status})। একই অপারেটর নিজের প্রস্তাব অনুমোদন করতে পারেন না।`
              : `Decision rejected by Control Plane (HTTP ${res.status}). Self-approval and non-MFA approvals are prohibited.`),
        });
        return;
      }
      upsertRecord(data);
      setDecisionNote("");
      setFeedback({
        kind: "ok",
        message:
          decision === "approved"
            ? bn
              ? "প্রস্তাবটি স্বাধীন অপারেটর দ্বারা অনুমোদিত এবং অডিট-স্বাক্ষরিত হয়েছে।"
              : "Proposal independently approved and committed to WORM audit ledger."
            : bn
              ? "প্রস্তাবটি প্রত্যাখ্যান করা হয়েছে এবং অডিট-স্বাক্ষরিত হয়েছে।"
              : "Proposal rejected and committed to WORM audit ledger.",
      });
    } catch {
      setFeedback({
        kind: "error",
        message: bn
          ? "সিদ্ধান্ত জমা দিতে নেটওয়ার্ক ত্রুটি হয়েছে।"
          : "Network error submitting approval decision.",
      });
    } finally {
      setBusy(false);
      onRefreshingChange(false);
    }
  }

  async function handleExecute() {
    setFeedback(null);
    const idValid = UuidSchema.safeParse(targetApprovalId.trim());
    if (!idValid.success) {
      setFeedback({
        kind: "error",
        message: bn
          ? "এক্সিকিউট করার জন্য সঠিক Approval UUID প্রদান করুন।"
          : "Provide a valid approved Proposal UUID before execution.",
      });
      return;
    }

    setBusy(true);
    onRefreshingChange(true);
    try {
      const payload: Record<string, unknown> = {
        expected_category: expectedCategory,
      };
      if (activeTenantId) {
        payload.tenant_id = activeTenantId;
      }

      const res = await fetch(
        `/api/console/approvals/${encodeURIComponent(idValid.data)}/execute`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok) {
        setFeedback({
          kind: "error",
          message:
            (typeof data?.detail === "string" && data.detail) ||
            (bn
              ? `এক্সিকিউশন প্রত্যাখ্যাত হয়েছে (HTTP ${res.status})।`
              : `Execution rejected by Control Plane (HTTP ${res.status}).`),
        });
        return;
      }
      upsertRecord(data);
      setFeedback({
        kind: "ok",
        message: bn
          ? "অনুমোদিত অ্যাকশনটি একবার-ব্যবহারযোগ্য (single-use) টোকেনসহ সফলভাবে এক্সিকিউট ও WORM-লগ করা হয়েছে।"
          : "Approved action executed once (anti-replay enforced) and recorded in the WORM audit chain.",
      });
    } catch {
      setFeedback({
        kind: "error",
        message: bn
          ? "এক্সিকিউশন অনুরোধে নেটওয়ার্ক ত্রুটি হয়েছে।"
          : "Network error executing approved action.",
      });
    } finally {
      setBusy(false);
      onRefreshingChange(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight">
              {bn
                ? "ফোর-আইজ ডুয়াল-কন্ট্রোল অনুমোদন কেন্দ্র (SOAR & Privileged)"
                : "Four-Eyes Dual-Control Approvals Center"}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">
              {bn
                ? "উচ্চ-ঝুঁকির কনটেইনমেন্ট, রুল ডিপ্লয়মেন্ট ও প্রিভিলেজড অপারেশন কার্যকর করার আগে দুটি ভিন্ন মানব অপারেটরের অনুমোদন বাধ্যতামূলক। প্রতিটি ধাপ সার্ভার-সাইড RBAC, MFA এবং WORM SHA-256 অডিট চেইনের মাধ্যমে যাচাই করা হয়।"
                : "High-impact containment, rule rollouts, and privileged operations require strict separation of duties between requester and an independent MFA-verified approver, enforced server-side with WORM SHA-256 audit logging."}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            <span>
              {bn ? "দায়িত্ব বিভাজন সক্রিয়" : "SoD Enforced"} · {principal?.role ?? "—"}
            </span>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-3 rounded-lg border px-4 py-3 text-xs leading-relaxed ${
              feedback.kind === "ok"
                ? "border-emerald-500/40 bg-emerald-500/10 text-[var(--text-primary)]"
                : "border-rose-500/40 bg-rose-500/10 text-[var(--text-primary)]"
            }`}
          >
            {feedback.message}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Step 1: Create Four-Eyes Proposal */}
        <form
          onSubmit={handleCreateRequest}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1 border-b border-[var(--border-subtle)] pb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "১. নতুন অনুমোদন প্রস্তাব তৈরি করুন" : "1. Propose High-Impact Action"}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              POST /api/console/approvals/requests → /api/v1/approvals/requests
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                {bn ? "অপারেশন বিভাগ" : "Approval Category"}
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ApprovalCategory)}
                className="w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {bn ? c.labelBn : c.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                {bn ? "মেয়াদ (মিনিট, ৫–১৪৪০)" : "TTL Window (minutes, 5–1440)"}
              </span>
              <input
                type="number"
                min={5}
                max={1440}
                value={ttlMinutes}
                onChange={(e) => setTtlMinutes(Number(e.target.value))}
                required
                className="w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs font-mono text-[var(--text-primary)]"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? "অ্যাকশনের নাম (১–৮০ অক্ষর)" : "Action Name (1–80 chars)"}
            </span>
            <input
              type="text"
              required
              maxLength={80}
              value={actionName}
              onChange={(e) => setActionName(e.target.value)}
              placeholder={
                bn
                  ? "যেমন: quarantine_compromised_subnet"
                  : "e.g., quarantine_compromised_subnet"
              }
              className="w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? "টার্গেট রিসোর্স (১–১৬০ অক্ষর)" : "Target Resource (1–160 chars)"}
            </span>
            <input
              type="text"
              required
              maxLength={160}
              value={targetResource}
              onChange={(e) => setTargetResource(e.target.value)}
              placeholder={
                bn
                  ? "যেমন: host:prod-fin-gateway-02"
                  : "e.g., host:prod-fin-gateway-02"
              }
              className="w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs font-mono text-[var(--text-primary)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? "যৌক্তিকতা ও টিকিট রেফারেন্স (৮–৫০০ অক্ষর)" : "Justification & Ticket Ref (8–500 chars)"}
            </span>
            <textarea
              required
              minLength={8}
              maxLength={500}
              rows={3}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder={
                bn
                  ? "ঘটনার টিকিট নম্বর এবং কেন এই অপারেশন প্রয়োজন তা উল্লেখ করুন..."
                  : "Cite incident ticket ID and operational evidence justifying this action..."
              }
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>{bn ? "প্রস্তাব জমা দিন" : "Submit Four-Eyes Proposal"}</span>
          </button>
        </form>

        {/* Step 2 & 3: Independent Decision & Single-Use Execution */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
          <div className="space-y-1 border-b border-[var(--border-subtle)] pb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "২. স্বাধীন পর্যালোচনা ও এককালীন এক্সিকিউশন" : "2. Independent Review & Single-Use Execute"}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              POST /api/console/approvals/:id/decide · /execute
            </p>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? "Approval UUID" : "Approval UUID"}
            </span>
            <input
              type="text"
              value={targetApprovalId}
              onChange={(e) => setTargetApprovalId(e.target.value)}
              placeholder="00000000-0000-4000-8000-000000000000"
              className="w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs font-mono text-[var(--text-primary)]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? "পর্যালোচনা নোট (সর্বোচ্চ ৫০০ অক্ষর)" : "Reviewer Decision Note (max 500 chars)"}
            </span>
            <textarea
              rows={2}
              maxLength={500}
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder={
                bn
                  ? "অনুমোদন বা প্রত্যাখ্যানের কারণ লিখুন..."
                  : "Document verification reason for approval or rejection..."
              }
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </label>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecide("approved")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{bn ? "অনুমোদন করুন" : "Approve Proposal"}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecide("rejected")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-500 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>{bn ? "প্রত্যাখ্যান করুন" : "Reject Proposal"}</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                {bn ? "এক্সিকিউশন ক্যাটাগরি বাইন্ডিং" : "Expected Category Binding (Anti-Confusion)"}
              </span>
              <select
                value={expectedCategory}
                onChange={(e) => setExpectedCategory(e.target.value as ApprovalCategory)}
                className="w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {bn ? c.labelBn : c.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExecute()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{bn ? "অনুমোদিত অ্যাকশন এক্সিকিউট করুন" : "Execute Approved Action (Single-Use)"}</span>
            </button>
          </div>
        </section>
      </div>

      {/* Session Activity Ledger */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? "সেশন অনুমোদন লেজার (সার্ভার-যাচাইকৃত)" : "Session Approvals Ledger (Server-Verified)"}
          </h2>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {records.length} {bn ? "রেকর্ড" : "records"}
          </span>
        </div>

        {records.length === 0 ? (
          <div className="p-6 text-xs text-[var(--text-secondary)]">
            {bn
              ? "এই সেশনে এখনো কোনো অনুমোদন প্রস্তাব জমা দেওয়া হয়নি। নতুন প্রস্তাব তৈরি করুন অথবা সহকর্মীর Approval UUID বসিয়ে সিদ্ধান্ত দিন।"
              : "No approval proposals submitted in this browser session yet. Create a proposal above or paste a peer Approval UUID to review and decide."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)]">
                  <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--text-secondary)]">
                    Approval ID
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--text-secondary)]">
                    {bn ? "বিভাগ ও অ্যাকশন" : "Category & Action"}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--text-secondary)]">
                    {bn ? "টার্গেট" : "Target"}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--text-secondary)]">
                    {bn ? "স্ট্যাটাস" : "Status"}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--text-secondary)]">
                    {bn ? "নির্বাচন" : "Select"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {records.map((rec) => (
                  <tr key={rec.approval_id} className="hover:bg-[var(--surface-secondary)]/60">
                    <td className="px-4 py-2.5 font-mono text-[var(--text-primary)]">
                      {rec.approval_id}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                      <div className="font-medium text-[var(--text-primary)]">{rec.action_name}</div>
                      <div className="font-mono text-xs text-[var(--text-muted)]">{rec.category}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">
                      {rec.target_resource}
                    </td>
                    <td className="px-4 py-2.5 font-mono uppercase text-[var(--accent-primary)]">
                      {rec.status}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTargetApprovalId(rec.approval_id);
                          setExpectedCategory(rec.category);
                        }}
                        className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        {bn ? "নির্বাচন করুন" : "Inspect"}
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
