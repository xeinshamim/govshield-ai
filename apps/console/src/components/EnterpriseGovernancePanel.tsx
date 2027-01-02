"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertOctagon, CheckCircle2, Lock, RefreshCw } from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import {
  fetchGovernanceModule,
  submitGovernanceAction,
  type AssuranceFrameworkKey,
  type GovernanceModuleKey,
  type GovernanceSuiteResponse,
} from "@/lib/governanceSuiteClient";

interface EnterpriseGovernancePanelProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

const MODULE_TABS: ReadonlyArray<{
  key: GovernanceModuleKey;
  labelEn: string;
  labelBn: string;
  docRange: string;
}> = [
  { key: "m1", labelEn: "Board & DoA", labelBn: "বোর্ড ও DoA", docRange: "DOC-089–091, 263" },
  { key: "m2", labelEn: "Legal & Claims", labelBn: "আইনি ও দাবি", docRange: "DOC-096, 101, 227, 259" },
  { key: "m3", labelEn: "Privacy & DSAR", labelBn: "প্রাইভেসি ও DSAR", docRange: "DOC-166, 201–205" },
  { key: "m4", labelEn: "Crypto & PQC", labelBn: "ক্রিপ্টো ও PQC", docRange: "DOC-158, 207, 235" },
  { key: "m5", labelEn: "Escrow & DR", labelBn: "এসক্রো ও DR", docRange: "DOC-162, 271, 273" },
  { key: "m6", labelEn: "Certifications", labelBn: "সার্টিফিকেশন", docRange: "DOC-005, 217–225" },
  { key: "m7", labelEn: "ERP & HR Sync", labelBn: "ERP ও HR সিঙ্ক", docRange: "DOC-111–133, 187–192" },
];

const FRAMEWORK_OPTIONS: ReadonlyArray<AssuranceFrameworkKey> = [
  "ISO27001_2022",
  "SOC2_TYPE_II",
  "ISO22301_2019",
  "ISO42001_2023",
  "NIST_CSF_2",
];

