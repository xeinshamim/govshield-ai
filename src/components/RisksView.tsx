import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { BASELINE_RISKS, RiskImpact, RiskStatus } from '../data/masterPlanData';
import { useWorkspace } from '../context/WorkspaceContext';
import { ConfirmationDialog, ModalDialog } from './ui/PlatformPrimitives';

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
  const [pendingDeleteRisk, setPendingDeleteRisk] = useState<{ id: string; title: string } | null>(null);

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
    if (imp === 'very_high') return 'text-[var(--status-danger)]';
    if (imp === 'high') return 'text-[var(--status-warning)]';
    if (imp === 'medium') return 'text-[var(--accent-primary)]';
    return 'text-[var(--text-muted)]';
  };

  const impactDotColor = (imp: RiskImpact) => {
    if (imp === 'very_high') return 'bg-red-500';
    if (imp === 'high') return 'bg-amber-500';
    if (imp === 'medium') return 'bg-blue-500';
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {bn ? 'ঝুঁকি ও প্রশমন রেজিস্টার' : 'Risk & Mitigation Register'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
            {bn
              ? 'কৌশলগত, প্রসিডিউরমেন্ট, কমপ্লায়েন্স ও সাইবার সিকিউরিটি ঝুঁকি পর্যবেক্ষণ ও প্রশমন করুন।'
              : 'Monitor operational, procurement, compliance, and security risks across all phases.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none"
        >
          <Plus className="w-4 h-4" />
          {bn ? 'নতুন ঝুঁকি যোগ করুন' : 'Log New Risk'}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md">
          {(['all', 'very_high', 'high', 'medium', 'low'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setImpactFilter(level)}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none ${
                impactFilter === level
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              {level === 'all' ? (bn ? 'সব প্রভাব' : 'All Impacts') : impactLabel(level)}
            </button>
          ))}
        </div>

        <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          {combinedRisks.length} {bn ? 'টি ঝুঁকি তালিকাভুক্ত' : 'risks listed'}
        </span>
      </div>

      {/* Risk Register Table */}
      <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
        {combinedRisks.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--text-muted)]">
            {bn ? 'নির্বাচিত ফিল্টারে কোনো ঝুঁকি নেই।' : 'No risks found for this impact level.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] bg-[var(--surface-secondary)]">
                  <th scope="col" className="py-3 px-6 font-semibold">{bn ? 'ঝুঁকি ও দায়িত্বপ্রাপ্ত' : 'Risk & Owner'}</th>
                  <th scope="col" className="py-3 px-4 font-semibold w-32">{bn ? 'প্রভাব' : 'Impact'}</th>
                  <th scope="col" className="py-3 px-4 font-semibold">{bn ? 'প্রশমন কৌশল' : 'Mitigation Strategy'}</th>
                  <th scope="col" className="py-3 px-6 font-semibold text-right">{bn ? 'অবস্থা' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {combinedRisks.map((risk) => (
                  <tr key={risk.id} className="hover:bg-[var(--surface-secondary)]/60 transition-colors">
                    <td className="py-4 px-6 align-top">
                      <div className="font-semibold text-[var(--text-primary)] leading-snug">{risk.title[language]}</div>
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mt-1">
                        <span className="font-mono">{risk.ownerRole}</span>
                        {risk.isCustom && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--accent-primary)] font-mono text-[11px]">{bn ? 'কাস্টম এন্ট্রি' : 'Custom'}</span>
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
                    <td className="py-4 px-4 align-top text-[var(--text-secondary)] max-w-md leading-relaxed">
                      {risk.mitigation[language]}
                    </td>
                    <td className="py-4 px-6 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <div className="inline-flex items-center gap-1 p-1 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md">
                          {(['open', 'mitigating', 'controlled'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                risk.isCustom
                                  ? void updateCustomRiskStatus(risk.id, opt)
                                  : void setRiskStatus(risk.id, opt)
                              }
                              className={`min-h-[32px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none ${
                                risk.status === opt
                                  ? opt === 'controlled'
                                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]'
                                    : opt === 'mitigating'
                                      ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]'
                                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                              }`}
                            >
                              {statusLabel(opt)}
                            </button>
                          ))}
                        </div>
                        {risk.isCustom && (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteRisk({ id: risk.id, title: risk.title[language] })}
                            title={bn ? 'মুছে ফেলুন' : 'Delete risk'}
                            aria-label={bn ? 'মুছে ফেলুন' : 'Delete risk'}
                            className="min-h-[36px] min-w-[36px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--status-danger)] focus-visible:outline-none"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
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
      <ModalDialog
        open={modalOpen}
        title={bn ? 'নতুন অপারেশনাল / সিকিউরিটি ঝুঁকি যোগ করুন' : 'Log New Operational / Security Risk'}
        onClose={() => setModalOpen(false)}
        closeLabel={bn ? 'বন্ধ করুন' : 'Close modal'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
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
                className="w-full min-h-[38px] px-3 py-2 text-sm bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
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
                className="w-full min-h-[38px] px-3 py-2 text-sm bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                {bn ? 'প্রভাবের মাত্রা' : 'Impact Level'}
              </label>
              <select
                value={impact}
                onChange={(e) => setImpact(e.target.value as RiskImpact)}
                className="w-full min-h-[38px] px-3 py-2 text-sm bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              >
                <option value="very_high">{bn ? 'খুব উচ্চ (Very High)' : 'Very High'}</option>
                <option value="high">{bn ? 'উচ্চ (High)' : 'High'}</option>
                <option value="medium">{bn ? 'মধ্যম (Medium)' : 'Medium'}</option>
                <option value="low">{bn ? 'নিম্ন (Low)' : 'Low'}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                {bn ? 'দায়িত্বপ্রাপ্ত ভূমিকা' : 'Owner Role'}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={ownerRole}
                onChange={(e) => setOwnerRole(e.target.value)}
                placeholder="CTO / Compliance Officer"
                className="w-full min-h-[38px] px-3 py-2 text-sm bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              {bn ? 'প্রশমন কৌশল (বাংলা)' : 'Mitigation Plan (Bengali)'}
            </label>
            <textarea
              required
              minLength={2}
              maxLength={1000}
              rows={2}
              value={mitigationBn}
              onChange={(e) => setMitigationBn(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              {bn ? 'প্রশমন কৌশল (ইংরেজি)' : 'Mitigation Plan (English)'}
            </label>
            <textarea
              required
              minLength={2}
              maxLength={1000}
              rows={2}
              value={mitigationEn}
              onChange={(e) => setMitigationEn(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[var(--surface-secondary)] border border-[var(--border-strong)] rounded text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : bn ? 'ঝুঁকি সেভ করুন' : 'Save Risk'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmationDialog
        open={Boolean(pendingDeleteRisk)}
        title={bn ? 'কাস্টম ঝুঁকি মুছে ফেলা নিশ্চিত করুন' : 'Confirm Custom Risk Deletion'}
        description={
          bn
            ? `"${pendingDeleteRisk?.title ?? ''}" এন্ট্রিটি স্থায়ীভাবে ঝুঁকি রেজিস্টার থেকে মুছে ফেলা হবে।`
            : `This will permanently delete "${pendingDeleteRisk?.title ?? ''}" from the risk register.`
        }
        confirmLabel={bn ? 'স্থায়ীভাবে মুছুন' : 'Delete Risk'}
        cancelLabel={bn ? 'বাতিল করুন' : 'Cancel'}
        destructive
        onCancel={() => setPendingDeleteRisk(null)}
        onConfirm={() => {
          if (pendingDeleteRisk) {
            void deleteCustomRisk(pendingDeleteRisk.id);
          }
          setPendingDeleteRisk(null);
        }}
      />
    </div>
  );
};

