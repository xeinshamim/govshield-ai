import React, { useRef } from 'react';
import {
  FileCheck2,
  RefreshCw,
  Scale,
  Shield,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { ExecutivePlatformSummary } from '../../lib/sectorStore';
import {
  MODULE_CATALOG,
  PortalDefinition,
  PortalId,
} from '../../localization/platformCatalog';
import { MetricTile, WorkflowGuidanceBanner } from '../ui/PlatformPrimitives';
import type { ConsoleSection } from './EnterpriseConsolePortal';

interface PortalWorkspaceBannerProps {
  portal: PortalDefinition;
  activeSection: ConsoleSection;
  tenantId: string;
  tenantName: string;
  bn: boolean;
  summary: ExecutivePlatformSummary | null;
  summaryLoading: boolean;
  summaryError: string | null;
  onRefreshSummary: () => void;
  onSelectSection: (section: ConsoleSection) => void;
  authorizedModules?: string[];
}

const PORTAL_PRIMARY_TABS: Record<PortalId, ConsoleSection[]> = {
  soc: ['soc_siem', 'alerts', 'threat_map', 'soar_approvals', 'asset_registry', 'intel_vuln'],
  forensics: ['forensic_custody', 'forensic_dossier', 'audit'],
  rules: ['detection_workbench', 'ai_rule_builder', 'rules'],
  executive: ['ciso_hub', 'compliance', 'foundation', 'session', 'pilots'],
};

export const PortalWorkspaceBanner: React.FC<PortalWorkspaceBannerProps> = ({
  portal,
  activeSection,
  tenantId,
  tenantName,
  bn,
  summary,
  summaryLoading,
  summaryError,
  onRefreshSummary,
  onSelectSection,
  authorizedModules,
}) => {
  const PortalIcon =
    portal.id === 'forensics'
      ? Scale
      : portal.id === 'rules'
        ? Sparkles
        : portal.id === 'executive'
          ? TrendingUp
          : Shield;

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeModule = MODULE_CATALOG.find((m) => m.id === activeSection);
  const quickTabs = PORTAL_PRIMARY_TABS[portal.id]
    .filter((id) => !Array.isArray(authorizedModules) || authorizedModules.includes(id))
    .map((id) => MODULE_CATALOG.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (quickTabs.length === 0) return;
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % quickTabs.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + quickTabs.length) % quickTabs.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = quickTabs.length - 1;
    if (nextIndex >= 0) {
      e.preventDefault();
      const targetTab = quickTabs[nextIndex];
      if (targetTab) {
        onSelectSection(targetTab.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  const sourceTag = bn ? 'ব্যাকএন্ড API' : 'Backend API';
  const unavailableText = summaryLoading
    ? bn
      ? 'লোড হচ্ছে...'
      : 'Syncing...'
    : !tenantId
      ? bn
        ? 'টেন্যান্ট নির্বাচন করুন'
        : 'Select tenant'
      : bn
        ? 'ডেটা অনুপলব্ধ'
        : 'Data unavailable';

  const lastSynced = summary?.generatedAt
    ? summary.generatedAt.replace('T', ' ').slice(0, 19) + ' UTC'
    : null;

  const tiles = (() => {
    if (portal.id === 'soc') {
      return [
        {
          label: bn ? 'জরুরি খোলা অ্যালার্ট' : 'Critical Open Alerts',
          value: summary ? summary.soc.criticalOpenAlerts : null,
          tone:
            summary && summary.soc.criticalOpenAlerts > 0
              ? ('critical' as const)
              : ('nominal' as const),
          helper: summary ? `${summary.soc.openAlerts} ${bn ? 'মোট খোলা' : 'open total'}` : undefined,
        },
        {
          label: bn ? 'সক্রিয় ইনসিডেন্ট' : 'Active Incidents',
          value: summary ? summary.soc.openIncidents : null,
          tone:
            summary && summary.soc.openIncidents > 0 ? ('warning' as const) : ('default' as const),
          helper: summary
            ? `${summary.soc.mitreDetectedTechniques} MITRE`
            : undefined,
        },
        {
          label: bn ? 'OCSF ইভেন্ট ইনজেস্টেড' : 'OCSF Events Ingested',
          value: summary ? summary.soc.ingestedEvents.toLocaleString() : null,
          tone: 'default' as const,
          helper: summary
            ? `${summary.soc.activeConnectors}/${summary.soc.totalConnectors} ${bn ? 'কানেক্টর' : 'connectors'}`
            : undefined,
        },
        {
          label: bn ? 'WORM অডিট চেইন' : 'WORM Audit Chain',
          value: summary ? summary.soc.auditChainStatus : null,
          tone:
            summary?.soc.auditChainStatus === 'VERIFIED'
              ? ('nominal' as const)
              : summary?.soc.auditChainStatus === 'TAMPER_DETECTED'
                ? ('critical' as const)
                : ('default' as const),
          helper: summary ? `${summary.soc.auditEventsCount} ${bn ? 'এন্ট্রি' : 'entries'}` : undefined,
        },
      ];
    }

    if (portal.id === 'forensics') {
      return [
        {
          label: bn ? 'মোট ফরেনসিক কেস' : 'Forensic Cases',
          value: summary ? summary.forensics.totalCases : null,
          tone: 'default' as const,
          helper: summary ? `${summary.forensics.openCases} ${bn ? 'চলমান' : 'open'}` : undefined,
        },
        {
          label: bn ? 'সিলকৃত কেস (কোর্ট-রেডি)' : 'Sealed Cases',
          value: summary ? summary.forensics.sealedCases : null,
          tone: 'nominal' as const,
        },
        {
          label: bn ? 'WORM এভিডেন্স আর্টিফ্যাক্ট' : 'WORM Evidence Artifacts',
          value: summary ? summary.forensics.totalEvidenceArtifacts : null,
          tone: 'default' as const,
          helper: 'SHA-256',
        },
        {
          label: bn ? 'কাস্টডি লেজার অখণ্ডতা' : 'Custody Ledger Integrity',
          value: summary ? summary.soc.auditChainStatus : null,
          tone:
            summary?.soc.auditChainStatus === 'VERIFIED'
              ? ('nominal' as const)
              : summary?.soc.auditChainStatus === 'TAMPER_DETECTED'
                ? ('critical' as const)
                : ('default' as const),
        },
      ];
    }

    if (portal.id === 'rules') {
      return [
        {
          label: bn ? 'মোট ডিটেকশন রুল' : 'Total Detection Rules',
          value: summary ? summary.detections.totalRules : null,
          tone: 'default' as const,
        },
        {
          label: bn ? 'স্বাক্ষরিত ও প্রকাশিত রুল' : 'Signed Deployed Rules',
          value: summary ? summary.detections.deployedSignedRules : null,
          tone: 'nominal' as const,
          helper: bn ? '৪-আইজ অনুমোদিত' : 'Dual-control signed',
        },
        {
          label: bn ? 'সফল টেস্ট ফিক্সচার রান' : 'Passing Test Runs',
          value: summary ? summary.detections.passingTestRuns : null,
          tone: 'default' as const,
        },
        {
          label: bn ? 'MITRE ATT&CK কভারেজ' : 'MITRE Techniques',
          value: summary ? summary.soc.mitreDetectedTechniques : null,
          tone: 'default' as const,
        },
      ];
    }

    const allPillars = summary?.healthPillars || [];
    const degradedPillars = allPillars.filter(
      (p) => p.status === 'DEGRADED' || p.status === 'FAILING',
    );
    const unconfiguredPillars = allPillars.filter((p) => p.status === 'NOT_CONFIGURED');
    const healthHelper = summary
      ? degradedPillars.length === 0 && unconfiguredPillars.length === 0
        ? bn
          ? '৪/৪ পিলার সুস্থ'
          : '4/4 pillars healthy'
        : degradedPillars.length > 0 && unconfiguredPillars.length > 0
          ? `${degradedPillars.length} ${bn ? 'দুর্বল' : 'degraded'} · ${unconfiguredPillars.length} ${bn ? 'অকনফিগার্ড' : 'not configured'}`
          : degradedPillars.length > 0
            ? `${degradedPillars.length}/4 ${bn ? 'পিলার দুর্বল' : 'degraded'}: ${degradedPillars
                .map((p) => p.label.split(' ')[0])
                .join(', ')}`
            : `${unconfiguredPillars.length}/4 ${bn ? 'অকনফিগার্ড' : 'not configured'}: ${unconfiguredPillars
                .map((p) => p.label.split(' ')[0])
                .join(', ')}`
      : undefined;

    return [
      {
        label: bn ? 'প্ল্যাটফর্ম হেলথ স্কোর' : 'Platform Health Score',
        value: summary ? `${summary.overallHealthScore}%` : null,
        tone:
          summary && summary.overallHealthScore >= 75
            ? ('nominal' as const)
            : summary && degradedPillars.length > 0
              ? ('critical' as const)
              : summary
                ? ('warning' as const)
                : ('default' as const),
        helper: healthHelper,
      },
      {
        label: bn ? 'গড় কমপ্লায়েন্স স্কোর' : 'Avg Compliance Score',
        value:
          summary && summary.sector.complianceProfiles > 0
            ? `${summary.sector.avgComplianceScore}%`
            : summary
              ? 'NOT_CONFIGURED'
              : null,
        tone: 'default' as const,
        helper: summary
          ? summary.sector.complianceProfiles === 0
            ? bn
              ? '০/০ প্রোফাইল (অকনফিগার্ড)'
              : '0/0 profiles (not configured)'
            : `${summary.sector.verifiedComplianceProfiles}/${summary.sector.complianceProfiles} ${bn ? 'যাচাইকৃত' : 'verified'}`
          : undefined,
      },
      {
        label: bn ? 'PQC প্রস্তুতি অ্যাসেট' : 'PQC Ready / Hybrid',
        value: summary
          ? `${summary.sector.pqcReadyOrHybridAssets}/${summary.sector.pqcInventoriedAssets}`
          : null,
        tone: 'default' as const,
        helper: summary
          ? summary.sector.pqcInventoriedAssets === 0
            ? bn
              ? 'অকনফিগার্ড (০/০)'
              : 'Not configured (0/0)'
            : undefined
          : undefined,
      },
      {
        label: bn ? 'যাচাইকৃত ব্যাকআপ ও DR' : 'Verified Backups & DR',
        value: summary
          ? `${summary.resilience.verifiedBackups}/${summary.resilience.totalBackups}`
          : null,
        tone:
          summary && summary.resilience.verifiedBackups > 0
            ? ('nominal' as const)
            : ('default' as const),
        helper: summary
          ? summary.resilience.totalBackups === 0 && summary.resilience.totalRestoreDrills === 0
            ? bn
              ? 'অকনফিগার্ড (০/০ DR)'
              : 'Not configured (0/0 DR)'
            : `${summary.resilience.passedRestoreDrills}/${summary.resilience.totalRestoreDrills} DR`
          : undefined,
      },
    ];
  })();

  return (
    <section
      aria-label={bn ? portal.nameBn : portal.nameEn}
      className="space-y-3"
    >
      {/* Portal Header Strip */}
      <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] gs-card-elevated px-4 py-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-9 w-9 rounded-md border border-[var(--border-strong)] bg-[var(--accent-subtle)] text-[var(--accent-primary)] flex items-center justify-center shrink-0 mt-0.5">
              <PortalIcon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-[var(--gs-text-primary)]">
                  {bn ? portal.nameBn : portal.nameEn}
                </h1>
                {activeModule && (
                  <>
                    <span aria-hidden="true" className="text-[var(--gs-text-muted)]">/</span>
                    <span className="text-xs font-semibold text-[var(--accent-primary)]">
                      {bn ? activeModule.labelBn : activeModule.labelEn}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[var(--gs-text-secondary)]">
                {activeModule ? (bn ? activeModule.summaryBn : activeModule.summaryEn) : bn ? portal.missionBn : portal.missionEn}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--gs-text-muted)] shrink-0">
            <span className="font-mono truncate max-w-[200px]" title={tenantName}>
              {tenantName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {lastSynced
                ? `${bn ? 'সর্বশেষ সিঙ্ক:' : 'Synced:'} ${lastSynced}`
                : summaryError
                  ? bn
                    ? 'সিঙ্ক ত্রুটি'
                    : 'Sync unavailable'
                  : bn
                    ? 'টেলিমেট্রি অপেক্ষমাণ'
                    : 'Awaiting telemetry'}
            </span>
            <button
              type="button"
              onClick={onRefreshSummary}
              disabled={summaryLoading || !tenantId}
              aria-label={bn ? 'পোর্টাল সারাংশ রিফ্রেশ করুন' : 'Refresh portal summary'}
              className="inline-flex items-center gap-1 rounded border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-2 py-1 text-[11px] font-medium text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3 w-3 ${summaryLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{bn ? 'সিঙ্ক' : 'Sync'}</span>
            </button>
          </div>
        </div>

        {/* Portal Sub-Navigation Strip — Only shown when user has >1 authorized sub-module */}
        {quickTabs.length > 1 && (
          <div
            role="tablist"
            aria-label={bn ? 'পোর্টাল উপ-মডিউল' : 'Portal sub-modules'}
            className="mt-3 pt-2.5 border-t border-[var(--gs-border)] flex items-center gap-1 overflow-x-auto"
          >
            {quickTabs.map((tab, idx) => {
              const active = tab.id === activeSection;
              const anyActive = quickTabs.some((t) => t.id === activeSection);
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  role="tab"
                  aria-selected={active}
                  tabIndex={active || (!anyActive && idx === 0) ? 0 : -1}
                  type="button"
                  onClick={() => onSelectSection(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                      : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-secondary)]'
                  }`}
                >
                  {bn ? tab.labelBn : tab.labelEn}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-2.5 right-2.5 bottom-0 h-0.5 bg-[var(--accent-primary)] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Real-Data KPI Strip (Zero Fabricated Telemetry) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((tile) => (
          <MetricTile
            key={tile.label}
            label={tile.label}
            value={tile.value}
            sourceLabel={sourceTag}
            unavailableLabel={unavailableText}
            tone={tile.tone}
            helper={tile.helper}
          />
        ))}
      </div>

      {/* Clear Workflow Guidance per Portal */}
      <WorkflowGuidanceBanner
        collapsible
        defaultExpanded={false}
        title={
          portal.id === 'soc'
            ? bn
              ? 'SOC অপারেশন ওয়ার্কফ্লো'
              : 'SOC Operations Workflow'
            : portal.id === 'forensics'
              ? bn
                ? 'ডিজিটাল ফরেনসিক ও চেইন-অব-কাস্টডি ওয়ার্কফ্লো'
                : 'Digital Forensics & Chain-of-Custody Workflow'
              : portal.id === 'rules'
                ? bn
                  ? 'ডিটেকশন ইঞ্জিনিয়ারিং ওয়ার্কফ্লো'
                  : 'Detection Engineering Workflow'
                : bn
                  ? 'এক্সিকিউটিভ গভর্নেন্স ও অনুমোদন ওয়ার্কফ্লো'
                  : 'Executive Governance & Oversight Workflow'
        }
        description={bn ? portal.missionBn : portal.missionEn}
        steps={
          portal.id === 'soc'
            ? bn
              ? ['টেন্যান্ট ও কানেক্টর যাচাই', 'OCSF ইভেন্ট ও অ্যালার্ট ট্রায়াজ', 'ইনসিডেন্ট ও SOAR অনুমোদন']
              : ['Select Tenant & Connectors', 'Triage OCSF Events & Alerts', 'Escalate Incident / SOAR']
            : portal.id === 'forensics'
              ? bn
                ? ['কেস নির্বাচন ও আর্টিফ্যাক্ট সিলিং', 'SHA-256 হ্যাশ ও WORM যাচাই', 'হিউম্যান সাইন-অফ ও ডসিয়ার']
                : ['Open Case & Seal Evidence', 'Verify SHA-256 & WORM Chain', 'Analyst Sign-off & Dossier']
              : portal.id === 'rules'
                ? bn
                  ? ['ড্রাফট Sigma রুল তৈরি', 'পজিটিভ/নেগেটিভ ফিক্সচার টেস্ট', '৪-আইজ স্বাক্ষর ও প্রকাশ']
                  : ['Author Draft Sigma Rule', 'Validate Fixture Tests', '4-Eyes Sign & Publish']
                : bn
                  ? ['CISO ঝুঁকি সূচক পর্যালোচনা', 'RBAC ও কমপ্লায়েন্স যাচাই', 'পাইলট রেডিনেস অনুমোদন']
                  : ['Review CISO Risk KPIs', 'Audit RBAC & Compliance', 'Approve Pilot Readiness']
        }
      />

      {/* Mandatory Human-Governance Notice for AI Forensic Studio & AI Rule Builder */}
      {(portal.id === 'forensics' || portal.id === 'rules') && (
        <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--gs-text-secondary)]">
          <div className="flex items-center gap-2">
            {portal.id === 'forensics' ? (
              <FileCheck2 className="h-3.5 w-3.5 text-[var(--status-success)] shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            )}
            <span>
              {portal.id === 'forensics'
                ? bn
                  ? 'ফরেনসিক গভর্নেন্স: WORM এভিডেন্স ও SHA-256 কাস্টডি অপরিবর্তনীয়; AI অনুমান যাচাইকৃত প্রমাণ থেকে পৃথক এবং মানব অনুমোদন বাধ্যতামূলক।'
                  : 'Forensic Governance: WORM evidence & SHA-256 custody are immutable; AI hypotheses are separated from verified facts and require human sign-off.'
                : bn
                  ? 'ডিটেকশন গভর্নেন্স: AI কেবল ড্রাফট রুল তৈরি করে — ফিক্সচার টেস্ট পাস এবং ৪-আইজ মানব অনুমোদন ছাড়া প্রোডাকশনে প্রকাশ নিষিদ্ধ।'
                  : 'Detection Governance: AI drafts rules only — positive/negative fixture validation and four-eyes human approval are mandatory before publishing.'}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[var(--gs-text-muted)]">
            {portal.id === 'forensics' ? 'WORM · SHA-256' : '4-EYES · SIGNED'}
          </span>
        </div>
      )}
    </section>
  );
};