function asText(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function DataTable({
  headers,
  rows,
  emptyText,
}: {
  headers: string[];
  rows: Array<Array<React.ReactNode>>;
  emptyText: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-6 text-center text-xs text-[var(--text-secondary)]">
        {emptyText}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3.5 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {rows.map((cells, idx) => (
            <tr key={idx} className="hover:bg-[var(--surface-secondary)]/60">
              {cells.map((cell, cidx) => (
                <td key={cidx} className="px-3.5 py-2.5 text-[var(--text-primary)]">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EnterpriseGovernancePanel({
  refreshSignal,
  onRefreshingChange,
}: EnterpriseGovernancePanelProps) {
  const { locale, activeTenantId, principal, authHeaders, signOut } = useConsoleSession();
  const bn = locale === "bn";
  const isReadOnly = principal?.role === "auditor_readonly";

  const [activeModule, setActiveModule] = useState<GovernanceModuleKey>("m1");
  const [framework, setFramework] = useState<AssuranceFrameworkKey>("ISO27001_2022");
  const [data, setData] = useState<GovernanceSuiteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick-action form state per active module
  const [refCode, setRefCode] = useState("");
  const [titleText, setTitleText] = useState("");
  const [detailText, setDetailText] = useState("");

  const loadModule = useCallback(async () => {
    setLoading(true);
    onRefreshingChange(true);
    setError(null);
    setForbidden(null);

    try {
      const res = await fetchGovernanceModule({
        moduleKey: activeModule,
        tenantId: activeTenantId,
        framework: activeModule === "m6" ? framework : undefined,
        headers: authHeaders(),
      });
      if (res.status === 401) {
        signOut();
        return;
      }
      if (res.status === 403) {
        setForbidden(res.error ?? "Access denied by server-side RBAC policy.");
        setData(null);
        return;
      }
      if (!res.ok || !res.data) {
        setError(res.error ?? "Unable to load governance module data.");
        setData(null);
        return;
      }
      setData(res.data);
    } catch {
      setError(
        bn
          ? "কন্ট্রোল প্লেন এপিআই-এর সাথে যোগাযোগ করা যায়নি।"
          : "Network error communicating with Control Plane API."
      );
      setData(null);
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [activeModule, activeTenantId, framework, authHeaders, signOut, bn, onRefreshingChange]);

  useEffect(() => {
    setFeedback(null);
    setRefCode("");
    setTitleText("");
    setDetailText("");
    void loadModule();
  }, [loadModule, refreshSignal]);

  async function runQuickAction(action: string, payload: Record<string, unknown>, okMsg: string) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await submitGovernanceAction({
        action,
        payload: activeTenantId ? { tenant_id: activeTenantId, ...payload } : payload,
        headers: authHeaders(),
      });
      if (res.status === 401) {
        signOut();
        return;
      }
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? "Action rejected by backend policy." });
        return;
      }
      setFeedback({ ok: true, text: okMsg });
      setRefCode("");
      setTitleText("");
      setDetailText("");
      await loadModule();
    } catch {
      setFeedback({
        ok: false,
        text: bn ? "নেটওয়ার্ক ত্রুটির কারণে অনুরোধ ব্যর্থ হয়েছে।" : "Network error submitting action.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const refVal = refCode.trim();
    const titleVal = titleText.trim();
    const detailVal = detailText.trim();
    if (!refVal || !titleVal) return;

    if (activeModule === "m1") {
      void runQuickAction(
        "m1.create_committee",
        {
          committee_code: refVal,
          name: titleVal,
          mandate_summary: detailVal || "Board oversight charter pending formal ratification.",
          quorum_required: 3,
          chair_role_ref: "BOARD-CHAIR",
          independent_majority_required: true,
        },
        bn ? "কমিটি খসড়া সংরক্ষিত হয়েছে।" : "Board committee draft recorded."
      );
    } else if (activeModule === "m2") {
      void runQuickAction(
        "m2.submit_claim",
        {
          claim_ref: refVal,
          channel: "WEBSITE",
          claim_statement: titleVal,
        },
        bn ? "পাবলিক দাবি পর্যালোচনার জন্য জমা হয়েছে।" : "Public claim submitted for independent verification."
      );
    } else if (activeModule === "m3") {
      void runQuickAction(
        "m3.create_dsar",
        {
          dsar_ref: refVal,
          requester_ref: titleVal,
          request_type: "ACCESS",
          legal_basis_note: detailVal || "Pending DPO verification under applicable retention rules.",
        },
        bn ? "DSAR অনুরোধ লিপিবদ্ধ হয়েছে।" : "DSAR request recorded with pseudonymous reference."
      );
    } else if (activeModule === "m4") {
      void runQuickAction(
        "m4.create_pqc_wave",
        {
          wave_code: refVal,
          title: titleVal,
          target_algorithm: detailVal || "X25519+ML-KEM-768",
          target_quarter: "2027-Q4",
          owner_role_ref: "CRYPTO-BOARD",
        },
        bn ? "PQC ওয়েভ পরিকল্পনা যুক্ত হয়েছে।" : "PQC migration wave added."
      );
    } else if (activeModule === "m5") {
      void runQuickAction(
        "m5.record_drill",
        {
          drill_ref: refVal,
          drill_scope: "FAILOVER_TABLETOP",
          outcome: "PLANNED",
          summary: titleVal,
        },
        bn ? "রিস্টোর ড্রিল পরিকল্পনা সংরক্ষিত হয়েছে।" : "Restore drill plan recorded."
      );
    } else if (activeModule === "m6") {
      void runQuickAction(
        "m6.create_capa",
        {
          capa_ref: refVal,
          framework,
          title: titleVal,
          action_plan: detailVal || "Remediation plan awaiting independent evidence verification.",
          owner_role_ref: "ASSURANCE-LEAD",
        },
        bn ? "CAPA আইটেম যুক্ত হয়েছে।" : "CAPA item created."
      );
    } else if (activeModule === "m7") {
      void runQuickAction(
        "m7.sync_clearance",
        {
          person_ref: refVal,
          clearance_active: true,
          clearance_tier: "RESTRICTED",
          source_hris_ref: titleVal,
        },
        bn ? "সর্বনিম্ন ক্লিয়ারেন্স স্ট্যাটাস সিঙ্ক হয়েছে।" : "Minimal clearance status synced."
      );
    }
  }

  const activeMeta = MODULE_TABS.find((t) => t.key === activeModule) ?? MODULE_TABS[0];

  const formLabels: Record<
    GovernanceModuleKey,
    { refLabel: string; titleLabel: string; detailLabel: string; cta: string }
  > = {
    m1: {
      refLabel: bn ? "কমিটি কোড" : "Committee code",
      titleLabel: bn ? "কমিটির নাম" : "Committee name",
      detailLabel: bn ? "ম্যান্ডেট সারসংক্ষেপ" : "Mandate summary",
      cta: bn ? "কমিটি যুক্ত করুন" : "Add committee",
    },
    m2: {
      refLabel: bn ? "দাবি রেফ" : "Claim reference",
      titleLabel: bn ? "দাবির বিবৃতি" : "Claim statement",
      detailLabel: bn ? "নোট (ঐচ্ছিক)" : "Note (optional)",
      cta: bn ? "দাবি জমা দিন" : "Submit claim",
    },
    m3: {
      refLabel: bn ? "DSAR রেফ" : "DSAR reference",
      titleLabel: bn ? "সিউডোনিমাস আইডি" : "Pseudonymous requester ref",
      detailLabel: bn ? "আইনি ভিত্তি নোট" : "Legal basis note",
      cta: bn ? "DSAR রেকর্ড করুন" : "Record DSAR",
    },
    m4: {
      refLabel: bn ? "ওয়েভ কোড" : "Wave code",
      titleLabel: bn ? "শিরোনাম" : "Wave title",
      detailLabel: bn ? "টার্গেট অ্যালগরিদম" : "Target algorithm",
      cta: bn ? "PQC ওয়েভ যুক্ত করুন" : "Add PQC wave",
    },
    m5: {
      refLabel: bn ? "ড্রিল রেফ" : "Drill reference",
      titleLabel: bn ? "ড্রিল সারসংক্ষেপ" : "Drill summary",
      detailLabel: bn ? "নোট (ঐচ্ছিক)" : "Note (optional)",
      cta: bn ? "ড্রিল পরিকল্পনা করুন" : "Plan restore drill",
    },
    m6: {
      refLabel: bn ? "CAPA রেফ" : "CAPA reference",
      titleLabel: bn ? "শিরোনাম" : "CAPA title",
      detailLabel: bn ? "সংশোধন পরিকল্পনা" : "Action plan",
      cta: bn ? "CAPA যুক্ত করুন" : "Create CAPA",
    },
    m7: {
      refLabel: bn ? "সিউডোনিমাস কর্মী রেফ" : "Pseudonymous person ref",
      titleLabel: bn ? "HRIS সোর্স রেফ" : "HRIS source ref",
      detailLabel: bn ? "নোট (ঐচ্ছিক)" : "Note (optional)",
      cta: bn ? "ক্লিয়ারেন্স সিঙ্ক করুন" : "Sync clearance",
    },
  };

  function renderModuleTables() {
    if (!data) return null;
    if (activeModule === "m1") {
      const committees = data.committees?.committees ?? [];
      const resolutions = data.resolutions?.resolutions ?? [];
      const doa = data.doa?.doa_thresholds ?? [];
      const decisions = data.decisions?.decisions ?? [];
      return (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "বোর্ড কমিটি" : "Board Committees"} ({committees.length})
            </h3>
            <DataTable
              headers={["Code", "Name", "Quorum", "Status"]}
              rows={committees.map((c) => [
                <span key="c" className="font-mono tabular-nums">{asText(c.committee_code)}</span>,
                asText(c.name),
                <span key="q" className="font-mono tabular-nums">{asText(c.quorum_required)}</span>,
                asText(c.evidence_status, "PROPOSED"),
              ])}
              emptyText={bn ? "এখনো কোনো বোর্ড কমিটি রেকর্ড হয়নি।" : "No board committees recorded yet."}
            />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "বোর্ড রেজোলিউশন" : "Board Resolutions"} ({resolutions.length})
            </h3>
            <DataTable
              headers={["Ref", "Title", "Status", "Proposed By"]}
              rows={resolutions.map((r) => [
                <span key="r" className="font-mono tabular-nums">{asText(r.resolution_ref)}</span>,
                asText(r.title),
                asText(r.status),
                <span key="p" className="font-mono">{asText(r.proposed_by_sub)}</span>,
              ])}
              emptyText={bn ? "এখনো কোনো রেজোলিউশন প্রস্তাব হয়নি।" : "No board resolutions proposed yet."}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "DoA সীমা" : "DoA Thresholds"} ({doa.length})
              </h3>
              <DataTable
                headers={["Domain", "Action", "Authority", "Status"]}
                rows={doa.map((d) => [
                  asText(d.domain_key),
                  asText(d.action_label),
                  asText(d.approving_authority_ref),
                  asText(d.evidence_status, "TBC"),
                ])}
                emptyText={bn ? "কোনো DoA সীমা কনফিগার হয়নি।" : "No DoA thresholds recorded yet."}
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "নির্বাহী সিদ্ধান্ত লগ" : "Executive Decisions"} ({decisions.length})
              </h3>
              <DataTable
                headers={["Ref", "DOC", "Title", "Status"]}
                rows={decisions.map((d) => [
                  <span key="r" className="font-mono tabular-nums">{asText(d.decision_ref)}</span>,
                  <span key="doc" className="font-mono">{asText(d.doc_reference)}</span>,
                  asText(d.title),
                  asText(d.status),
                ])}
                emptyText={bn ? "কোনো নির্বাহী সিদ্ধান্ত লগ নেই।" : "No executive decisions logged yet."}
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === "m2") {
      const obligations = data.obligations?.obligations ?? [];
      const regChanges = data.regulatory_changes?.regulatory_changes ?? [];
      const claims = data.public_claims?.claims ?? [];
      return (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "পাবলিক দাবি (প্রমাণ ছাড়া VERIFIED নিষিদ্ধ)" : "Public Claims Register"} ({claims.length})
            </h3>
            <DataTable
              headers={["Ref", "Channel", "Statement", "Status", "Evidence Ref"]}
              rows={claims.map((c) => [
                <span key="r" className="font-mono tabular-nums">{asText(c.claim_ref)}</span>,
                asText(c.channel),
                asText(c.claim_statement),
                asText(c.verification_status),
                <span key="e" className="font-mono">{asText(c.evidence_artifact_ref)}</span>,
              ])}
              emptyText={bn ? "কোনো পাবলিক দাবি জমা হয়নি।" : "No public claims submitted yet."}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "আইনি বাধ্যবাধকতা" : "Legal Obligations"} ({obligations.length})
              </h3>
              <DataTable
                headers={["Code", "Jurisdiction", "Title", "Status"]}
                rows={obligations.map((o) => [
                  <span key="c" className="font-mono">{asText(o.obligation_code)}</span>,
                  asText(o.jurisdiction),
                  asText(o.title),
                  asText(o.evidence_status, "TBC"),
                ])}
                emptyText={bn ? "কোনো আইনি বাধ্যবাধকতা যুক্ত হয়নি।" : "No legal obligations recorded yet."}
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "রেগুলেটরি পরিবর্তন" : "Regulatory Changes"} ({regChanges.length})
              </h3>
              <DataTable
                headers={["Ref", "Impact", "Summary", "Status"]}
                rows={regChanges.map((r) => [
                  <span key="r" className="font-mono">{asText(r.change_ref)}</span>,
                  asText(r.impact_level),
                  asText(r.summary),
                  asText(r.status),
                ])}
                emptyText={bn ? "কোনো রেগুলেটরি পরিবর্তন লগ হয়নি।" : "No regulatory changes logged yet."}
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === "m3") {
      const dsars = data.dsars?.dsars ?? [];
      const tias = data.tias?.tias ?? [];
      const clocks = data.breach_clocks?.breach_notifications ?? [];
      return (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "DSAR অনুরোধ" : "DSAR Requests"} ({dsars.length})
            </h3>
            <DataTable
              headers={["Ref", "Requester Ref", "Type", "Status"]}
              rows={dsars.map((d) => [
                <span key="r" className="font-mono tabular-nums">{asText(d.dsar_ref)}</span>,
                <span key="q" className="font-mono">{asText(d.requester_ref)}</span>,
                asText(d.request_type),
                asText(d.status),
              ])}
              emptyText={bn ? "কোনো DSAR অনুরোধ রেকর্ড নেই।" : "No DSAR requests recorded yet."}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "ক্রস-বর্ডার TIA" : "Cross-Border TIAs"} ({tias.length})
              </h3>
              <DataTable
                headers={["Ref", "Destination", "Class", "Decision"]}
                rows={tias.map((t) => [
                  <span key="r" className="font-mono">{asText(t.tia_ref)}</span>,
                  asText(t.destination_jurisdiction),
                  asText(t.data_classification),
                  asText(t.decision),
                ])}
                emptyText={bn ? "কোনো TIA রেকর্ড নেই।" : "No TIAs recorded yet."}
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "ব্রিচ নোটিফিকেশন ক্লক" : "Breach Notification Clocks"} ({clocks.length})
              </h3>
              <DataTable
                headers={["Ref", "Authority", "Window (h)", "Status"]}
                rows={clocks.map((b) => [
                  <span key="r" className="font-mono">{asText(b.notice_ref)}</span>,
                  asText(b.authority_target),
                  <span key="h" className="font-mono tabular-nums">{asText(b.deadline_hours)}</span>,
                  asText(b.status),
                ])}
                emptyText={bn ? "কোনো ব্রিচ ক্লক চালু নেই।" : "No breach notification clocks active."}
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === "m4") {
      const assets = data.inventory?.assets ?? [];
      const alerts = data.inventory?.expiry_alerts ?? [];
      const waves = data.inventory?.pqc_waves ?? [];
      return (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "ক্রিপ্টো অ্যাসেট মেটাডেটা" : "Crypto Asset Metadata"} ({assets.length})
            </h3>
            <DataTable
              headers={["Ref", "Service", "Algorithm", "Risk", "Readiness"]}
              rows={assets.map((a) => [
                <span key="r" className="font-mono">{asText(a.asset_ref)}</span>,
                asText(a.service_name),
                <span key="al" className="font-mono">{asText(a.algorithm)}</span>,
                asText(a.quantum_risk_class),
                asText(a.pqc_readiness),
              ])}
              emptyText={bn ? "কোনো ক্রিপ্টো অ্যাসেট তালিকাভুক্ত নয়।" : "No cryptographic metadata assets recorded yet."}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "সার্টিফিকেট মেয়াদ সতর্কতা" : "Expiry Alerts"} ({alerts.length})
              </h3>
              <DataTable
                headers={["Asset", "Severity", "Days Left", "Status"]}
                rows={alerts.map((al) => [
                  <span key="a" className="font-mono">{asText(al.asset_id)}</span>,
                  asText(al.alert_severity),
                  <span key="d" className="font-mono tabular-nums">{asText(al.days_remaining)}</span>,
                  asText(al.status),
                ])}
                emptyText={bn ? "কোনো মেয়াদ সতর্কতা নেই।" : "No expiry alerts raised."}
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "PQC ট্রানজিশন ওয়েভ" : "PQC Migration Waves"} ({waves.length})
              </h3>
              <DataTable
                headers={["Wave", "Target Algo", "Quarter", "Status"]}
                rows={waves.map((w) => [
                  <span key="w" className="font-mono">{asText(w.wave_code)}</span>,
                  <span key="t" className="font-mono">{asText(w.target_algorithm)}</span>,
                  asText(w.target_quarter),
                  asText(w.status),
                ])}
                emptyText={bn ? "কোনো PQC ওয়েভ পরিকল্পনা নেই।" : "No PQC migration waves recorded yet."}
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === "m5") {
      const deposits = data.escrow?.escrow_deposits ?? [];
      const drills = data.escrow?.restore_drills ?? [];
      return (
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "এসক্রো ডিপোজিট" : "Escrow Deposits"} ({deposits.length})
            </h3>
            <DataTable
              headers={["Ref", "Custodian", "Receipt", "Status"]}
              rows={deposits.map((d) => [
                <span key="r" className="font-mono">{asText(d.deposit_ref)}</span>,
                asText(d.custodian_org),
                <span key="rc" className="font-mono">{asText(d.receipt_ref)}</span>,
                asText(d.status),
              ])}
              emptyText={bn ? "কোনো এসক্রো ডিপোজিট রেকর্ড হয়নি।" : "No escrow deposits recorded yet."}
            />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "রিস্টোর ড্রিল" : "Restore Drills"} ({drills.length})
            </h3>
            <DataTable
              headers={["Ref", "Scope", "Outcome", "RTO (m)"]}
              rows={drills.map((dr) => [
                <span key="r" className="font-mono">{asText(dr.drill_ref)}</span>,
                asText(dr.drill_scope),
                asText(dr.outcome),
                <span key="rto" className="font-mono tabular-nums">{asText(dr.observed_rto_minutes)}</span>,
              ])}
              emptyText={bn ? "কোনো রিস্টোর ড্রিল রেকর্ড নেই।" : "No restore drills recorded yet."}
            />
          </div>
        </div>
      );
    }

    if (activeModule === "m6") {
      const cov = data.coverage;
      const mappings = cov?.mappings ?? [];
      const capas = cov?.open_capas ?? [];
      return (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">{framework}</span>
              <span aria-hidden="true">·</span>
              <span>{cov?.is_certified ? "Certified (External Verified)" : "Not Certified"}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {cov?.verified_mappings ?? 0}/{cov?.total_mappings ?? 0} verified
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {FRAMEWORK_OPTIONS.map((fw) => (
                <button
                  key={fw}
                  type="button"
                  onClick={() => setFramework(fw)}
                  className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    framework === fw
                      ? "bg-[var(--surface)] text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {fw.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {cov?.certification_note ??
              "Internal readiness evidence only; requires an accredited third-party certification body audit."}
          </p>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "কন্ট্রোল ম্যাপিং" : "Standard Mappings"} ({mappings.length})
              </h3>
              <DataTable
                headers={["Clause", "DOC", "Readiness"]}
                rows={mappings.map((m) => [
                  <span key="c" className="font-mono">{asText(m.clause_ref)}</span>,
                  <span key="d" className="font-mono">{asText(m.doc_reference)}</span>,
                  asText(m.readiness_status),
                ])}
                emptyText={bn ? "এই ফ্রেমওয়ার্কে কোনো ম্যাপিং নেই।" : "No control mappings recorded for this framework yet."}
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
                {bn ? "খোলা CAPA" : "Open CAPAs"} ({capas.length})
              </h3>
              <DataTable
                headers={["Ref", "Title", "Owner", "Status"]}
                rows={capas.map((c) => [
                  <span key="r" className="font-mono">{asText(c.capa_ref)}</span>,
                  asText(c.title),
                  asText(c.owner_role_ref),
                  asText(c.status),
                ])}
                emptyText={bn ? "কোনো খোলা CAPA নেই।" : "No open CAPA items."}
              />
            </div>
          </div>
        </div>
      );
    }

    const budgets = data.summary?.budget_snapshots ?? [];
    const policies = data.summary?.insurance_policies ?? [];
    const clearances = data.summary?.clearance_records ?? [];
    return (
      <div className="space-y-5">
        <p className="text-xs text-[var(--text-secondary)]">
          {data.summary?.integration_note ??
            "Read-only integration ledger stubs; connect approved sovereign ERP/HRIS via OIDC + signed webhooks."}
        </p>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
            {bn ? "কর্মী ক্লিয়ারেন্স (শুধু মিনিমাল মেটাডেটা)" : "Workforce Clearance Status (Minimal Metadata)"} ({clearances.length})
          </h3>
          <DataTable
            headers={["Person Ref", "Active", "Tier", "Source HRIS"]}
            rows={clearances.map((c) => [
              <span key="p" className="font-mono">{asText(c.person_ref)}</span>,
              asText(c.clearance_active),
              asText(c.clearance_tier),
              asText(c.source_hris_ref),
            ])}
            emptyText={bn ? "কোনো ক্লিয়ারেন্স রেকর্ড সিঙ্ক হয়নি।" : "No clearance records synced yet."}
          />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "বাজেট ভ্যারিয়েন্স" : "Budget Variance Snapshots"} ({budgets.length})
            </h3>
            <DataTable
              headers={["Ref", "Period", "Actual", "Status"]}
              rows={budgets.map((b) => [
                <span key="r" className="font-mono">{asText(b.snapshot_ref)}</span>,
                asText(b.fiscal_period),
                <span key="a" className="font-mono tabular-nums">{asText(b.actual_amount)}</span>,
                asText(b.evidence_status),
              ])}
              emptyText={bn ? "কোনো বাজেট স্ন্যাপশট নেই।" : "No budget snapshots synced yet."}
            />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">
              {bn ? "ইনস্যুরেন্স পলিসি মেটাডেটা" : "Insurance Policies"} ({policies.length})
            </h3>
            <DataTable
              headers={["Ref", "Type", "Insurer", "Status"]}
              rows={policies.map((p) => [
                <span key="r" className="font-mono">{asText(p.policy_ref)}</span>,
                asText(p.policy_type),
                asText(p.insurer_name),
                asText(p.evidence_status),
              ])}
              emptyText={bn ? "কোনো পলিসি মেটাডেটা নেই।" : "No insurance policy records yet."}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {bn ? "এন্টারপ্রাইজ গভর্নেন্স সুইট (M1–M7)" : "Enterprise Governance Suite (M1–M7)"}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {activeMeta.docRange} ·{" "}
            {bn
              ? "সকল রেকর্ড সার্ভার-সাইড RBAC, MFA ও অডিট চেইনে সুরক্ষিত"
              : "Backed by Track A PostgreSQL migrations 025–031 · server-side RBAC, MFA & WORM audit"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadModule()}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>{bn ? "রিফ্রেশ" : "Refresh"}</span>
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Enterprise governance modules"
        className="flex flex-nowrap gap-1 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-1"
      >
        {MODULE_TABS.map((tab) => {
          const active = activeModule === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveModule(tab.key)}
              className={`min-h-[36px] whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {bn ? tab.labelBn : tab.labelEn}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role={feedback.ok ? "status" : "alert"}
          className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
            feedback.ok
              ? "border-emerald-500/35 bg-emerald-500/10 text-[var(--text-primary)]"
              : "border-rose-500/35 bg-rose-500/10 text-[var(--text-primary)]"
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
          ) : (
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {forbidden && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-[var(--text-primary)]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <span>{forbidden}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-[var(--text-primary)]"
        >
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
          <div className="h-4 w-1/3 rounded bg-[var(--surface-secondary)]" />
          <div className="h-8 w-full rounded bg-[var(--surface-secondary)]" />
          <div className="h-8 w-full rounded bg-[var(--surface-secondary)]" />
        </div>
      ) : (
        !forbidden && !error && renderModuleTables()
      )}

      {!isReadOnly && !forbidden && (
        <form
          onSubmit={handleQuickSubmit}
          className="grid gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 md:grid-cols-4 md:items-end"
        >
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {formLabels[activeModule].refLabel}
            </span>
            <input
              type="text"
              value={refCode}
              onChange={(e) => setRefCode(e.target.value)}
              required
              minLength={2}
              maxLength={80}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {formLabels[activeModule].titleLabel}
            </span>
            <input
              type="text"
              value={titleText}
              onChange={(e) => setTitleText(e.target.value)}
              required
              minLength={4}
              maxLength={220}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {formLabels[activeModule].detailLabel}
            </span>
            <input
              type="text"
              value={detailText}
              onChange={(e) => setDetailText(e.target.value)}
              maxLength={400}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[38px] whitespace-nowrap rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? bn
                ? "সংরক্ষণ হচ্ছে..."
                : "Saving..."
              : formLabels[activeModule].cta}
          </button>
        </form>
      )}

      {activeModule === "m4" && !isReadOnly && !forbidden && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              void runQuickAction(
                "m4.scan_crypto",
                {
                  scope_label: "console-on-demand-metadata-scan",
                  expiry_threshold_days: 60,
                  owner_role_ref: "PKI-OPS",
                },
                bn
                  ? "মেটাডেটা-ভিত্তিক মেয়াদ স্ক্যান সম্পন্ন হয়েছে।"
                  : "Metadata-only expiry scan completed."
              )
            }
            className="min-h-[36px] whitespace-nowrap rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
          >
            {bn ? "মেটাডেটা মেয়াদ স্ক্যান চালান" : "Run metadata expiry scan"}
          </button>
        </div>
      )}
    </section>
  );
}
