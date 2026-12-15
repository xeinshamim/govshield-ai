import React, { useState } from 'react';
import { Plus, Trash2, X, ShieldAlert } from 'lucide-react';
import { BASELINE_RISKS, RiskImpact, RiskStatus } from '../data/masterPlanData';
import { useWorkspace } from '../context/WorkspaceContext';

export const RisksView: React.FC = () => {
  const {
    language,
    riskStatuses,
    setRiskStatus,
    customRisks,
    addCustomRisk,
    updateCustomRiskStatus,
    deleteCustomRisk,
  } = useWorkspace();
  const bn = language === 'bn';

  const [impactFilter, setImpactFilter] = useState<'all' | RiskImpact>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [impact, setImpact] = useState<RiskImpact>('high');
  const [mitigationBn, setMitigationBn] = useState('');
  const [mitigationEn, setMitigationEn] = useState('');
  const [ownerRole, setOwnerRole] = useState('CTO');
  const [submitting, setSubmitting] = useState(false);

  const impactLabel = (imp: RiskImpact) => {
    if (imp === 'very_high') return bn ? 'খুব উচ্চ' : 'Very High';
    if (imp === 'high') return bn ? 'উচ্চ' : 'High';
    if (imp === 'medium') return bn ? 'মধ্যম' : 'Medium';
    return bn ? 'নিম্ন' : 'Low';
  };

  const impactColor = (imp: RiskImpact) => {
    if (imp === 'very_high') return 'text-rose-400';
    if (imp === 'high') return 'text-amber-400';
    if (imp === 'medium') return 'text-cyan-400';
    return 'text-slate-400';
  };

  const impactDotColor = (imp: RiskImpact) => {
    if (imp === 'very_high') return 'bg-rose-400';
    if (imp === 'high') return 'bg-amber-400';
    if (imp === 'medium') return 'bg-cyan-400';
    return 'bg-slate-400';
  };

  const statusLabel = (st: RiskStatus) => {
    if (st === 'controlled') return bn ? 'নিয়ন্ত্রিত' : 'Controlled';
    if (st === 'mitigating') return bn ? 'প্রশমন চলমান' : 'Mitigating';
    return bn ? 'উন্মুক্ত' : 'Open';
  };

  const combinedRisks = [
    ...customRisks.map((r) => ({
      id: r.id,
      isCustom: true,
      title: { bn: r.titleBn, en: r.titleEn },
      impact: r.impact,
      mitigation: { bn: r.mitigationBn, en: r.mitigationEn },
      ownerRole: r.ownerRole,
      status: r.status,
    })),
    ...BASELINE_RISKS.map((r) => ({
      id: r.id,
      isCustom: false,
      title: r.title,
      impact: r.impact,
      mitigation: r.mitigation,
      ownerRole: r.ownerRole,
      status: (riskStatuses[r.id] ?? 'open') as RiskStatus,
    })),
  ].filter((item) => impactFilter === 'all' || item.impact === impactFilter);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await addCustomRisk({
        titleBn: titleBn.trim() || titleEn.trim(),
        titleEn: titleEn.trim() || titleBn.trim(),
        impact,
        mitigationBn: mitigationBn.trim() || mitigationEn.trim(),
        mitigationEn: mitigationEn.trim() || mitigationBn.trim(),
        ownerRole,
      });
      setTitleBn('');
      setTitleEn('');
      setMitigationBn('');
      setMitigationEn('');
      setOwnerRole('CTO');
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">
            {bn ? 'ঝুঁকি ও প্রশমন রেজিস্টার' : 'Risk & Mitigation Register'}
          </h1>
          <p className="text-sm text-slate-400 mt-1 leading-relaxed">
            {bn
              ? 'কৌশলগত, প্রসিডিউরমেন্ট, কমপ্লায়েন্স ও সাইবার সিকিউরিটি ঝুঁকি পর্যবেক্ষণ ও প্রশমন করুন।'
              : 'Monitor operational, procurement, compliance, and security risks across all phases.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
        >
          <Plus className="w-4 h-4" />
          {bn ? 'নতুন ঝুঁকি যোগ করুন' : 'Log New Risk'}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-md">
          {(['all', 'very_high', 'high', 'medium', 'low'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setImpactFilter(level)}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                impactFilter === level
                  ? 'bg-[#162033] text-slate-100 border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {level === 'all' ? (bn ? 'সব প্রভাব' : 'All Impacts') : impactLabel(level)}
            </button>
          ))}
        </div>

        <span className="text-xs font-mono tabular-nums text-slate-400">
          {combinedRisks.length} {bn ? 'টি ঝুঁকি তালিকাভুক্ত' : 'risks listed'}
        </span>
      </div>

      {/* Risk Register Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        {combinedRisks.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            {bn ? 'নির্বাচিত ফিল্টারে কোনো ঝুঁকি নেই।' : 'No risks found for this impact level.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                  <th className="py-3 px-6 font-semibold">{bn ? 'ঝুঁকি ও দায়িত্বপ্রাপ্ত' : 'Risk & Owner'}</th>
                  <th className="py-3 px-4 font-semibold w-32">{bn ? 'প্রভাব' : 'Impact'}</th>
                  <th className="py-3 px-4 font-semibold">{bn ? 'প্রশমন কৌশল' : 'Mitigation Strategy'}</th>
                  <th className="py-3 px-6 font-semibold text-right">{bn ? 'অবস্থা' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {combinedRisks.map((risk) => (
                  <tr key={risk.id} className="hover:bg-[#162033]/50 transition-colors">
                    <td className="py-4 px-6 align-top">
                      <div className="font-semibold text-slate-100 leading-snug">{risk.title[language]}</div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                        <span className="font-mono">{risk.ownerRole}</span>
                        {risk.isCustom && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-cyan-400 font-mono text-[11px]">{bn ? 'কাস্টম এন্ট্রি' : 'Custom'}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 align-top whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono text-xs font-semibold">
                        <span className={`w-1.5 h-1.5 rounded-full ${impactDotColor(risk.impact)}`} />
                        <span className={impactColor(risk.impact)}>{impactLabel(risk.impact)}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 align-top text-slate-300 max-w-md leading-relaxed">
                      {risk.mitigation[language]}
                    </td>
                    <td className="py-4 px-6 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <div className="inline-flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-md">
                          {(['open', 'mitigating', 'controlled'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                risk.isCustom
                                  ? void updateCustomRiskStatus(risk.id, opt)
                                  : void setRiskStatus(risk.id, opt)
                              }
                              className={`min-h-[32px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                                risk.status === opt
                                  ? opt === 'controlled'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : opt === 'mitigating'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
                              }`}
                            >
                              {statusLabel(opt)}
                            </button>
                          ))}
                        </div>
                        {risk.isCustom && (
                          <button
                            type="button"
                            onClick={() => void deleteCustomRisk(risk.id)}
                            title={bn ? 'মুছে ফেলুন' : 'Delete risk'}
                            aria-label={bn ? 'মুছে ফেলুন' : 'Delete risk'}
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Custom Risk Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2 text-slate-100 font-semibold">
                <ShieldAlert className="w-5 h-5 text-cyan-400" />
                <span>{bn ? 'নতুন অপারেশনাল / সিকিউরিটি ঝুঁকি যোগ করুন' : 'Log New Operational / Security Risk'}</span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={bn ? 'বন্ধ করুন' : 'Close modal'}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1 text-slate-400 hover:text-slate-100 cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {bn ? 'ঝুঁকির শিরোনাম (বাংলা)' : 'Risk Title (Bengali)'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={titleBn}
                    onChange={(e) => setTitleBn(e.target.value)}
                    placeholder="যেমন: এয়ার-গ্যাপ প্যাচ বিলম্ব"
                    className="w-full min-h-[38px] px-3 py-2 text-sm bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {bn ? 'ঝুঁকির শিরোনাম (ইংরেজি)' : 'Risk Title (English)'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="e.g., Air-Gap Patch Delivery Delay"
                    className="w-full min-h-[38px] px-3 py-2 text-sm bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {bn ? 'প্রভাবের মাত্রা' : 'Impact Level'}
                  </label>
                  <select
                    value={impact}
                    onChange={(e) => setImpact(e.target.value as RiskImpact)}
                    className="w-full min-h-[38px] px-3 py-2 text-sm bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                  >
                    <option value="very_high">{bn ? 'খুব উচ্চ (Very High)' : 'Very High'}</option>
                    <option value="high">{bn ? 'উচ্চ (High)' : 'High'}</option>
                    <option value="medium">{bn ? 'মধ্যম (Medium)' : 'Medium'}</option>
                    <option value="low">{bn ? 'নিম্ন (Low)' : 'Low'}</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {bn ? 'দায়িত্বপ্রাপ্ত ভূমিকা' : 'Owner Role'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={ownerRole}
                    onChange={(e) => setOwnerRole(e.target.value)}
                    placeholder="CTO / Compliance Officer"
                    className="w-full min-h-[38px] px-3 py-2 text-sm bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  {bn ? 'প্রশমন কৌশল (বাংলা)' : 'Mitigation Plan (Bengali)'}
                </label>
                <textarea
                  required
                  minLength={2}
                  maxLength={1000}
                  rows={2}
                  value={mitigationBn}
                  onChange={(e) => setMitigationBn(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  {bn ? 'প্রশমন কৌশল (ইংরেজি)' : 'Mitigation Plan (English)'}
                </label>
                <textarea
                  required
                  minLength={2}
                  maxLength={1000}
                  rows={2}
                  value={mitigationEn}
                  onChange={(e) => setMitigationEn(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-800 rounded text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-300 hover:text-white cursor-pointer focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none rounded"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-4 py-2 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                >
                  {submitting ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : bn ? 'ঝুঁকি সেভ করুন' : 'Save Risk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
