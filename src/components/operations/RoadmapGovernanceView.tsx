import React, { useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Award,
  ArrowRight,
  TrendingUp,
  Activity,
  Layers,
  Sparkles,
} from 'lucide-react';
import { DEMO_ROADMAP, IS_PRODUCTION_BUILD, RoadmapMilestone } from '../../lib/operationsStore';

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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <LayoutDashboard className="w-4 h-4" />
            <span>Z4-GOVERNANCE · CONTINUOUS ROADMAP & DEPLOYMENT</span>
            <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-700/40 text-amber-300 text-[10px]">
              {IS_PRODUCTION_BUILD ? 'PROVENANCE: UNCONNECTED' : 'PROVENANCE: DEMO BASELINE'}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">
            {bn ? 'সার্বভৌম রিলিজ রোডম্যাপ ও ডিপ্লয়মেন্ট গভর্নেন্স' : 'Continuous Release Roadmap & Deployment Governance'}
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
            {bn
              ? 'জাতীয় সাইবার ডিফেন্স প্ল্যাটফর্মের সংস্করণ রিলিজ পরিকল্পনা ও গেট লক্ষ্যমাত্রা (নমুনা বেসলাইন)।'
              : 'Release milestones and SLA target baselines (explicitly marked DEMO until wired to live Prometheus/CMDB telemetry).'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateToPhase?.('phases')}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500/50 hover:text-white transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>{bn ? 'আর্কিটেকচারাল ADR দেখুন' : 'Inspect ADR Registry'}</span>
          </button>
        </div>
      </div>

      {/* Production SLA Targets (Pending Live Telemetry Collector) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'প্ল্যাটফর্ম লক্ষ্যমাত্রা (SLA)' : 'Availability Target (SLA)'}</span>
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-100 tabular-nums">
            ≥ 99.95%
          </div>
          <p className="text-[11px] text-amber-400 font-mono">
            {bn ? 'লাইভ ক্লাস্টার মনিটরিং অপেক্ষমাণ (Gate 3)' : 'Live cluster SLA telemetry pending Gate 3'}
          </p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'MTTA লক্ষ্যমাত্রা' : 'MTTA Target'}</span>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-100 tabular-nums">
            &lt; 5 {bn ? 'মিনিট' : 'min'}
          </div>
          <p className="text-[11px] text-amber-400 font-mono">
            {bn ? 'ডেমো বেসলাইন (SOC ফিড সংযুক্ত নয়)' : 'Target SLA (awaiting live SOC metric feed)'}
          </p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'MTTR লক্ষ্যমাত্রা' : 'MTTR Target'}</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-100 tabular-nums">
            &lt; 20 {bn ? 'মিনিট' : 'min'}
          </div>
          <p className="text-[11px] text-amber-400 font-mono">
            {bn ? 'টার্গেট সীমা' : 'Target ceiling (Gate 3 live verification)'}
          </p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">{bn ? 'ইনজেশন নির্ভরযোগ্যতা লক্ষ্য' : 'Ingestion Reliability Target'}</span>
            <Award className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-100 tabular-nums">
            100%
          </div>
          <p className="text-[11px] text-amber-400 font-mono">
            {bn ? 'NATS + কাফকা লাইভ বেঞ্চমার্ক অপেক্ষমাণ' : 'Live NATS cluster benchmark pending Gate 3'}
          </p>
        </div>
      </div>

      {/* Release Milestones Roadmap */}
      <div className="space-y-4">
        <div className="text-sm font-semibold text-slate-200">
          {bn ? 'কন্টিনিউয়াস রিলিজ ও ডিপ্লয়মেন্ট মাইলস্টোন' : 'Continuous Release & Deployment Milestones'}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {milestones.map((m) => {
            const isLive = m.status === 'ACTIVE_DEPLOYMENT';
            return (
              <div
                key={m.id}
                className={`p-5 rounded-lg border bg-[#111827] space-y-3 ${
                  isLive ? 'border-cyan-500/50 shadow-sm shadow-cyan-950/20' : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-800/40">
                      {m.version}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{m.targetQuarter}</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded ${
                      isLive
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-slate-100">
                    {bn ? m.titleBn : m.titleEn}
                  </h3>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-400">{bn ? 'ডেলিভারেবল অগ্রগতি:' : 'Deliverables Progress:'}</span>
                    <span className="text-cyan-300 font-bold tabular-nums">
                      {m.completedDeliverables}/{m.deliverablesCount} ({m.progressPercent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${isLive ? 'bg-cyan-500' : 'bg-slate-600'}`}
                      style={{ width: `${m.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800 font-mono">
                  <span>{bn ? 'এক্সিট গেট:' : 'Exit Gate:'} {m.keyExitGate}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
