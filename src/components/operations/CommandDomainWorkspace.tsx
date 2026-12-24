import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  FileBarChart2,
  Lock,
  Radio,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  CommandOverviewResponse,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import { COMMAND_DOMAIN_SPECS, type PortalId } from '../../shared/portalAccess';
import {
  isCommandModuleAllowed,
  type CommandTabKey,
} from '../../localization/commandPortalCatalog';
import { PlatformAdminWorkspace } from '../console/PlatformAdminWorkspace';
import { FederatedBenchmarkNationalPanel } from './FederatedBenchmarkNationalPanel';

interface CommandDomainWorkspaceProps {
  domainKey: CommandTabKey;
  bn: boolean;
  tenantId: string;
  tenantName: string;
  actorRole: string;
  overview: CommandOverviewResponse | null;
  overviewLoading: boolean;
  overviewError: string | null;
  verifiedSession: VerifiedSessionResponse | null;
  assignedPortals: readonly PortalId[];
  authorizedCommandModules: readonly string[];
  onRefreshOverview: () => void;
  onSelectCommandTab: (tab: CommandTabKey) => void;
  onOpenPortalPath: (path: string) => void;
}

export const CommandDomainWorkspace: React.FC<CommandDomainWorkspaceProps> = ({
  domainKey,
  bn,
  tenantId,
  tenantName,
  actorRole,
  overview,
  overviewLoading,
  overviewError,
  verifiedSession,
  assignedPortals,
  authorizedCommandModules,
  onRefreshOverview,
  onSelectCommandTab,
  onOpenPortalPath,
}) => {
  const m = overview?.metrics;
  const ks = overview?.killSwitchSummary;

  const hasPortal = (portalId: PortalId) => assignedPortals.includes(portalId);

  const renderMetricStrip = () => (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-3.5">
        <div className="text-[11px] font-mono text-[var(--gs-text-muted)]">
          {bn ? 'খোলা অ্যালার্ট / ইনসিডেন্ট' : 'OPEN ALERTS / INCIDENTS'}
        </div>
        <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--gs-text-primary)]">
          {m ? `${m.openAlerts} / ${m.activeIncidents}` : overviewLoading ? '...' : '—'}
        </div>
      </div>
      <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-3.5">
        <div className="text-[11px] font-mono text-[var(--gs-text-muted)]">
          {bn ? 'মুলতুবি অনুমোদন' : 'PENDING APPROVALS'}
        </div>
        <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-500">
          {m ? m.pendingApprovals : overviewLoading ? '...' : '—'}
        </div>
      </div>
      <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-3.5">
        <div className="text-[11px] font-mono text-[var(--gs-text-muted)]">
          {bn ? 'পোর্টাল ডিনায়াল অডিট' : 'PORTAL ACCESS DENIALS'}
        </div>
        <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--gs-text-primary)]">
          {m ? m.recentPortalDenials : overviewLoading ? '...' : '—'}
        </div>
      </div>
      <div className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-3.5">
        <div className="text-[11px] font-mono text-[var(--gs-text-muted)]">
          {bn ? 'AI কিল-সুইচ অবস্থা' : 'AI KILL-SWITCH'}
        </div>
        <div
          className={`mt-1 text-sm font-bold font-mono ${
            ks?.globalDisabled ? 'text-red-500' : 'text-emerald-500'
          }`}
        >
          {ks
            ? ks.globalDisabled
              ? bn
                ? 'সর্বজনীন AI বন্ধ'
                : 'GLOBAL HALTED'
              : ks.externalEgressDisabled
                ? bn
                  ? 'বাহ্যিক ইগ্রেস বন্ধ'
                  : 'EGRESS LOCKED'
                : bn
                  ? 'নিয়ন্ত্রিত সক্রিয়'
                  : 'GOVERNED ACTIVE'
            : overviewLoading
              ? '...'
              : '—'}
        </div>
      </div>
    </div>
  );

  if (domainKey === 'cmd_privileged_approvals') {
    return (
      <div className="space-y-5">
        {renderMetricStrip()}
        <PlatformAdminWorkspace
          tenantId={tenantId}
          tenantName={tenantName}
          actorRole={actorRole}
          bn={bn}
          verifiedSession={verifiedSession}
          onNavigateTab={(tab) => {
            if (hasPortal('executive')) {
              onOpenPortalPath(`/console/${encodeURIComponent(tab)}`);
            }
          }}
        />
      </div>
    );
  }

  const domainCardConfig: Record<
    string,
    {
      icon: React.ComponentType<{ className?: string }>;
      titleEn: string;
      titleBn: string;
      descEn: string;
      descBn: string;
      highlights: Array<{ labelEn: string; labelBn: string; value: string }>;
      commandLinks?: Array<{ tab: CommandTabKey; labelEn: string; labelBn: string }>;
      portalLinks?: Array<{ portal: Exclude<PortalId, 'command'>; path: string; labelEn: string; labelBn: string }>;
    }
  > = {
    cmd_national_overview: {
      icon: Shield,
      titleEn: 'National Cyber Command Overview',
      titleBn: 'জাতীয় সাইবার কমান্ড ওভারভিউ',
      descEn:
        'Consolidated strategic oversight across all 10 national cyber command domains. Operational execution remains owned by authorized SOC, Forensic, Rule Builder, and Executive portals.',
      descBn:
        'জাতীয় সাইবার কমান্ডের ১০টি ডোমেইন জুড়ে সমন্বিত কৌশলগত তদারকি। অপারেশনাল কার্যক্রম অনুমোদিত SOC, ফরেনসিক, রুল বিল্ডার ও এক্সিকিউটিভ পোর্টাল দ্বারা পরিচালিত।',
      highlights: [
        { labelEn: 'Active Policies', labelBn: 'সক্রিয় নীতিমালা', value: String(m?.activePolicies ?? '—') },
        { labelEn: 'Deployed Signed Rules', labelBn: 'স্বাক্ষরিত রুল', value: String(m?.deployedDetections ?? '—') },
        { labelEn: 'Open Forensic Cases', labelBn: 'চলমান ফরেনসিক কেস', value: String(m?.openForensicCases ?? '—') },
        { labelEn: 'Verified Backups', labelBn: 'যাচাইকৃত ব্যাকআপ', value: m ? `${m.backupsVerified}/${m.totalBackups}` : '—' },
      ],
      commandLinks: [
        { tab: 'cmd_privileged_approvals', labelEn: 'Portal & Privileged Approvals', labelBn: 'পোর্টাল ও প্রিভিলেজড অনুমোদন' },
        { tab: 'logs', labelEn: 'WORM Audit Ledger', labelBn: 'WORM অডিট লেজার' },
        { tab: 'backup', labelEn: 'Sovereign DR Vault', labelBn: 'সোভেরেইন DR ভল্ট' },
      ],
      portalLinks: [
        { portal: 'soc', path: '/console/soc_siem', labelEn: 'Open SOC Analyst Console', labelBn: 'SOC কনসোল খুলুন' },
        { portal: 'forensics', path: '/console/forensic_custody', labelEn: 'Open Forensic Studio', labelBn: 'ফরেনসিক স্টুডিও খুলুন' },
      ],
    },
    cmd_agency_coordination: {
      icon: Radio,
      titleEn: 'Multi-Agency Coordination Center',
      titleBn: 'বহু-সংস্থা সমন্বয় কেন্দ্র',
      descEn:
        'Monitor cross-agency isolation boundaries, tactical directives, and active coordination bulletins for the selected agency scope.',
      descBn:
        'নির্বাচিত সংস্থার জন্য টেন্যান্ট বিচ্ছিন্নতা সীমা, ট্যাকটিক্যাল নির্দেশনা ও সমন্বয় বুলেটিন পর্যবেক্ষণ করুন।',
      highlights: [
        { labelEn: 'Active Agency Scope', labelBn: 'সক্রিয় সংস্থা', value: tenantName || '—' },
        { labelEn: 'Active Bulletins', labelBn: 'সক্রিয় বুলেটিন', value: String(m?.bulletinsCount ?? '—') },
        { labelEn: 'Compliance Profiles Verified', labelBn: 'যাচাইকৃত কমপ্লায়েন্স', value: String(m?.verifiedComplianceProfiles ?? '—') },
        { labelEn: 'Telemetry Status', labelBn: 'টেলিমেট্রি অবস্থা', value: overview?.telemetryStatus ?? '—' },
      ],
      commandLinks: [
        { tab: 'comms', labelEn: 'Situation Room Bulletins', labelBn: 'সিচুয়েশন রুম বুলেটিন' },
        { tab: 'cmd_privileged_approvals', labelEn: 'Manage Agency Portal Access', labelBn: 'সংস্থার পোর্টাল অ্যাক্সেস পরিচালনা' },
      ],
      portalLinks: [
        { portal: 'executive', path: '/console/agency_workspace', labelEn: 'Open Agency Self-Service', labelBn: 'সংস্থা ওয়ার্কস্পেস খুলুন' },
      ],
    },
    cmd_incident_command: {
      icon: ShieldAlert,
      titleEn: 'National Incident Command',
      titleBn: 'জাতীয় ইনসিডেন্ট কমান্ড',
      descEn:
        'Track escalated national incidents and strategic containment coordination without overriding SOC operational alert triage ownership.',
      descBn:
        'জাতীয় পর্যায়ে এস্কেলেটেড ইনসিডেন্ট ও কৌশলগত কন্টেইনমেন্ট সমন্বয় পর্যবেক্ষণ করুন।',
      highlights: [
        { labelEn: 'Active Incidents', labelBn: 'সক্রিয় ইনসিডেন্ট', value: String(m?.activeIncidents ?? '—') },
        { labelEn: 'Open Alerts', labelBn: 'খোলা অ্যালার্ট', value: String(m?.openAlerts ?? '—') },
        { labelEn: 'Open High Risks', labelBn: 'উচ্চ ঝুঁকি', value: String(m?.openHighRisks ?? '—') },
        { labelEn: 'Open Forensic Cases', labelBn: 'ফরেনসিক কেস', value: String(m?.openForensicCases ?? '—') },
      ],
      commandLinks: [
        { tab: 'comms', labelEn: 'Issue Tactical Directive', labelBn: 'ট্যাকটিক্যাল নির্দেশনা পাঠান' },
        { tab: 'logs', labelEn: 'Inspect WORM Chain', labelBn: 'WORM চেইন দেখুন' },
      ],
      portalLinks: [
        { portal: 'soc', path: '/console/alerts', labelEn: 'Open SOC Alerts Triage', labelBn: 'SOC অ্যালার্ট ট্রায়াজ' },
        { portal: 'forensics', path: '/console/forensic_dossier', labelEn: 'Open Forensic Dossiers', labelBn: 'ফরেনসিক ডজিয়ার' },
      ],
    },
    cmd_cii_oversight: {
      icon: Cpu,
      titleEn: 'Critical Information Infrastructure (CII) Oversight',
      titleBn: 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার (CII) তদারকি',
      descEn:
        'Strategic oversight for CII readiness, PQC asset transition posture, and passive-only OT/SCADA safety guarantees.',
      descBn:
        'CII প্রস্তুতি, PQC মাইগ্রেশন অবস্থান এবং প্যাসিভ-অনলি OT/SCADA নিরাপত্তা নিশ্চিতকরণের কৌশলগত তদারকি।',
      highlights: [
        { labelEn: 'PQC Assets Tracked', labelBn: 'ট্র্যাককৃত PQC অ্যাসেট', value: String(m?.pqcAssetsTracked ?? '—') },
        { labelEn: 'Verified Compliance Profiles', labelBn: 'যাচাইকৃত প্রোফাইল', value: String(m?.verifiedComplianceProfiles ?? '—') },
        { labelEn: 'OT Interlock Default', labelBn: 'OT ইন্টারলক মোড', value: 'PASSIVE-ONLY' },
        { labelEn: 'Open High Risks', labelBn: 'উচ্চ ঝুঁকি', value: String(m?.openHighRisks ?? '—') },
      ],
      portalLinks: [
        { portal: 'soc', path: '/console/scada_ics_defense', labelEn: 'Open Passive OT Telemetry (SOC)', labelBn: 'প্যাসিভ OT টেলিমেট্রি (SOC)' },
        { portal: 'soc', path: '/console/pqc_inventory', labelEn: 'Open PQC Inventory (SOC)', labelBn: 'PQC ইনভেন্টরি (SOC)' },
      ],
    },
    cmd_threat_intel: {
      icon: AlertTriangle,
      titleEn: 'National Threat & Risk Intelligence',
      titleBn: 'জাতীয় হুমকি ও ঝুঁকি বুদ্ধিমত্তা',
      descEn:
        'National-level threat summary and risk posture oversight; day-to-day STIX IOC ingestion lives in the SOC Analyst Console.',
      descBn:
        'জাতীয় পর্যায়ের হুমকি সারসংক্ষেপ ও ঝুঁকি অবস্থান তদারকি।',
      highlights: [
        { labelEn: 'Open High Risks', labelBn: 'উচ্চ ঝুঁকি', value: String(m?.openHighRisks ?? '—') },
        { labelEn: 'Open Alerts', labelBn: 'খোলা অ্যালার্ট', value: String(m?.openAlerts ?? '—') },
        { labelEn: 'Deployed Signed Rules', labelBn: 'স্বাক্ষরিত রুল', value: String(m?.deployedDetections ?? '—') },
        { labelEn: 'Active Bulletins', labelBn: 'বুলেটিন', value: String(m?.bulletinsCount ?? '—') },
      ],
      commandLinks: [
        { tab: 'risks', labelEn: 'Open Enterprise Risk Register', labelBn: 'ঝুঁকি রেজিস্টার দেখুন' },
      ],
      portalLinks: [
        { portal: 'soc', path: '/console/intel_vuln', labelEn: 'Open Threat Intel Feeds (SOC)', labelBn: 'থ্রেট ইন্টেল ফিড (SOC)' },
        { portal: 'rules', path: '/console/detection_workbench', labelEn: 'Open Rule Workbench', labelBn: 'রুল ওয়ার্কবেঞ্চ' },
      ],
    },
    cmd_ops_coordination: {
      icon: Activity,
      titleEn: 'National Operations & Response Coordination',
      titleBn: 'জাতীয় অপারেশন ও রেসপন্স সমন্বয়',
      descEn:
        'Track cross-portal operational handoffs, release milestones, and coordination between SOC, Forensics, and Rule Engineering.',
      descBn:
        'SOC, ফরেনসিক ও রুল ইঞ্জিনিয়ারিংয়ের মধ্যে ক্রস-পোর্টাল অপারেশনাল সমন্বয় ট্র্যাক করুন।',
      highlights: [
        { labelEn: 'Pending Approvals', labelBn: 'মুলতুবি অনুমোদন', value: String(m?.pendingApprovals ?? '—') },
        { labelEn: 'Active Incidents', labelBn: 'সক্রিয় ইনসিডেন্ট', value: String(m?.activeIncidents ?? '—') },
        { labelEn: 'Active Policies', labelBn: 'সক্রিয় নীতি', value: String(m?.activePolicies ?? '—') },
        { labelEn: 'Telemetry Status', labelBn: 'টেলিমেট্রি', value: overview?.telemetryStatus ?? '—' },
      ],
      commandLinks: [
        { tab: 'roadmap', labelEn: 'Release & Rollout Roadmap', labelBn: 'রিলিজ ও রোলআউট রোডম্যাপ' },
        { tab: 'comms', labelEn: 'Situation Room Comms', labelBn: 'সিচুয়েশন রুম বার্তা' },
      ],
    },
    cmd_strategic_governance: {
      icon: Lock,
      titleEn: 'Strategic Governance & Policy',
      titleBn: 'কৌশলগত গভর্নেন্স ও নীতি',
      descEn:
        'Govern AI safety kill-switches, security policy versions, architectural decisions (ADRs), and stage gates.',
      descBn:
        'AI সেফটি কিল-সুইচ, নিরাপত্তা নীতি, আর্কিটেকচারাল সিদ্ধান্ত (ADR) ও স্টেজ গেট পরিচালনা করুন।',
      highlights: [
        { labelEn: 'Active Policies', labelBn: 'সক্রিয় নীতি', value: String(m?.activePolicies ?? '—') },
        { labelEn: 'Kill-Switch Config v', labelBn: 'কিল-সুইচ ভার্সন', value: String(ks?.configVersion ?? '—') },
        { labelEn: 'External AI Egress', labelBn: 'বাহ্যিক AI ইগ্রেস', value: ks?.externalEgressDisabled ? 'DISABLED' : 'GOVERNED' },
        { labelEn: 'Verified Compliance', labelBn: 'কমপ্লায়েন্স প্রোফাইল', value: String(m?.verifiedComplianceProfiles ?? '—') },
      ],
      commandLinks: [
        { tab: 'phases', labelEn: 'ADRs & CAB Reviews', labelBn: 'ADR ও CAB রিভিউ' },
        { tab: 'gates', labelEn: 'Stage Gates (G0–G6)', labelBn: 'স্টেজ গেট (G0–G6)' },
        { tab: 'finance', labelEn: 'Programme Budget', labelBn: 'প্রোগ্রাম বাজেট' },
      ],
    },
    cmd_platform_sre: {
      icon: ShieldCheck,
      titleEn: 'Platform Operations & SRE Command',
      titleBn: 'প্ল্যাটফর্ম অপারেশনস ও SRE কমান্ড',
      descEn:
        'Monitor control-plane availability, distributed rate-limiter health, immutable WORM logs, and sovereign backup readiness.',
      descBn:
        'কন্ট্রোল প্লেন অ্যাভেইলেবিলিটি, রেট-লিমিটার স্বাস্থ্য, WORM লগ ও সোভেরেইন ব্যাকআপ প্রস্তুতি পর্যবেক্ষণ করুন।',
      highlights: [
        { labelEn: 'Rate Limiter Status', labelBn: 'রেট লিমিটার', value: overview?.rateLimiterReady ? 'READY' : 'DEGRADED' },
        { labelEn: 'Verified Backups', labelBn: 'যাচাইকৃত ব্যাকআপ', value: m ? `${m.backupsVerified}/${m.totalBackups}` : '—' },
        { labelEn: 'Recent Portal Denials', labelBn: 'পোর্টাল ডিনায়াল', value: String(m?.recentPortalDenials ?? '—') },
        { labelEn: 'Trust Zone', labelBn: 'ট্রাস্ট জোন', value: overview?.trustZone ?? 'Z4-Command' },
      ],
      commandLinks: [
        { tab: 'backup', labelEn: 'Sovereign Backup & DR Vault', labelBn: 'সোভেরেইন ব্যাকআপ ও DR' },
        { tab: 'logs', labelEn: 'Platform WORM Audit Logs', labelBn: 'প্ল্যাটফর্ম WORM অডিট লগ' },
        { tab: 'finops', labelEn: 'FinOps Compute Cost', labelBn: 'FinOps কম্পিউট ব্যয়' },
      ],
    },
    cmd_national_reporting: {
      icon: FileBarChart2,
      titleEn: 'National Reporting & Strategic Analytics',
      titleBn: 'জাতীয় রিপোর্টিং ও কৌশলগত বিশ্লেষণ',
      descEn:
        'Executive national metrics summary combining verified agency compliance, incident load, backup resilience, and access denials.',
      descBn:
        'সংস্থা-স্তরের কমপ্লায়েন্স, ইনসিডেন্ট লোড, ব্যাকআপ স্থিতিস্থাপকতা ও অ্যাক্সেস ডিনায়াল মেট্রিক্সের সমন্বিত জাতীয় রিপোর্ট।',
      highlights: [
        { labelEn: 'Verified Compliance', labelBn: 'যাচাইকৃত কমপ্লায়েন্স', value: String(m?.verifiedComplianceProfiles ?? '—') },
        { labelEn: 'Backups Verified', labelBn: 'ব্যাকআপ যাচাইকৃত', value: m ? `${m.backupsVerified}/${m.totalBackups}` : '—' },
        { labelEn: 'Portal Access Denials', labelBn: 'পোর্টাল ডিনায়াল', value: String(m?.recentPortalDenials ?? '—') },
        { labelEn: 'Correlation ID', labelBn: 'কোরিলেশন আইডি', value: overview?.correlationId?.slice(0, 12) ?? '—' },
      ],
      portalLinks: [
        { portal: 'executive', path: '/console/pilots', labelEn: 'Open Gate G6 Pilot Readiness', labelBn: 'গেট G6 পাইলট প্রস্তুতি' },
        { portal: 'executive', path: '/console/compliance', labelEn: 'Open Compliance & Licensing', labelBn: 'কমপ্লায়েন্স ও লাইসেন্সিং' },
      ],
    },
  };

  const config = domainCardConfig[domainKey] || domainCardConfig.cmd_national_overview;
  const Icon = config.icon;
  const visiblePortalLinks = (config.portalLinks ?? []).filter((link) => hasPortal(link.portal));
  const visibleCommandLinks = (config.commandLinks ?? []).filter((link) =>
    isCommandModuleAllowed(link.tab, authorizedCommandModules),
  );
  const visibleDomainSpecs = COMMAND_DOMAIN_SPECS.filter((d) =>
    isCommandModuleAllowed(d.defaultModuleKey, authorizedCommandModules),
  );

  return (
    <div className="space-y-5">
      {overviewError && (
        <div
          role="alert"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-[var(--gs-text-primary)] flex items-center justify-between gap-3"
        >
          <span>{overviewError}</span>
          <button
            type="button"
            onClick={onRefreshOverview}
            className="rounded border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2.5 py-1 text-xs font-medium cursor-pointer"
          >
            {bn ? 'পুনরায় চেষ্টা করুন' : 'Retry'}
          </button>
        </div>
      )}

      {!overview && !overviewLoading && !overviewError && (
        <div
          role="status"
          className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-4 py-3 text-xs text-[var(--gs-text-secondary)] flex items-center justify-between gap-3"
        >
          <span>
            {bn
              ? 'কমান্ড ওভারভিউ টেলিমেট্রি বর্তমানে অনুপলব্ধ — কোনো ডেমো বা অনুমানকৃত সংখ্যা দেখানো হচ্ছে না।'
              : 'Live command overview telemetry is currently unavailable. No fabricated or demo metrics are displayed.'}
          </span>
          <button
            type="button"
            onClick={onRefreshOverview}
            className="rounded border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-2.5 py-1 text-xs font-medium cursor-pointer shrink-0"
          >
            {bn ? 'পুনরায় চেষ্টা করুন' : 'Retry'}
          </button>
        </div>
      )}

      {renderMetricStrip()}

      <section className="rounded-xl border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg border border-[var(--gs-border-strong)] bg-[var(--accent-subtle)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--gs-text-primary)]">
              {bn ? config.titleBn : config.titleEn}
            </h2>
            <p className="text-xs text-[var(--gs-text-secondary)] leading-relaxed max-w-3xl">
              {bn ? config.descBn : config.descEn}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {config.highlights.map((item) => (
            <div
              key={item.labelEn}
              className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-3.5 py-2.5"
            >
              <div className="text-[11px] text-[var(--gs-text-muted)]">
                {bn ? item.labelBn : item.labelEn}
              </div>
              <div className="mt-1 text-sm font-semibold font-mono text-[var(--gs-text-primary)] truncate">
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {(visibleCommandLinks.length > 0 || visiblePortalLinks.length > 0) && (
          <div className="pt-2 border-t border-[var(--gs-border)] flex flex-wrap items-center gap-2">
            {visibleCommandLinks.map((link) => (
              <button
                key={link.tab}
                type="button"
                onClick={() => onSelectCommandTab(link.tab)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--gs-border-strong)] bg-[var(--gs-bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{bn ? link.labelBn : link.labelEn}</span>
              </button>
            ))}
            {visiblePortalLinks.map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onOpenPortalPath(link.path);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20"
              >
                <span>{bn ? link.labelBn : link.labelEn}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </section>

      {domainKey === 'cmd_national_overview' && visibleDomainSpecs.length > 0 && (
        <section className="rounded-xl border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--gs-text-primary)]">
              {bn ? 'অনুমোদিত জাতীয় কমান্ড ডোমেইনসমূহ' : 'Authorized National Command Domains'}
            </h3>
            <span className="text-[11px] font-mono text-[var(--gs-text-muted)]">
              {visibleDomainSpecs.length}/{COMMAND_DOMAIN_SPECS.length} {bn ? 'নির্ধারিত' : 'assigned'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {visibleDomainSpecs.map((d) => {
              const domainNum = COMMAND_DOMAIN_SPECS.findIndex((spec) => spec.id === d.id) + 1;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectCommandTab(d.defaultModuleKey as CommandTabKey)}
                  className="rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] p-3 text-left hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  <div className="text-[10px] font-mono text-[var(--accent-primary)]">
                    DOMAIN {String(domainNum).padStart(2, '0')}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[var(--gs-text-primary)] line-clamp-2">
                    {bn ? d.titleBn : d.titleEn}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
      {(domainKey === 'cmd_national_reporting' || domainKey === 'cmd_national_overview') && (
        <FederatedBenchmarkNationalPanel bn={bn} />
      )}
    </div>
  );
};
