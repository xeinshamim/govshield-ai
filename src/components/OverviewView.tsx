import React from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, ShieldCheck, CalendarClock } from 'lucide-react';
import {
  BASELINE_RISKS,
  BUDGET_LINES,
  DAY30_CHECKLIST,
  KPI_GATES,
  PHASES,
  PLAN_META,
  SNAPSHOT_ROWS,
} from '../data/masterPlanData';
import { useWorkspace } from '../context/WorkspaceContext';

interface OverviewViewProps {
  onSelectPhase: (phaseId: string) => void;
  onNavigate: (tab: 'overview' | 'phases' | 'gates' | 'finance' | 'risks' | 'forensics') => void;
}

const TIMELINE_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

export const OverviewView: React.FC<OverviewViewProps> = ({ onSelectPhase, onNavigate }) => {
  const {
    language,
    taskStatuses,
    checklistDone,
    gateStatuses,
    budgetActuals,
    riskStatuses,
    customRisks,
    forensicReports,
  } = useWorkspace();

  const bn = language === 'bn';

  const allTasks = PHASES.flatMap((p) => p.tasks);
  const completedTasks = allTasks.filter((t) => taskStatuses[t.id] === 'done').length;
  const inProgressTasks = allTasks.filter((t) => taskStatuses[t.id] === 'in_progress').length;
  const overallPercent = Math.round((completedTasks / allTasks.length) * 100);

  const day30Completed = DAY30_CHECKLIST.filter((i) => checklistDone[i.id]).length;
  const gatesCleared = KPI_GATES.filter((g) => gateStatuses[g.id] === 'cleared').length;

  const totalActualLakh = BUDGET_LINES.reduce((acc, l) => acc + (budgetActuals[l.id] ?? 0), 0);

  const openHighRisks =
    BASELINE_RISKS.filter(
      (r) =>
        (r.impact === 'very_high' || r.impact === 'high') &&
        (riskStatuses[r.id] ?? 'open') !== 'controlled',
    ).length +
    customRisks.filter(
      (r) => (r.impact === 'very_high' || r.impact === 'high') && r.status !== 'controlled',
    ).length;

  return (
    <div className="space-y-8">
      {/* Executive Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-800">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
            <span>{PLAN_META.version[language]}</span>
            <span aria-hidden="true">·</span>
            <span>{PLAN_META.scope[language]}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-tight">
            {bn ? 'GovShield AI — মাস্টার এক্সিকিউশন ওভারভিউ' : 'GovShield AI — Master Execution Overview'}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {PLAN_META.tagline[language]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('gates')}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500/60 hover:text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            {bn ? '৩০ দিনের চেকলিস্ট' : '30-Day Checklist'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('forensics')}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            {bn ? 'AI ফরেনসিক স্টুডিও' : 'AI Forensic Studio'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'সামগ্রিক রোডম্যাপ অগ্রগতি' : 'Overall Roadmap Progress'}</span>
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-100">
              {overallPercent}%
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {completedTasks}/{allTasks.length} {bn ? 'সম্পন্ন' : 'done'}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-cyan-500 transition-all duration-200"
              style={{ width: `${overallPercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 tabular-nums">
            {bn ? `${inProgressTasks}টি কাজ চলমান` : `${inProgressTasks} tasks currently in progress`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('gates')}
          className="text-left bg-[#111827] border border-slate-800 hover:border-cyan-500/50 rounded-lg p-5 space-y-2.5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none group"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium group-hover:text-slate-200">{bn ? 'KPI গেটস ও প্রথম ৩০ দিন' : 'KPI Gates & First 30 Days'}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold font-mono tabular-nums text-emerald-400">
              {gatesCleared}/{KPI_GATES.length}
            </span>
            <span className="text-xs text-slate-400">{bn ? 'গেট ক্লিয়ার্ড' : 'gates cleared'}</span>
          </div>
          <p className="text-xs text-slate-300 font-mono tabular-nums">
            {bn
              ? `৩০ দিনের চেকলিস্ট: ${day30Completed}/${DAY30_CHECKLIST.length}`
              : `Day-30 checklist: ${day30Completed}/${DAY30_CHECKLIST.length}`}
          </p>
          <p className="text-xs text-cyan-400 group-hover:text-cyan-300">
            {bn ? 'G1–G7 যাচাই ও সাইন-অফ দেখুন →' : 'Inspect G1–G7 sign-off criteria →'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left bg-[#111827] border border-slate-800 hover:border-cyan-500/50 rounded-lg p-5 space-y-2.5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none group"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium group-hover:text-slate-200">{bn ? 'বছর ১ বাজেট ও প্রকৃত ব্যয়' : 'Year 1 Budget & Actual Spend'}</span>
            <CalendarClock className="w-4 h-4 text-cyan-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-100">
              {totalActualLakh.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">{bn ? 'লাখ ৳ ব্যয়িত' : 'Lakh BDT spent'}</span>
          </div>
          <p className="text-xs text-slate-300 font-mono tabular-nums">
            {bn ? 'বছর ১ লক্ষ্য: ১.২–১.৬ কোটি ৳' : 'Year 1 Plan: 120–160 Lakh BDT'}
          </p>
          <p className="text-xs text-slate-400">
            {bn ? 'বছর ২: ২–৩ কোটি ৳ · টিম ৫→৮' : 'Year 2: 200–300 Lakh · Team 5→8'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('risks')}
          className="text-left bg-[#111827] border border-slate-800 hover:border-cyan-500/50 rounded-lg p-5 space-y-2.5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none group"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium group-hover:text-slate-200">{bn ? 'উচ্চ ঝুঁকি ও ফরেনসিক আর্কাইভ' : 'High Risks & Forensic Archive'}</span>
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-amber-400">
              {openHighRisks}
            </span>
            <span className="text-xs text-slate-400">
              {bn ? 'সক্রিয় উচ্চ/খুব উচ্চ ঝুঁকি' : 'active high/critical risks'}
            </span>
          </div>
          <p className="text-xs text-slate-300 font-mono tabular-nums">
            {bn
              ? `সংরক্ষিত AI রিপোর্ট: ${forensicReports.length}টি`
              : `Saved AI reports: ${forensicReports.length}`}
          </p>
          <p className="text-xs text-cyan-400 group-hover:text-cyan-300">
            {bn ? 'ঝুঁকি রেজিস্টার ও STRIDE দেখুন →' : 'Open risk register & STRIDE →'}
          </p>
        </button>
      </div>

      {/* Interactive 24-Month Master Timeline Gantt */}
      <section className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? 'মাস্টার টাইমলাইন (মাস ০ → ২৪)' : 'Master Execution Timeline (Months 0 → 24)'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {bn
                ? 'যেকোনো ধাপে ক্লিক করলে সরাসরি সেই ধাপের ডেলিভারেবল ও গেট ওপেন হবে।'
                : 'Click any phase bar to inspect deliverables, sub-modules, and exit gates.'}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>{bn ? 'সম্পন্ন: এমারেল্ড' : 'Completed: Emerald'}</span>
            <span aria-hidden="true">·</span>
            <span>{bn ? 'সক্রিয়/পরিকল্পিত: সায়ান' : 'Active/Planned: Cyan'}</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[760px] space-y-2.5">
            {/* Month Axis */}
            <div className="grid grid-cols-[210px_1fr] gap-4 items-center text-[11px] font-mono text-slate-400 pb-2 border-b border-slate-800">
              <span>{bn ? 'ধাপ ও সময়কাল' : 'Phase & Window'}</span>
              <div className="relative h-4">
                {TIMELINE_TICKS.map((m) => (
                  <span
                    key={m}
                    className="absolute -translate-x-1/2 tabular-nums"
                    style={{ left: `${(m / 24) * 100}%` }}
                  >
                    {bn ? `ম${m}` : `M${m}`}
                  </span>
                ))}
              </div>
            </div>

            {/* Phase Bars */}
            {PHASES.map((phase) => {
              const pDone = phase.tasks.filter((t) => taskStatuses[t.id] === 'done').length;
              const pPct = Math.round((pDone / phase.tasks.length) * 100);
              const leftPct = (phase.startMonth / 24) * 100;
              const widthPct = Math.max(((phase.endMonth - phase.startMonth) / 24) * 100, 4.2);

              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => onSelectPhase(phase.id)}
                  aria-label={`${phase.code}: ${phase.title[language]}`}
                  className="w-full grid grid-cols-[210px_1fr] gap-4 items-center py-2 px-2 -mx-2 rounded-md hover:bg-[#162033] transition-colors text-left cursor-pointer group focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-cyan-400 shrink-0">
                        {phase.code}
                      </span>
                      <span className="text-sm font-medium text-slate-200 truncate group-hover:text-white">
                        {phase.title[language].replace(/^ধাপ [০-৮] — |^Phase [0-8] — /, '')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                      {phase.timeframe[language]} · {pDone}/{phase.tasks.length} ({pPct}%)
                    </div>
                  </div>

                  <div className="relative h-7 bg-[#0B1120] border border-slate-800/80 rounded overflow-hidden">
                    {/* Subtle vertical quarter guides */}
                    {[6, 12, 18].map((q) => (
                      <div
                        key={q}
                        className="absolute top-0 bottom-0 w-px bg-slate-800/70"
                        style={{ left: `${(q / 24) * 100}%` }}
                      />
                    ))}
                    {/* Phase Window Track */}
                    <div
                      className="absolute top-1 bottom-1 rounded bg-cyan-500/20 border border-cyan-500/50 overflow-hidden"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    >
                      <div
                        className="h-full bg-emerald-500/70 transition-all duration-200"
                        style={{ width: `${pPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 0: At a Glance (এক নজরে) */}
      <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? '০. এক নজরে — কৌশলগত ভিত্তি' : '0. At a Glance — Strategic Baseline'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {bn
                ? 'অন-প্রেম / এয়ার-গ্যাপড সার্বভৌম সাইবার ডিফেন্স মডেল ও টেকনিক্যাল স্ট্যাক'
                : 'On-prem / air-gapped sovereign cyber defense operating model & core stack'}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {bn ? '৮টি মূল সিদ্ধান্ত' : '8 Core Decisions'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                <th className="py-3 px-6 font-semibold w-52">{bn ? 'বিষয়' : 'Dimension'}</th>
                <th className="py-3 px-6 font-semibold">{bn ? 'সিদ্ধান্ত' : 'Decision'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {SNAPSHOT_ROWS.map((row) => (
                <tr key={row.id} className="hover:bg-[#162033]/50 transition-colors">
                  <td className="py-3 px-6 font-semibold text-slate-300 whitespace-nowrap">
                    {row.topic[language]}
                  </td>
                  <td className="py-3 px-6 text-slate-200">{row.decision[language]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
