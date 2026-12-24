import React, { useState } from 'react';
import {
  LayoutDashboard,
  Clock,
  ShieldCheck,
  Award,
  Activity,
  Layers,
} from 'lucide-react';
import { DEMO_ROADMAP, RoadmapMilestone } from '../../lib/operationsStore';

interface RoadmapGovernanceViewProps {
  locale?: 'bn' | 'en';
  onNavigateToPhase?: (tabKey: string) => void;
}

export const RoadmapGovernanceView: React.FC<RoadmapGovernanceViewProps> = ({
  locale = 'bn',
  onNavigateToPhase,
}) => {
  const bn = locale === 'bn';
  const [milestones] = useState<RoadmapMilestone[]>(DEMO_ROADMAP);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--accent-primary)] mb-1">
            <LayoutDashboard className="w-4 h-4" />
            <span>Z4-GOVERNANCE · CONTINUOUS ROADMAP & DEPLOYMENT</span>
            <span className="px-2 py-0.5 rounded bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning)] text-[10px]">
              PROVENANCE: UNCONNECTED
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {bn ? 'সার্বভৌম রিলিজ রোডম্যাপ ও ডিপ্লয়মেন্ট গভর্নেন্স' : 'Continuous Release Roadmap & Deployment Governance'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'জাতীয় সাইবার ডিফেন্স প্ল্যাটফর্মের SLA লক্ষ্যমাত্রা ও রিলিজ মাইলস্টোন (লাইভ CMDB/Prometheus ফিড সংযুক্ত হলে প্রকৃত অগ্রগতি প্রদর্শিত হবে)।'
              : 'Governance SLA targets and release milestones. No fabricated completion metrics are displayed while live CMDB/Prometheus telemetry is unconnected.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateToPhase?.('phases')}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[var(--surface-secondary)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:outline-none"
          >
            <Layers className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>{bn ? 'আর্কিটেকচারাল ADR দেখুন' : 'Inspect ADR Registry'}</span>
          </button>
        </div>
      </div>

      {/* Production SLA Targets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'প্ল্যাটফর্ম লক্ষ্যমাত্রা (SLA)' : 'Availability Target (SLA)'}</span>
            <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
            ≥ 99.95%
          </div>
          <p className="text-[11px] text-[var(--status-warning)] font-mono">
            {bn ? 'লাইভ ক্লাস্টার মনিটরিং অপেক্ষমাণ (Gate 3)' : 'Live cluster SLA telemetry pending Gate 3'}
          </p>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'MTTA লক্ষ্যমাত্রা' : 'MTTA Target'}</span>
            <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
            &lt; 5 {bn ? 'মিনিট' : 'min'}
          </div>
          <p className="text-[11px] text-[var(--status-warning)] font-mono">
            {bn ? 'লক্ষ্যমাত্রা (লাইভ SOC মেট্রিক ফিড সংযুক্ত নয়)' : 'Target SLA (live SOC metric feed unconnected)'}
          </p>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'MTTR লক্ষ্যমাত্রা' : 'MTTR Target'}</span>
            <Activity className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
            &lt; 20 {bn ? 'মিনিট' : 'min'}
          </div>
          <p className="text-[11px] text-[var(--status-warning)] font-mono">
            {bn ? 'টার্গেট সীমা' : 'Target ceiling (Gate 3 live verification)'}
          </p>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">{bn ? 'ইনজেশন নির্ভরযোগ্যতা লক্ষ্য' : 'Ingestion Reliability Target'}</span>
            <Award className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
            100%
          </div>
          <p className="text-[11px] text-[var(--status-warning)] font-mono">
            {bn ? 'NATS + কাফকা লাইভ বেঞ্চমার্ক অপেক্ষমাণ' : 'Live NATS cluster benchmark pending Gate 3'}
          </p>
        </div>
      </div>

      {/* Release Milestones Roadmap */}
      <div className="space-y-4">
        <div className="text-sm font-semibold text-[var(--text-primary)]">
          {bn ? 'কন্টিনিউয়াস রিলিজ ও ডিপ্লয়মেন্ট মাইলস্টোন' : 'Continuous Release & Deployment Milestones'}
        </div>

        {milestones.length === 0 ? (
          <div className="p-6 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] space-y-1.5">
            <div className="font-mono text-[var(--status-warning)]">
              ROADMAP · {bn ? 'লাইভ CMDB ফিড সংযুক্ত নয়' : 'LIVE CMDB FEED UNCONNECTED'}
            </div>
            <p>
              {bn
                ? 'কমান্ড পোর্টালে কোনো অনুমানকৃত বা ডেমো মাইলস্টোন অগ্রগতি দেখানো হচ্ছে না। রিলিজ ট্র্যাকিং দেখতে লাইভ CMDB বা CI/CD গেট ইন্টিগ্রেশন সংযুক্ত করুন।'
                : 'No fabricated or demo milestone percentages are shown. Connect live CMDB or release-gate telemetry to track continuous deployment milestones.'}
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {milestones.map((m) => {
            const isLive = m.status === 'ACTIVE_DEPLOYMENT';
            return (
              <div
                key={m.id}
                className={`p-5 rounded-lg border bg-[var(--surface)] space-y-3 ${
                  isLive ? 'border-[var(--accent-primary)] shadow-sm' : 'border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2 py-0.5 rounded border border-[var(--accent-primary)]/40">
                      {m.version}
                    </span>
                    <span className="text-xs font-mono text-[var(--text-muted)]">{m.targetQuarter}</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${
                      isLive
                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                        : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {bn ? m.titleBn : m.titleEn}
                  </h3>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[var(--text-muted)]">{bn ? 'ডেলিভারেবল অগ্রগতি:' : 'Deliverables Progress:'}</span>
                    <span className="text-[var(--accent-primary)] font-bold tabular-nums">
                      {m.completedDeliverables}/{m.deliverablesCount} ({m.progressPercent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[var(--surface-secondary)] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${isLive ? 'bg-[var(--accent-primary)]' : 'bg-[var(--text-muted)]'}`}
                      style={{ width: `${m.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-[var(--text-muted)] border-t border-[var(--border-subtle)] font-mono">
                  <span>{bn ? 'এক্সিট গেট:' : 'Exit Gate:'} {m.keyExitGate}</span>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>
    </div>
  );
};

