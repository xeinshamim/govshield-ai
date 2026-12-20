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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {bn ? 'ধাপ ০ → ধাপ ৮ এক্সিকিউশন রোডম্যাপ' : 'Phase 0 → Phase 8 Execution Roadmap'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {bn
              ? 'প্রতিটি ধাপের ডেলিভারেবল, সাব-মডিউল, ADR ও গেট শর্তাবলি সরাসরি আপডেট করুন।'
              : 'Track deliverables, sub-modules, ADRs, and exit gates across all 24 months.'}
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bn ? 'ডেলিভারেবল খুঁজুন...' : 'Search deliverables...'}
            aria-label={bn ? 'ডেলিভারেবল খুঁজুন' : 'Search deliverables'}
            className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* Phase Selector Strip */}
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
              className={`min-h-[44px] px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none ${
                isActive
                  ? 'bg-[var(--accent-subtle)] border-[var(--accent-primary)] text-[var(--accent-primary)]'
                  : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <span className="font-mono">{phase.code}</span>
              <span className="mx-1.5 opacity-40">·</span>
              <span className="font-mono tabular-nums">
                {done}/{phase.tasks.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Phase Detail Panel */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-primary)]">
              <span>{activePhase.code}</span>
              <span aria-hidden="true">·</span>
              <span>{activePhase.timeframe[language]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-[var(--text-muted)]">
                {phaseDoneCount}/{activePhase.tasks.length} ({phaseProgress}%)
              </span>
            </div>
            <h2 className="text-xl font-bold text-[var(--text-primary)]">{activePhase.title[language]}</h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">{activePhase.summary[language]}</p>
          </div>

          {/* Status Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md self-start shrink-0">
            {(['all', 'not_started', 'in_progress', 'done'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none ${
                  statusFilter === st
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {st === 'all' ? (bn ? 'সব' : 'All') : statusLabel(st)}
              </button>
            ))}
          </div>
        </div>

        {/* Exit Gate Banner */}
        <div className="flex items-start gap-3 p-4 rounded-md bg-[var(--status-success-bg)] border border-[var(--status-success-border)]">
          <Shield className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5" />
          <div className="text-sm text-[var(--text-primary)] leading-relaxed">{activePhase.gate[language]}</div>
        </div>

        {/* Deliverables Table */}
        {filteredTasks.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-md">
            {bn ? 'এই ফিল্টারে কোনো ডেলিভারেবল পাওয়া যায়নি।' : 'No deliverables match the active filter.'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-md overflow-hidden">
            {filteredTasks.map((task) => {
              const status = taskStatuses[task.id] ?? 'not_started';
              return (
                <div
                  key={task.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[var(--surface)] hover:bg-[var(--surface-secondary)]/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => void setTaskStatus(task.id, NEXT_STATUS[status])}
                    className="flex items-start gap-3 text-left flex-1 cursor-pointer group focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none rounded p-1"
                  >
                    {status === 'done' ? (
                      <CheckCircle2 className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5" />
                    ) : status === 'in_progress' ? (
                      <Clock className="w-5 h-5 text-[var(--status-warning)] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      {task.subModule && (
                        <div className="text-xs font-mono text-[var(--accent-primary)]">
                          {task.subModule[language]}
                        </div>
                      )}
                      <div
                        className={`text-sm leading-relaxed ${
                          status === 'done' ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {task.title[language]}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 p-1 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md self-end sm:self-center shrink-0">
                    {(['not_started', 'in_progress', 'done'] as const).map((option) => {
                      const active = status === option;
                      const activeClasses =
                        option === 'done'
                          ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]'
                          : option === 'in_progress'
                            ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]'
                            : 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xs';
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => void setTaskStatus(task.id, option)}
                          className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none ${
                            active ? activeClasses : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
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
        <section className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              {bn
                ? 'আর্কিটেকচারাল ডিসিশন রেকর্ড (ADR 001–005)'
                : 'Architecture Decision Records (ADR 001–005)'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {bn
                ? 'প্রতিটি ADR-এর জন্য রিভিউ নোট বা সাইন-অফ মন্তব্য সংরক্ষণ করুন।'
                : 'Record CTO review notes or implementation constraints for each ADR.'}
            </p>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {ADRS.map((adr) => {
              const currentDraft = draftAdrNotes[adr.id] ?? adrNotes[adr.id] ?? '';
              const hasChanges = currentDraft !== (adrNotes[adr.id] ?? '');
              return (
                <div key={adr.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                        {adr.code}
                      </span>
                      <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                        {adr.title[language]}
                      </h4>
                    </div>
                    <span className="text-xs font-mono text-[var(--status-success)]">
                      {adr.decision[language]}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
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
                      className="flex-1 px-3 py-2 text-xs bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                    />
                    <button
                      type="button"
                      disabled={!hasChanges}
                      onClick={() => void saveAdrNote(adr.id, currentDraft)}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[var(--surface-secondary)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none"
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
        <section className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              {bn
                ? 'ধাপ ৪ — হার্ডেনিং ও এন্টারপ্রাইজ রেডিনেস ম্যাট্রিক্স'
                : 'Phase 4 — Hardening & Enterprise Readiness Matrix'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] bg-[var(--surface-secondary)]">
                  <th scope="col" className="py-3 px-6 font-semibold w-56">{bn ? 'ক্ষেত্র' : 'Domain'}</th>
                  <th scope="col" className="py-3 px-6 font-semibold">{bn ? 'ডেলিভারেবল' : 'Deliverable'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {HARDENING_ITEMS.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--surface-secondary)]/70">
                    <td className="py-3 px-6 font-semibold text-[var(--accent-primary)] whitespace-nowrap">
                      {item.domain[language]}
                    </td>
                    <td className="py-3 px-6 text-[var(--text-primary)]">{item.deliverable[language]}</td>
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

