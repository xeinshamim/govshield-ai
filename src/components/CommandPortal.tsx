import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  CheckSquare,
  Wallet,
  ShieldAlert,
  Sparkles,
  LogIn,
  LogOut,
  Menu,
  X,
  Cloud,
  CloudOff,
  Shield,
  ArrowLeft,
  Database,
  Server,
  FileCode2,
  Scale,
  Radio,
  Zap,
  Gauge,
  Search,
  Archive,
  Activity,
  Banknote,
  BookOpen,
  Sun,
  Moon,
  Bell,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { WorkspaceProvider, useWorkspace } from '../context/WorkspaceContext';
import { OverviewView } from './OverviewView';
import { PhasesView } from './PhasesView';
import { GatesChecklistView } from './GatesChecklistView';
import { FinanceHiringView } from './FinanceHiringView';
import { RisksView } from './RisksView';
import { ForensicStudioView } from './ForensicStudioView';
import { SovereignAuthGate } from './foundation/SovereignAuthGate';
import { PlatformFoundationPanel } from './foundation/PlatformFoundationPanel';
import { NationalAssetRegistryPanel } from './registry/NationalAssetRegistryPanel';
import { SocCoreSiemPanel } from './siem/SocCoreSiemPanel';
import { DetectionEngineeringPanel } from './detections/DetectionEngineeringPanel';
import { ForensicCustodyPanel } from './forensics/ForensicCustodyPanel';
import { ThreatIntelVulnPanel } from './intel/ThreatIntelVulnPanel';
import { SoarApprovalsPanel } from './soar/SoarApprovalsPanel';
import { SectorModulesPanel } from './sector/SectorModulesPanel';
import { SovereignBackupPanel } from './operations/SovereignBackupPanel';
import { UnifiedPlatformLogsPanel } from './operations/UnifiedPlatformLogsPanel';
import { FinOpsCostPanel } from './operations/FinOpsCostPanel';
import { SecureTeamCommsPanel } from './operations/SecureTeamCommsPanel';
import { RoadmapGovernanceView } from './operations/RoadmapGovernanceView';

type TabKey =
  | 'foundation'
  | 'registry'
  | 'siem'
  | 'detections'
  | 'forensic_custody'
  | 'intel_vuln'
  | 'soar_approvals'
  | 'sector_modules'
  | 'backup'
  | 'logs'
  | 'finops'
  | 'comms'
  | 'roadmap'
  | 'phases'
  | 'risks'
  | 'overview'
  | 'gates'
  | 'finance'
  | 'forensics';

interface CommandPortalProps {
  onReturnToWebsite: (path: string) => void;
}

interface NavItem {
  key: TabKey;
  code: string;
  labelBn: string;
  labelEn: string;
  icon: React.FC<{ className?: string }>;
}

interface NavGroup {
  categoryBn: string;
  categoryEn: string;
  items: NavItem[];
}

