import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Users, Banknote, Save } from 'lucide-react';
import { BUDGET_LINES, HIRING_STAGES, HiringStatus } from '../data/masterPlanData';
import { useWorkspace } from '../context/WorkspaceContext';
import { useChartTheme } from './ui/PlatformPrimitives';

const CHART_MARGIN = { top: 8, right: 12, left: 0, bottom: 0 };
const BAR_RADIUS: [number, number, number, number] = [3, 3, 0, 0];

export const FinanceHiringView: React.FC = () => {
  const {
    language,
    budgetActuals,
    setBudgetActual,
    hiringStatuses,
    setHiringStatus,
  } = useWorkspace();
  const bn = language === 'bn';
  const chartTheme = useChartTheme();
  const tooltipStyle = useMemo(
    () => ({
      backgroundColor: chartTheme.tooltipBg,
      borderColor: chartTheme.tooltipBorder,
      borderRadius: '6px',
      fontSize: '12px',
      color: chartTheme.tooltipText,
    }),
    [chartTheme],
  );

  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  const y1MinTotal = BUDGET_LINES.reduce((s, l) => s + l.year1MinLakh, 0);
  const y1MaxTotal = BUDGET_LINES.reduce((s, l) => s + l.year1MaxLakh, 0);
  const y2MinTotal = BUDGET_LINES.reduce((s, l) => s + l.year2MinLakh, 0);
  const y2MaxTotal = BUDGET_LINES.reduce((s, l) => s + l.year2MaxLakh, 0);
  const totalActualLakh = BUDGET_LINES.reduce((s, l) => s + (budgetActuals[l.id] ?? 0), 0);

  const hiredHeadcount = HIRING_STAGES.reduce(
    (sum, st) => sum + ((hiringStatuses[st.id] ?? 'planned') === 'hired' ? st.count : 0),
    0,
  );
  const totalPlannedHeadcount = HIRING_STAGES.reduce((sum, st) => sum + st.count, 0);

  const chartData = useMemo(
    () =>
      BUDGET_LINES.map((line) => ({
        name: bn
          ? line.category.bn.split(' ')[0]
          : line.category.en.split(' ')[0],
        fullName: line.category[language],
        year1Mid: Math.round((line.year1MinLakh + line.year1MaxLakh) / 2),
        year2Mid: Math.round((line.year2MinLakh + line.year2MaxLakh) / 2),
        actual: budgetActuals[line.id] ?? 0,
      })),
    [bn, language, budgetActuals],
  );

  const commitBudget = (lineId: string) => {
    const raw = draftInputs[lineId];
    if (raw === undefined) return;
    const parsed = parseFloat(raw);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      void setBudgetActual(lineId, parsed);
    }
  };

  const hiringLabel = (s: HiringStatus) => {
    if (s === 'hired') return bn ? 'নিয়োগ সম্পন্ন' : 'Hired';
    if (s === 'interviewing') return bn ? 'ইন্টারভিউ চলমান' : 'Interviewing';
    return bn ? 'পরিকল্পিত' : 'Planned';
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-800">
        <h1 className="text-2xl font-bold text-slate-100">
          {bn ? 'ইন্ডিকেটিভ বাজেট (BDT) ও টিম নিয়োগ পরিকল্পনা' : 'Indicative Budget (BDT) & Team Hiring Plan'}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          {bn
            ? 'বছর ১ (১.২–১.৬ কোটি ৳) ও বছর ২ (২–৩ কোটি ৳) বাজেট ট্র্যাক করুন এবং ৫→৮+১ জন টিম স্কেলিং পরিচালনা করুন।'
            : 'Track Year 1 (1.2–1.6 Crore BDT) & Year 2 (2–3 Crore BDT) allocations alongside the 5→8+1 hiring plan.'}
        </p>
      </div>

      {/* Budget Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{bn ? 'বছর ১ আনুমানিক বাজেট' : 'Year 1 Indicative Range'}</span>
            <Banknote className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-100">
            {bn ? '১.২–১.৬ কোটি ৳' : '120–160 Lakh BDT'}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-400">
            {bn ? `খাতভিত্তিক যোগফল: ${y1MinTotal}–${y1MaxTotal} লাখ ৳` : `Line sum: ${y1MinTotal}–${y1MaxTotal} Lakh BDT`}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{bn ? 'বছর ২ আনুমানিক বাজেট' : 'Year 2 Indicative Range'}</span>
            <Banknote className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-100">
            {bn ? '২.০–৩.০ কোটি ৳' : '200–300 Lakh BDT'}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-400">
            {bn ? `খাতভিত্তিক যোগফল: ${y2MinTotal}–${y2MaxTotal} লাখ ৳` : `Line sum: ${y2MinTotal}–${y2MaxTotal} Lakh BDT`}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{bn ? 'প্রকৃত / কমিটেড ব্যয় ও টিম' : 'Logged Actual Spend & Team'}</span>
            <Users className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-400">
            {totalActualLakh.toFixed(1)} {bn ? 'লাখ ৳' : 'Lakh BDT'}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-400">
            {bn
              ? `নিয়োগকৃত টিম: ${hiredHeadcount}/${totalPlannedHeadcount} জন`
              : `Hired headcount: ${hiredHeadcount}/${totalPlannedHeadcount}`}
          </div>
        </div>
      </div>

      {/* Budget Chart */}
      <section className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? 'খাতভিত্তিক বাজেট তুলনা (লাখ টাকায়)' : 'Category Allocation Comparison (Lakh BDT)'}
            </h2>
            <p className="text-xs text-slate-400">
              {bn
                ? 'সংখ্যাগুলো ইন্ডিকেটিভ; নিয়োগ ও ভেন্ডর কোটেশনের ভিত্তিতে রিভাইজ করতে হবে।'
                : 'Indicative midpoints in Lakh BDT; revise against actual hiring and vendor quotes.'}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="text-cyan-400">{bn ? 'বছর ১ মধ্যমান' : 'Year 1 Mid'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-300">{bn ? 'বছর ২ মধ্যমান' : 'Year 2 Mid'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400">{bn ? 'প্রকৃত ব্যয়' : 'Actual'}</span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={CHART_MARGIN}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
              <XAxis dataKey="name" stroke={chartTheme.axis} fontSize={12} tickLine={false} />
              <YAxis stroke={chartTheme.axis} fontSize={12} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="year1Mid" name={bn ? 'বছর ১ (লাখ ৳)' : 'Year 1 Mid (Lakh)'} fill={chartTheme.series.info} radius={BAR_RADIUS} />
              <Bar dataKey="year2Mid" name={bn ? 'বছর ২ (লাখ ৳)' : 'Year 2 Mid (Lakh)'} fill={chartTheme.axis} radius={BAR_RADIUS} />
              <Bar dataKey="actual" name={bn ? 'প্রকৃত (লাখ ৳)' : 'Actual (Lakh)'} fill={chartTheme.series.success} radius={BAR_RADIUS} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Budget Ledger Table */}
      <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h2 className="text-lg font-semibold text-slate-100">
            {bn ? 'ইন্ডিকেটিভ বাজেট লেজার ও প্রকৃত ব্যয় এন্ট্রি' : 'Indicative Budget Ledger & Actual Spend'}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                <th scope="col" className="py-3 px-6 font-semibold">{bn ? 'খাত' : 'Category'}</th>
                <th scope="col" className="py-3 px-4 font-semibold text-right">{bn ? 'বছর ১' : 'Year 1'}</th>
                <th scope="col" className="py-3 px-4 font-semibold text-right">{bn ? 'বছর ২' : 'Year 2'}</th>
                <th scope="col" className="py-3 px-6 font-semibold text-right">
                  {bn ? 'প্রকৃত ব্যয় (লাখ ৳)' : 'Actual (Lakh BDT)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {BUDGET_LINES.map((line) => {
                const stored = budgetActuals[line.id] ?? 0;
                const val = draftInputs[line.id] ?? String(stored);
                return (
                  <tr key={line.id} className="hover:bg-[#162033]/50">
                    <td className="py-3.5 px-6 font-medium text-slate-200">
                      {line.category[language]}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {line.year1Display[language]}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {line.year2Display[language]}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <input
                          type="number"
                          min={0}
                          max={5000}
                          step="0.5"
                          value={val}
                          onChange={(e) =>
                            setDraftInputs((prev) => ({ ...prev, [line.id]: e.target.value }))
                          }
                          onBlur={() => commitBudget(line.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitBudget(line.id);
                          }}
                          aria-label={`${line.category[language]} actual spend`}
                          className="w-24 min-h-[36px] px-2.5 py-1.5 text-right text-xs font-mono tabular-nums bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                        />
                        <button
                          type="button"
                          onClick={() => commitBudget(line.id)}
                          title={bn ? 'সেভ করুন' : 'Save'}
                          aria-label={bn ? 'বাজেট সেভ করুন' : 'Save budget actual'}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center p-2 rounded bg-[#162033] border border-slate-700 text-slate-300 hover:border-cyan-500 hover:text-cyan-300 cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                        >
                          <Save className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Team & Hiring Plan */}
      <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? 'টিম ও নিয়োগ রোডম্যাপ (মাস ০ → মাস ১২)' : 'Team & Hiring Roadmap (Month 0 → Month 12)'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {bn
                ? '৫ জন কোর টিম থেকে মাস ১২-এ ৮ জন + ১ জন পার্ট-টাইম কমপ্লায়েন্স অফিসার।'
                : 'Scaling from 2 founders → 5 core squad → 8 full-time + 1 part-time compliance officer.'}
            </p>
          </div>
          <span className="font-mono text-sm font-semibold tabular-nums text-emerald-400">
            {hiredHeadcount}/{totalPlannedHeadcount} {bn ? 'নিয়োগকৃত' : 'Hired'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                <th scope="col" className="py-3 px-6 font-semibold w-32">{bn ? 'সময়' : 'Window'}</th>
                <th scope="col" className="py-3 px-4 font-semibold">{bn ? 'ভূমিকা' : 'Role'}</th>
                <th scope="col" className="py-3 px-4 font-semibold text-right w-24">{bn ? 'সংখ্যা' : 'Count'}</th>
                <th scope="col" className="py-3 px-6 font-semibold text-right">{bn ? 'নিয়োগ স্ট্যাটাস' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {HIRING_STAGES.map((stage) => {
                const status: HiringStatus = hiringStatuses[stage.id] ?? 'planned';
                return (
                  <tr key={stage.id} className="hover:bg-[#162033]/50">
                    <td className="py-3.5 px-6 font-mono text-xs text-cyan-400 whitespace-nowrap">
                      {stage.timeframe[language]}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-100">{stage.role[language]}</div>
                      {stage.note && (
                        <div className="text-xs text-slate-400 mt-0.5">{stage.note[language]}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-200">
                      {stage.count}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <div className="inline-flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md">
                        {(['planned', 'interviewing', 'hired'] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => void setHiringStatus(stage.id, opt)}
                            className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                              status === opt
                                ? opt === 'hired'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : opt === 'interviewing'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                                : 'text-slate-400 hover:text-slate-200 border border-transparent'
                            }`}
                          >
                            {hiringLabel(opt)}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
