import React, { useState } from 'react';
import {
  Banknote,
  TrendingUp,
  Cpu,
  ShieldCheck,
  DollarSign,
  CheckCircle2,
} from 'lucide-react';
import { DEMO_FINOPS, FinOpsState } from '../../lib/operationsStore';

interface FinOpsCostPanelProps {
  locale?: 'bn' | 'en';
}

export const FinOpsCostPanel: React.FC<FinOpsCostPanelProps> = ({ locale = 'bn' }) => {
  const bn = locale === 'bn';

  const [finops, setFinops] = useState<FinOpsState | null>(DEMO_FINOPS);
  const [draftAllocations, setDraftAllocations] = useState<Record<string, number>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  if (!finops) {
    return (
      <div className="p-6 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] space-y-2">
        <div className="text-xs font-mono text-[var(--status-warning)]">FINOPS · PROVENANCE: UNCONNECTED</div>
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          {bn ? 'লাইভ ফিনঅপ্স বিলিং ফিড সংযুক্ত নয়' : 'Live FinOps Metering Feed Not Connected'}
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          {bn
            ? 'কমান্ড পোর্টালে কোনো ডেমো খরচ দেখানো হয় না। লাইভ ব্যয় ও GPU ব্যবহার দেখতে সার্বভৌম বিলিং ও GPU এক্সপোর্টার টেলিমেট্রি সংযুক্ত করুন।'
            : 'Demo cost baselines are disabled across all environments. Connect sovereign billing and GPU exporter telemetry to view live spend.'}
        </p>
      </div>
    );
  }

  const totalAllocated = finops.categories.reduce((sum, c) => sum + (draftAllocations[c.id] ?? c.allocatedLakh), 0);
  const totalConsumed = finops.categories.reduce((sum, c) => sum + c.consumedLakh, 0);
  const burnRatePercent = Math.round((totalConsumed / totalAllocated) * 100);

  const handleCommitAllocation = (catId: string, newAlloc: number) => {
    setDraftAllocations((prev) => ({ ...prev, [catId]: newAlloc }));
    const updated = finops.categories.map((c) =>
      c.id === catId ? { ...c, allocatedLakh: newAlloc } : c,
    );
    setFinops((prev) => (prev ? { ...prev, categories: updated } : prev));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-primary)] mb-1">
            <Banknote className="w-4 h-4" />
            <span>Z4-FINOPS · SOVEREIGN INFRASTRUCTURE BUDGET</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {bn ? 'সার্বভৌম ইনফ্রাস্ট্রাকচার ও ক্লাউড ফিনঅপ্স' : 'Sovereign Infrastructure & Cloud FinOps'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'টিয়ার-৪ ডেটা সেন্টার, স্থানীয় GPU ক্লাস্টার, WORM স্টোরেজ এবং এআই ইনফারেন্স খরচ পর্যবেক্ষণ ও অপ্টিমাইজ করুন।'
              : 'Monitor on-prem Tier-4 DC rack/power, sovereign GPU cluster compute, WORM cold storage, and unit economics.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--text-secondary)] bg-[var(--surface)] px-3 py-2 rounded-md border border-[var(--border-subtle)]">
          <span className="px-2 py-0.5 rounded bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning)] text-[10px]">
            PROVENANCE: {finops.provenance} · {finops.source}
          </span>
          <span className="text-[var(--accent-primary)] font-semibold">{finops.monthName}</span>
        </div>
      </div>

      {savedNotice && (
        <div className="p-3.5 rounded-lg bg-[var(--status-success-bg)] border border-[var(--status-success-border)] flex items-center gap-2 text-xs text-[var(--status-success)]">
          <CheckCircle2 className="w-4 h-4" />
          <span>{bn ? 'বাজেট বরাদ্দ সফলভাবে আপডেট হয়েছে' : 'FinOps budget allocation saved successfully.'}</span>
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'মাসিক অনুমোদিত বাজেট' : 'Monthly Budget Cap'}</span>
            <Banknote className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
            {totalAllocated.toFixed(1)} {bn ? 'লাখ ৳' : 'Lakh BDT'}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono">
            {bn ? 'বাৎসরিক বাজেট সীমা: ৩.০ কোটি ৳' : 'Annual Runway: 300 Lakh BDT'}
          </p>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'প্রকৃত খরচ (Burn Rate)' : 'Actual Consumed (MTD)'}</span>
            <TrendingUp className="w-4 h-4 text-[var(--status-success)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--status-success)] tabular-nums">
            {totalConsumed.toFixed(1)} {bn ? 'লাখ ৳' : 'Lakh BDT'}
          </div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 bg-[var(--surface-secondary)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--status-success)]"
                style={{ width: `${Math.min(burnRatePercent, 100)}%` }}
              />
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">{burnRatePercent}%</span>
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'জিপিইউ ক্লাস্টার ইনফারেন্স' : 'Sovereign GPU Compute'}</span>
            <Cpu className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
            {finops.gpuComputeHours} {bn ? 'ঘণ্টা' : 'Hrs'}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono">
            {(finops.aiInferenceTokensTotal / 1000000).toFixed(2)}M {bn ? 'টোকেন অন-প্রেম প্রসেসড' : 'tokens processed'}
          </p>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'প্রতি অ্যালার্ট বিশ্লেষণ খরচ' : 'Unit Cost per Alert'}</span>
            <DollarSign className="w-4 h-4 text-[var(--status-success)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--status-success)] tabular-nums">
            ৳ {finops.avgCostPerAlertBdt.toFixed(2)}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono">
            {bn ? 'ক্লাউড ভেন্ডর সাশ্রয়: ৭২%' : 'Cloud SaaS Savings: 72%'}
          </p>
        </div>
      </div>

      {/* FinOps Category Ledger Table */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'ইনফ্রাস্ট্রাকচার খাতভিত্তিক বাজেট ও ব্যয় বণ্টন' : 'Infrastructure Allocation & Spend Breakdown'}
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {bn ? 'মুদ্রা: BDT (লাখ টাকা)' : 'Currency: BDT (Lakh)'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] bg-[var(--surface-secondary)]">
                <th scope="col" className="py-3 px-6 font-semibold">{bn ? 'ইনফ্রা খাত ও বর্ণনা' : 'Infrastructure Domain'}</th>
                <th scope="col" className="py-3 px-4 font-semibold text-right">{bn ? 'বরাদ্দ (লাখ ৳)' : 'Budget (Lakh)'}</th>
                <th scope="col" className="py-3 px-4 font-semibold text-right">{bn ? 'ব্যয়িত (লাখ ৳)' : 'Actual (Lakh)'}</th>
                <th scope="col" className="py-3 px-4 font-semibold text-right">{bn ? 'প্রজেক্টেড' : 'Projected'}</th>
                <th scope="col" className="py-3 px-6 font-semibold text-right">{bn ? 'ইউটিলাইজেশন' : 'Utilization'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
              {finops.categories.map((cat) => {
                const currentAlloc = draftAllocations[cat.id] ?? cat.allocatedLakh;
                const utilPct = Math.round((cat.consumedLakh / currentAlloc) * 100);
                const isOver = utilPct > 90;

                return (
                  <tr key={cat.id} className="hover:bg-[var(--surface-secondary)]/60 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-medium text-[var(--text-primary)]">
                        {bn ? cat.nameBn : cat.nameEn}
                      </div>
                      <div className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                        ID: {cat.id}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <input
                          type="number"
                          step="0.1"
                          min="0.5"
                          max="50"
                          value={currentAlloc}
                          onChange={(e) =>
                            handleCommitAllocation(cat.id, parseFloat(e.target.value) || 0)
                          }
                          aria-label={`${cat.nameEn} allocation`}
                          className="w-20 min-h-[34px] px-2 py-1 text-right text-xs bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                        />
                      </div>
                    </td>

                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[var(--status-success)] whitespace-nowrap">
                      {cat.consumedLakh.toFixed(1)}
                    </td>

                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {cat.projectedLakh.toFixed(1)}
                    </td>

                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 text-xs font-mono font-semibold rounded border ${
                          isOver
                            ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]'
                            : 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                        }`}
                      >
                        {utilPct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sovereign FinOps Policy Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>{bn ? 'বাজেট অ্যালার্ম ও কোটা সিলিং নীতি' : 'Budget Quota & Auto-Alarm Policy'}</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {bn
              ? 'মাসিক খরচের ৮৫% অতিক্রম করলে স্বয়ংক্রিয়ভাবে প্লাটফর্ম অ্যাডমিনের কাছে এনক্রিপ্টেড অ্যালার্ট প্রেরিত হয়। কোনো অবস্থাতেই অনুমতিবিহীন ক্লাউড এগ্রেস ব্যান্ডউইথ বাড়ানো হবে না।'
              : 'Automated encrypted alerts are dispatched when monthly burn exceeds 85%. Egress throttles prevent unexpected cloud overage bills.'}
          </p>
        </div>

        <div className="p-5 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Cpu className="w-4 h-4 text-[var(--status-success)]" />
            <span>{bn ? 'অন-প্রেম বনাম ক্লাউড সাশ্রয় অনুপাত' : 'On-Prem vs. Commercial SaaS Ratio'}</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {bn
              ? 'কালিয়াকৈর ডেটা সেন্টারে অন-প্রেম হোস্ট করার মাধ্যমে বিদেশি বাণিজ্যিক ক্লাউড এসআইইএম লাইসেন্সিংয়ের তুলনায় বার্ষিক প্রায় ১.৮ কোটি টাকা বৈদেশিক মুদ্রা সাশ্রয় হচ্ছে।'
              : 'Hosting sovereignly in Kaliakoir Tier-4 DC saves approximately 1.8 Crore BDT annually in foreign currency compared to commercial SaaS SIEM licenses.'}
          </p>
        </div>
      </div>
    </div>
  );
};