const CommandShell: React.FC<CommandPortalProps> = ({ onReturnToWebsite }) => {
  const {
    user,
    authReady,
    syncing,
    language,
    setLanguage,
    handleGoogleSignIn,
    handleSignOut,
    toast,
  } = useWorkspace();

  const bn = language === 'bn';
  const [activeTab, setActiveTab] = useState<TabKey>('foundation');
  const [activePhaseId, setActivePhaseId] = useState<string>('P0');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('govshield_theme_mode');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [sseState, setSseState] = useState<{ status: 'idle' | 'live' | 'offline'; eventCount: number; lastEventAt: string | null }>({
    status: 'idle',
    eventCount: 0,
    lastEventAt: null,
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('govshield_theme_mode', theme);
    } catch {
      // Ignore storage quota/privacy restrictions
    }
  }, [theme]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const pollSseSnapshot = async () => {
      try {
        const res = await authFetch('/api/v1/events/stream?once=true', {
          headers: { Accept: 'text/event-stream' },
        });
        if (!active) return;
        if (res.ok) {
          const text = await res.text();
          const count = text
            .split('\n')
            .filter((line) => line.startsWith('data:')).length;
          setSseState((prev) => ({
            status: 'live',
            eventCount: prev.eventCount + Math.max(count, 1),
            lastEventAt: new Date().toISOString().slice(11, 19),
          }));
        } else {
          setSseState((prev) => ({ ...prev, status: 'offline' }));
        }
      } catch {
        if (active) {
          setSseState((prev) => ({ ...prev, status: 'offline' }));
        }
      }
    };
    void pollSseSnapshot();
    const timer = window.setInterval(() => {
      void pollSseSnapshot();
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navGroups: NavGroup[] = [
    {
      categoryBn: '১. কোর ইঞ্জিনিয়ারিং ও সিকিউরিটি ফেজ (Phase 1–8)',
      categoryEn: '1. Core Engineering Phases (P1–P8)',
      items: [
        { key: 'foundation', code: 'P1', labelBn: 'ফেজ ১ ফাউন্ডেশন ও অডিট', labelEn: 'Phase 1 Foundation', icon: Shield },
        { key: 'registry', code: 'P2', labelBn: 'ফেজ ২ জাতীয় অ্যাসেট রেজিস্ট্রি', labelEn: 'Phase 2 Asset Registry', icon: Database },
        { key: 'siem', code: 'P3', labelBn: 'ফেজ ৩ SOC ও SIEM কোর', labelEn: 'Phase 3 SOC & SIEM Core', icon: Server },
        { key: 'detections', code: 'P4', labelBn: 'ফেজ ৪ ডিটেকশন ও AI স্টুডিও', labelEn: 'Phase 4 Detection Workbench', icon: FileCode2 },
        { key: 'forensic_custody', code: 'P5', labelBn: 'ফেজ ৫ ফরেনসিক ও কাস্টডি', labelEn: 'Phase 5 Forensic Custody', icon: Scale },
        { key: 'intel_vuln', code: 'P6', labelBn: 'ফেজ ৬ থ্রেট ইন্টেল ও CVE', labelEn: 'Phase 6 Intel & Vulns', icon: Radio },
        { key: 'soar_approvals', code: 'P7', labelBn: 'ফেজ ৭ SOAR ও ৪-আইজ অনুমোদন', labelEn: 'Phase 7 SOAR & Approvals', icon: Zap },
        { key: 'sector_modules', code: 'P8', labelBn: 'ফেজ ৮ সেক্টর (CII · OT · PQC)', labelEn: 'Phase 8 Sector Modules', icon: Gauge },
      ],
    },
    {
      categoryBn: '২. সার্বভৌম প্ল্যাটফর্ম অপারেশনস ও এসআরই গভর্নেন্স',
      categoryEn: '2. Platform Operations & SRE Governance',
      items: [
        { key: 'backup', code: 'BACKUP', labelBn: 'ব্যাকআপ ও ডিজাস্টার রিকভারি', labelEn: 'Sovereign Backup & DR', icon: Archive },
        { key: 'logs', code: 'LOGS', labelBn: 'ইউনিফাইড সিস্টেম ও অডিট লগ', labelEn: 'Unified Logs & WORM Ledger', icon: Activity },
        { key: 'finops', code: 'COST', labelBn: 'ইনফ্রা ও ক্লাউড ফিনঅপ্স', labelEn: 'FinOps & Cost Management', icon: Banknote },
        { key: 'comms', code: 'COMMS', labelBn: 'সিকিউর ওয়ার-রুম ও ডিসপ্যাচ', labelEn: 'Situation Room & Team Comms', icon: Radio },
        { key: 'roadmap', code: 'ROADMAP', labelBn: 'রিলিজ রোডম্যাপ ও ডিপ্লয়মেন্ট', labelEn: 'Continuous Release Roadmap', icon: LayoutDashboard },
        { key: 'phases', code: 'ADR', labelBn: 'আর্কিটেকচারাল ডিসিশন ও CAB', labelEn: 'ADR & Change Governance', icon: Layers },
        { key: 'risks', code: 'RISK', labelBn: 'এন্টারপ্রাইজ ঝুঁকি ও কমপ্লায়েন্স', labelEn: 'Enterprise Risk Register', icon: ShieldAlert },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const activeNav = allNavItems.find((n) => n.key === activeTab) ?? allNavItems[0];

  const normalizedFilter = moduleFilter.trim().toLowerCase();
  const filteredGroups = navGroups
    .map((g) => ({
      ...g,
      items: normalizedFilter
        ? g.items.filter(
            (it) =>
              it.labelEn.toLowerCase().includes(normalizedFilter) ||
              it.labelBn.toLowerCase().includes(normalizedFilter) ||
              it.code.toLowerCase().includes(normalizedFilter),
          )
        : g.items,
    }))
    .filter((g) => g.items.length > 0);

  const handleSelectPhaseFromGantt = (phaseId: string) => {
    setActivePhaseId(phaseId);
    setActiveTab('phases');
  };

  const handleNavClick = (key: TabKey) => {
    setActiveTab(key);
    setMobileMenuOpen(false);
  };

  if (!authReady || !user) {
    return (
      <SovereignAuthGate
        portalNameBn="এক্সিকিউশন ও গভর্নেন্স কমান্ড পোর্টাল"
        portalNameEn="Execution & Governance Command Portal"
        trustZone="Z4-Privileged-Management"
        locale={language}
        onToggleLocale={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
        onReturnToWebsite={() => onReturnToWebsite(`/${language}`)}
        authReady={authReady}
      />
    );
  }

  const renderNavList = () => (
    <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
      {filteredGroups.map((group, idx) => (
        <div key={idx} className="space-y-1">
          <div className="px-2 py-1 text-[11px] font-mono text-slate-400 font-semibold border-b border-slate-800/80">
            {bn ? group.categoryBn : group.categoryEn}
          </div>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-[#162033] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                    <span className="truncate">{bn ? item.labelBn : item.labelEn}</span>
                  </span>
                  <span className={`text-[10px] font-mono shrink-0 px-1.5 py-0.5 rounded ${active ? 'text-cyan-300 bg-cyan-950/40' : 'text-slate-500 bg-slate-900/50'}`}>
                    {item.code}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {filteredGroups.length === 0 && (
        <div className="p-4 text-center text-xs text-slate-500">
          {bn ? 'কোনো মডিউল পাওয়া যায়নি' : 'No modules match search'}
        </div>
      )}
    </div>
  );

  return (
    <div
      data-theme={theme}
      className="gs-portal-shell min-h-screen bg-[#0B1120] text-slate-100 flex"
    >
      <a
        href="#command-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-cyan-500 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-950"
      >
        {bn ? 'মূল কন্টেন্টে যান' : 'Skip to main content'}
      </a>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0F172A] border-r border-slate-800">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800">
          <div className="w-8 h-8 rounded-md bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-base font-bold tracking-tight text-slate-100 truncate">
              GovShield AI
            </span>
            <span className="text-[10px] font-mono text-cyan-400 truncate">
              Z4 Command Portal
            </span>
          </div>
        </div>

        <div className="p-3 space-y-2 border-b border-slate-800">
          <button
            type="button"
            onClick={() => onReturnToWebsite(`/${language}`)}
            className="w-full min-h-[38px] flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md bg-[#111827] border border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {bn ? 'কর্পোরেট ওয়েবসাইটে ফিরুন' : 'Back to Corporate Site'}
            </span>
          </button>

          {/* Module Filter Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              aria-label={bn ? 'কমান্ড মডিউল খুঁজুন' : 'Filter command modules'}
              placeholder={bn ? 'মডিউল খুঁজুন...' : 'Filter modules...'}
              className="w-full rounded-md border border-slate-800 bg-[#111827] pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
            {moduleFilter && (
              <button
                type="button"
                onClick={() => setModuleFilter('')}
                aria-label={bn ? 'ফিল্টার মুছুন' : 'Clear search'}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <nav className="flex-1 flex flex-col min-h-0" aria-label="Execution Portal Navigation">
          {renderNavList()}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <Cloud className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {syncing
                    ? bn
                      ? 'ক্লাউড সিঙ্ক হচ্ছে...'
                      : 'Syncing cloud...'
                    : bn
                      ? 'ক্লাউড সিঙ্ক সচল'
                      : 'Cloud Sync Active'}
                </span>
              </div>
              <div className="text-xs text-slate-300 truncate font-mono">{user.displayName || user.email}</div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full min-h-[36px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded bg-[#162033] border border-slate-700 text-slate-200 hover:border-slate-500 cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
              >
                <LogOut className="w-3.5 h-3.5" />
                {bn ? 'সাইন আউট' : 'Sign Out'}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <CloudOff className="w-4 h-4 shrink-0" />
                <span>{bn ? 'প্রিভিউ মোড' : 'Preview Mode'}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {bn
                  ? 'সব ডিভাইসে অগ্রগতি ও AI রিপোর্ট সংরক্ষণ করতে গুগল দিয়ে সাইন ইন করুন।'
                  : 'Sign in with Google to save progress and AI reports across devices.'}
              </p>
              <button
                type="button"
                disabled={!authReady}
                onClick={() => void handleGoogleSignIn()}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
              >
                <LogIn className="w-3.5 h-3.5" />
                {bn ? 'গুগল সাইন ইন' : 'Sign in with Google'}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/75" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0F172A] border-r border-slate-800 flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span className="font-bold text-slate-100">GovShield AI</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={bn ? 'মেনু বন্ধ করুন' : 'Close menu'}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 space-y-2 border-b border-slate-800">
              <button
                type="button"
                onClick={() => onReturnToWebsite(`/${language}`)}
                className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md bg-[#111827] border border-slate-800 text-slate-300"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{bn ? 'কর্পোরেট ওয়েবসাইট' : 'Corporate Website'}</span>
              </button>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  placeholder={bn ? 'মডিউল খুঁজুন...' : 'Filter modules...'}
                  className="w-full rounded-md border border-slate-800 bg-[#111827] pl-8 pr-7 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
            <nav className="flex-1 flex flex-col min-h-0">
              {renderNavList()}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-8 flex items-center justify-between gap-3 sm:gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-label={
                mobileMenuOpen
                  ? bn
                    ? 'মেনু বন্ধ করুন'
                    : 'Close menu'
                  : bn
                    ? 'মেনু খুলুন'
                    : 'Open menu'
              }
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-400 truncate">
              <span className="hidden sm:inline font-medium text-slate-300">
                {bn ? 'কমান্ড ও গভর্নেন্স' : 'Command & Governance'}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-100 truncate">
                {bn ? activeNav.labelBn : activeNav.labelEn}
              </span>
              <span className="hidden md:inline-block font-mono text-[11px] text-cyan-400/80 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-800/40 ml-1">
                {activeNav.code}
              </span>
            </div>
            <div className="hidden xl:flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-950/40 border border-emerald-800/40 text-emerald-300 ml-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              DEFCON 4 · Active
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Live SSE Real-Time Event Feed Indicator */}
            <div
              className={`hidden md:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-mono ${
                sseState.status === 'live'
                  ? 'border-emerald-600/40 bg-emerald-950/30 text-emerald-300'
                  : 'border-slate-800 bg-[#111827] text-slate-400'
              }`}
              title={sseState.lastEventAt ? `Last SSE sync ${sseState.lastEventAt} UTC` : 'SSE Event Stream'}
            >
              <Bell className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>
                {sseState.status === 'live'
                  ? `SSE Live (${sseState.eventCount})`
                  : bn
                    ? 'SSE সংযুক্ত হচ্ছে'
                    : 'SSE Ready'}
              </span>
            </div>

            {/* WCAG 2.2 AA Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-pressed={theme === 'light'}
              aria-label={
                theme === 'dark'
                  ? bn
                    ? 'লাইট থিমে পরিবর্তন করুন'
                    : 'Switch to light theme'
                  : bn
                    ? 'ডার্ক থিমে পরিবর্তন করুন'
                    : 'Switch to dark theme'
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-cyan-500" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {theme === 'dark' ? (bn ? 'লাইট' : 'Light') : bn ? 'ডার্ক' : 'Dark'}
              </span>
            </button>

            {/* Cross-Link: Direct Enterprise SOC Console Access */}
            <a
              href="/console"
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/40 hover:text-cyan-100 hover:border-cyan-400/70 transition-colors whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
            </a>

            {/* Direct User Manual Link */}
            <a
              href="/docs"
              className="hidden xl:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-300 hover:text-cyan-300 hover:border-slate-700 transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
              <span>{bn ? 'ম্যানুয়াল' : 'Manual'}</span>
            </a>

            {/* Return to Corporate Website */}
            <button
              type="button"
              onClick={() => onReturnToWebsite(`/${language}`)}
              className="hidden md:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
              <span>{bn ? 'ওয়েবসাইট' : 'Website'}</span>
            </button>

            {/* Unified Dual-Pill Language Selector */}
            <div
              role="group"
              aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
              className="flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md shrink-0"
            >
              <button
                type="button"
                onClick={() => setLanguage('bn')}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'bn'
                    ? 'bg-[#162033] text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-[#162033] text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        {/* Persistent Z4 Demarcation Bar */}
        <div className="border-b border-slate-800 bg-[#090D1A] px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-2 text-slate-300">
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-cyan-400 font-semibold tracking-wide">Z4-Privileged-Management</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-emerald-400 font-medium">
              {bn ? 'সার্ভার-যাচাইকৃত সেশন' : 'Server-Verified Session'}
            </span>
            {user?.email && (
              <>
                <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
                <span className="text-slate-400 truncate max-w-[200px] sm:max-w-none hidden sm:inline">{user.email}</span>
              </>
            )}
          </div>
          <div className="hidden md:flex items-center gap-2 text-slate-400 text-[11px]">
            <span className="text-slate-300 font-medium">{bn ? 'অখণ্ডতা:' : 'Integrity:'}</span>
            <span>
              {bn
                ? 'WORM অডিট চেইন · ৪-আইজ গভর্নেন্স · এয়ার-গ্যাপ সমতুল্য'
                : 'WORM Audit Ledger · 4-Eyes Governance · Sovereign Air-Gap'}
            </span>
          </div>
        </div>

        {/* 4 Connected Enterprise Portals Quick-Switcher */}
        <nav
          aria-label={bn ? 'সংযুক্ত ৪টি এন্টারপ্রাইজ পোর্টাল' : 'Four Connected Enterprise Portals'}
          className="gs-surface-bar border-b border-slate-800 bg-[#0F172A]/80 px-4 sm:px-8 py-2.5 flex flex-wrap items-center gap-2"
        >
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mr-1">
            {bn ? '৪টি সংযুক্ত পোর্টাল:' : 'Connected Portals:'}
          </span>
          {[
            {
              key: 'siem' as TabKey,
              labelBn: '১. SOC অ্যানালিস্ট কনসোল',
              labelEn: '1. SOC Analyst Console',
            },
            {
              key: 'forensic_custody' as TabKey,
              labelBn: '২. AI ফরেনসিক স্টুডিও',
              labelEn: '2. AI Forensic Studio',
            },
            {
              key: 'detections' as TabKey,
              labelBn: '৩. AI রুল বিল্ডার (Sigma)',
              labelEn: '3. AI Rule Builder (Sigma)',
            },
            {
              key: 'sector_modules' as TabKey,
              labelBn: '৪. এক্সিকিউটিভ CISO ও গভর্নেন্স',
              labelEn: '4. Executive CISO & Governance',
            },
          ].map((portal) => {
            const isCurrent = activeTab === portal.key;
            return (
              <button
                key={portal.key}
                type="button"
                aria-pressed={isCurrent}
                onClick={() => handleNavClick(portal.key)}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200'
                    : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300'
                }`}
              >
                {bn ? portal.labelBn : portal.labelEn}
              </button>
            );
          })}
        </nav>

        <main id="command-main" tabIndex={-1} className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeTab === 'foundation' && <PlatformFoundationPanel locale={language} />}
          {activeTab === 'registry' && <NationalAssetRegistryPanel locale={language} />}
          {activeTab === 'siem' && <SocCoreSiemPanel locale={language} />}
          {activeTab === 'detections' && <DetectionEngineeringPanel locale={language} />}
          {activeTab === 'forensic_custody' && <ForensicCustodyPanel locale={language} />}
          {activeTab === 'intel_vuln' && <ThreatIntelVulnPanel locale={language} />}
          {activeTab === 'soar_approvals' && <SoarApprovalsPanel locale={language} />}
          {activeTab === 'sector_modules' && <SectorModulesPanel locale={language} />}
          {activeTab === 'backup' && <SovereignBackupPanel locale={language} />}
          {activeTab === 'logs' && <UnifiedPlatformLogsPanel locale={language} />}
          {activeTab === 'finops' && <FinOpsCostPanel locale={language} />}
          {activeTab === 'comms' && <SecureTeamCommsPanel locale={language} />}
          {activeTab === 'roadmap' && (
            <RoadmapGovernanceView
              locale={language}
              onNavigateToPhase={(key) => setActiveTab(key as TabKey)}
            />
          )}
          {activeTab === 'phases' && (
            <PhasesView activePhaseId={activePhaseId} onSelectPhase={setActivePhaseId} />
          )}
          {activeTab === 'risks' && <RisksView />}
          {activeTab === 'overview' && (
            <OverviewView onSelectPhase={handleSelectPhaseFromGantt} onNavigate={setActiveTab} />
          )}
          {activeTab === 'gates' && <GatesChecklistView />}
          {activeTab === 'finance' && <FinanceHiringView />}
          {activeTab === 'forensics' && <ForensicStudioView />}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md border text-xs font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'bg-red-950/95 border-red-700 text-red-200'
              : toast.tone === 'info'
                ? 'bg-[#111827] border-slate-700 text-slate-200'
                : 'bg-emerald-950/95 border-emerald-700 text-emerald-200'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export const CommandPortal: React.FC<CommandPortalProps> = (props) => (
  <WorkspaceProvider>
    <CommandShell {...props} />
  </WorkspaceProvider>
);
