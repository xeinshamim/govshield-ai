import React, { useState } from 'react';
import { CheckSquare, Square, ShieldCheck, Clock, CircleDashed, Save } from 'lucide-react';
import { DAY30_CHECKLIST, GateStatus, KPI_GATES } from '../data/masterPlanData';
import { useWorkspace } from '../context/WorkspaceContext';

export const GatesChecklistView: React.FC = () => {
  const {
    language,
    checklistDone,
    toggleChecklistItem,
    gateStatuses,
    gateNotes,
    updateGate,
  } = useWorkspace();
  const bn = language === 'bn';

  const [expandedGateId, setExpandedGateId] = useState<string>('G1');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const completedDay30 = DAY30_CHECKLIST.filter((i) => checklistDone[i.id]).length;
  const day30Percent = Math.round((completedDay30 / DAY30_CHECKLIST.length) * 100);
  const clearedGates = KPI_GATES.filter((g) => gateStatuses[g.id] === 'cleared').length;

  const gateLabel = (s: GateStatus) => {
    if (s === 'cleared') return bn ? 'ক্লিয়ার্ড' : 'Cleared';
    if (s === 'in_review') return bn ? 'রিভিউ চলমান' : 'In Review';
    return bn ? 'অপেক্ষমাণ' : 'Pending';
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-800">
        <h1 className="text-2xl font-bold text-slate-100">
          {bn ? 'প্রথম ৩০ দিনের চেকলিস্ট ও KPI গেটস (G1–G7)' : 'First 30-Day Checklist & KPI Gates (G1–G7)'}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          {bn
            ? 'তাৎক্ষণিক লঞ্চ অ্যাকশন সম্পন্ন করুন এবং মাস ১ থেকে মাস ২৪ পর্যন্ত প্রতিটি মাইলস্টোন গেট সাইন-অফ করুন।'
            : 'Execute immediate Day-30 launch priorities and sign off milestone governance gates from Month 1 to Month 24.'}
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Left: First 30-Day Checklist */}
        <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-100">
                {bn ? 'প্রথম ৩০ দিনের চেকলিস্ট' : 'First 30-Day Checklist'}
              </h2>
              <span className="font-mono text-sm font-semibold tabular-nums text-cyan-400">
                {completedDay30}/{DAY30_CHECKLIST.length} ({day30Percent}%)
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${day30Percent}%` }}
              />
            </div>
          </div>

          <div className="divide-y divide-slate-800">
            {DAY30_CHECKLIST.map((item) => {
              const checked = Boolean(checklistDone[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => void toggleChecklistItem(item.id)}
                  className="w-full min-h-[48px] flex items-start gap-3.5 p-4 text-left hover:bg-[#162033]/60 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                >
                  {checked ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div
                      className={`text-sm font-medium leading-snug ${
                        checked ? 'text-slate-400 line-through' : 'text-slate-100'
                      }`}
                    >
                      <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                        {String(item.order).padStart(2, '0')}.
                      </span>
                      {item.title[language]}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>{item.owner[language]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category[language]}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: KPI Gates G1–G7 */}
        <section className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">
                {bn ? 'KPI গেটস (G1–G7)' : 'KPI Governance Gates (G1–G7)'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {bn
                  ? 'যেকোনো গেট প্রসারিত করে স্ট্যাটাস পরিবর্তন ও প্রমাণ নোট সংরক্ষণ করুন।'
                  : 'Expand any gate to update verification status and sign-off evidence.'}
              </p>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-emerald-400 shrink-0">
              {clearedGates}/{KPI_GATES.length} {bn ? 'ক্লিয়ার্ড' : 'Cleared'}
            </span>
          </div>

          <div className="divide-y divide-slate-800">
            {KPI_GATES.map((gate) => {
              const status: GateStatus = gateStatuses[gate.id] ?? 'pending';
              const isOpen = expandedGateId === gate.id;
              const currentNote = draftNotes[gate.id] ?? gateNotes[gate.id] ?? '';

              return (
                <div key={gate.id} className="bg-[#111827]">
                  <button
                    type="button"
                    onClick={() => setExpandedGateId(isOpen ? '' : gate.id)}
                    aria-expanded={isOpen}
                    className="w-full min-h-[48px] flex items-start justify-between gap-4 p-4 text-left hover:bg-[#162033]/60 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {status === 'cleared' ? (
                        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : status === 'in_review' ? (
                        <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <CircleDashed className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="font-bold text-cyan-400">{gate.code}</span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-300 tabular-nums">
                            {gate.targetMonth[language]}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-400">{gate.linkedPhase}</span>
                        </div>
                        <div className="text-sm font-medium text-slate-100">
                          {gate.criteria[language]}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
                        status === 'cleared'
                          ? 'text-emerald-400'
                          : status === 'in_review'
                            ? 'text-amber-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {gateLabel(status)}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 bg-[#0B1120]/70 border-t border-slate-800/80 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-400 font-medium">
                          {bn ? 'গেট স্ট্যাটাস আপডেট:' : 'Update Gate Status:'}
                        </span>
                        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md">
                          {(['pending', 'in_review', 'cleared'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => void updateGate(gate.id, opt, currentNote)}
                              className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                                status === opt
                                  ? opt === 'cleared'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : opt === 'in_review'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                      : 'bg-slate-800 text-slate-200 border border-slate-700'
                                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
                              }`}
                            >
                              {gateLabel(opt)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={currentNote}
                          maxLength={500}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({ ...prev, [gate.id]: e.target.value }))
                          }
                          placeholder={
                            bn
                              ? 'সাইন-অফ প্রমাণ বা রেফারেন্স লিখুন (যেমন: RJSC সার্টিফিকেট # / VAPT রিপোর্ট তারিখ)...'
                              : 'Enter verification evidence or reference (e.g., RJSC cert # / VAPT date)...'
                          }
                          className="flex-1 min-h-[38px] px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                        />
                        <button
                          type="button"
                          onClick={() => void updateGate(gate.id, status, currentNote)}
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {bn ? 'প্রমাণ সেভ' : 'Save Evidence'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
