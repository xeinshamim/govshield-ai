import React, { useState } from 'react';
import { CheckCircle2, Circle, Clock, Search, Save, Shield } from 'lucide-react';
import {
  ADRS,
  HARDENING_ITEMS,
  PHASES,
  TaskStatus,
} from '../data/masterPlanData';
import { useWorkspace } from '../context/WorkspaceContext';

interface PhasesViewProps {
  activePhaseId: string;
  onSelectPhase: (phaseId: string) => void;
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: 'in_progress',
  in_progress: 'done',
  done: 'not_started',
};

export const PhasesView: React.FC<PhasesViewProps> = ({ activePhaseId, onSelectPhase }) => {
  const { language, taskStatuses, setTaskStatus, adrNotes, saveAdrNote } = useWorkspace();
  const bn = language === 'bn';

  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draftAdrNotes, setDraftAdrNotes] = useState<Record<string, string>>({});

  const activePhase = PHASES.find((p) => p.id === activePhaseId) ?? PHASES[0];

  const phaseDoneCount = activePhase.tasks.filter((t) => taskStatuses[t.id] === 'done').length;
  const phaseProgress = Math.round((phaseDoneCount / activePhase.tasks.length) * 100);

  const filteredTasks = activePhase.tasks.filter((task) => {
    const status = taskStatuses[task.id] ?? 'not_started';
    if (statusFilter !== 'all' && status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${task.title.bn} ${task.title.en} ${task.subModule?.bn ?? ''} ${task.subModule?.en ?? ''}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  const statusLabel = (s: TaskStatus) => {
    if (s === 'done') return bn ? 'সম্পন্ন' : 'Completed';
    if (s === 'in_progress') return bn ? 'চলমান' : 'In Progress';
    return bn ? 'অপেক্ষমাণ' : 'Not Started';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">
            {bn ? 'ধাপ ০ → ধাপ ৮ এক্সিকিউশন রোডম্যাপ' : 'Phase 0 → Phase 8 Execution Roadmap'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {bn
              ? 'প্রতিটি ধাপের ডেলিভারেবল, সাব-মডিউল, ADR ও গেট শর্তাবলি সরাসরি আপডেট করুন।'
              : 'Track deliverables, sub-modules, ADRs, and exit gates across all 24 months.'}
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bn ? 'ডেলিভারেবল খুঁজুন...' : 'Search deliverables...'}
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#111827] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Phase Selector Strip (Interactive Filter Tabs) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
        {PHASES.map((phase) => {
          const done = phase.tasks.filter((t) => taskStatuses[t.id] === 'done').length;
          const isActive = phase.id === activePhase.id;
          return (
            <button
              key={phase.id}
              type="button"
              onClick={() => onSelectPhase(phase.id)}
              aria-label={`${phase.code}: ${phase.title[language]}`}
              className={`min-h-[44px] px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                isActive
                  ? 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <span className="font-mono">{phase.code}</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span className="font-mono tabular-nums">
                {done}/{phase.tasks.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Phase Detail Panel */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-800">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
              <span>{activePhase.code}</span>
              <span aria-hidden="true">·</span>
              <span>{activePhase.timeframe[language]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-slate-400">
                {phaseDoneCount}/{activePhase.tasks.length} ({phaseProgress}%)
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-100">{activePhase.title[language]}</h2>
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">{activePhase.summary[language]}</p>
          </div>

          {/* Status Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md self-start shrink-0">
            {(['all', 'not_started', 'in_progress', 'done'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                  statusFilter === st
                    ? 'bg-[#162033] text-slate-100 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {st === 'all' ? (bn ? 'সব' : 'All') : statusLabel(st)}
              </button>
            ))}
          </div>
        </div>

        {/* Exit Gate Banner */}
        <div className="flex items-start gap-3 p-4 rounded-md bg-[#0B1120] border border-emerald-500/30">
          <Shield className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-sm text-slate-200 leading-relaxed">{activePhase.gate[language]}</div>
        </div>

        {/* Deliverables Table */}
        {filteredTasks.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-md">
            {bn ? 'এই ফিল্টারে কোনো ডেলিভারেবল পাওয়া যায়নি।' : 'No deliverables match the active filter.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-md overflow-hidden">
            {filteredTasks.map((task) => {
              const status = taskStatuses[task.id] ?? 'not_started';
              return (
                <div
                  key={task.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#111827] hover:bg-[#162033]/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => void setTaskStatus(task.id, NEXT_STATUS[status])}
                    className="flex items-start gap-3 text-left flex-1 cursor-pointer group focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none rounded p-1"
                  >
                    {status === 'done' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : status === 'in_progress' ? (
                      <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-500 group-hover:text-cyan-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      {task.subModule && (
                        <div className="text-xs font-mono text-cyan-400">
                          {task.subModule[language]}
                        </div>
                      )}
                      <div
                        className={`text-sm leading-relaxed ${
                          status === 'done' ? 'text-slate-400 line-through' : 'text-slate-100'
                        }`}
                      >
                        {task.title[language]}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md self-end sm:self-center shrink-0">
                    {(['not_started', 'in_progress', 'done'] as const).map((option) => {
                      const active = status === option;
                      const activeClasses =
                        option === 'done'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : option === 'in_progress'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'bg-slate-800 text-slate-200 border border-slate-700';
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => void setTaskStatus(task.id, option)}
                          className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                            active ? activeClasses : 'text-slate-400 hover:text-slate-200 border border-transparent'
                          }`}
                        >
                          {statusLabel(option)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Phase 2 Extra: ADR 001–005 Matrix with Editable Architecture Notes */}
      {activePhase.id === 'P2' && (
        <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800">
            <h3 className="text-lg font-semibold text-slate-100">
              {bn
                ? 'আর্কিটেকচারাল ডিসিশন রেকর্ড (ADR 001–005)'
                : 'Architecture Decision Records (ADR 001–005)'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {bn
                ? 'প্রতিটি ADR-এর জন্য রিভিউ নোট বা সাইন-অফ মন্তব্য সংরক্ষণ করুন।'
                : 'Record CTO review notes or implementation constraints for each ADR.'}
            </p>
          </div>
          <div className="divide-y divide-slate-800">
            {ADRS.map((adr) => {
              const currentDraft = draftAdrNotes[adr.id] ?? adrNotes[adr.id] ?? '';
              const hasChanges = currentDraft !== (adrNotes[adr.id] ?? '');
              return (
                <div key={adr.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs font-semibold text-cyan-400">
                        {adr.code}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-100">
                        {adr.title[language]}
                      </h4>
                    </div>
                    <span className="text-xs font-mono text-emerald-400">
                      {adr.decision[language]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {adr.rationale[language]}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={currentDraft}
                      maxLength={600}
                      onChange={(e) =>
                        setDraftAdrNotes((prev) => ({ ...prev, [adr.id]: e.target.value }))
                      }
                      placeholder={
                        bn
                          ? 'আর্কিটেকচার রিভিউ নোট যোগ করুন (যেমন: v1 সাইন-অফ তারিখ)...'
                          : 'Add architecture review note (e.g., v1 sign-off reference)...'
                      }
                      className="flex-1 px-3 py-2 text-xs bg-[#0B1120] border border-slate-800 rounded text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      disabled={!hasChanges}
                      onClick={() => void saveAdrNote(adr.id, currentDraft)}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {bn ? 'নোট সেভ' : 'Save Note'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Phase 4 Extra: Hardening & Enterprise Readiness Matrix */}
      {activePhase.id === 'P4' && (
        <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800">
            <h3 className="text-lg font-semibold text-slate-100">
              {bn
                ? 'ধাপ ৪ — হার্ডেনিং ও এন্টারপ্রাইজ রেডিনেস ম্যাট্রিক্স'
                : 'Phase 4 — Hardening & Enterprise Readiness Matrix'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                  <th className="py-3 px-6 font-semibold w-56">{bn ? 'ক্ষেত্র' : 'Domain'}</th>
                  <th className="py-3 px-6 font-semibold">{bn ? 'ডেলিভারেবল' : 'Deliverable'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {HARDENING_ITEMS.map((item) => (
                  <tr key={item.id} className="hover:bg-[#162033]/50">
                    <td className="py-3 px-6 font-semibold text-cyan-300 whitespace-nowrap">
                      {item.domain[language]}
                    </td>
                    <td className="py-3 px-6 text-slate-200">{item.deliverable[language]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
