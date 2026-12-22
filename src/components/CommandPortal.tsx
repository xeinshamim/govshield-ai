import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowLeft,
  Banknote,
  Bell,
  BookOpen,
  CheckSquare,
  Cloud,
  CloudOff,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  Gauge,
  LayoutDashboard,
  Layers,
  LogIn,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  Radio,
  RefreshCw,
  Scale,
  Search,
  Server,
  Shield,
  ShieldAlert,
  Sparkles,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { auth, authFetch, requireVerifiedAuthUid } from '../lib/firebase';
import {
  DEFAULT_PILOT_TENANT_ID,
  fetchVerifiedSession,
  listAccessibleTenants,
  TenantRecord,
  VerifiedSessionResponse,
} from '../lib/foundationStore';
import { ExecutivePlatformSummary, fetchExecutiveSummary } from '../lib/sectorStore';
import { WorkspaceProvider, useWorkspace } from '../context/WorkspaceContext';
import {
  COMMAND_NAV_GROUPS,
  COMMAND_PORTAL_MODULES,
  COMMAND_THEME_STORAGE_KEY,
  CommandTabKey,
  resolveCommandInitialTab,
} from '../localization/commandPortalCatalog';
import { ConfirmationDialog, ThemeModeSegmentedControl } from './ui/PlatformPrimitives';
import { GovShieldMark } from './ui/GovShieldMark';
import { useTheme, type ThemePreference } from '../context/ThemeContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { CommandExecutiveHeader } from './operations/CommandExecutiveHeader';
import { OverviewView } from './OverviewView';
import { PhasesView } from './PhasesView';
import { GatesChecklistView } from './GatesChecklistView';
const FinanceHiringView = lazy(() =>
  import('./FinanceHiringView').then((m) => ({ default: m.FinanceHiringView })),
);
import { RisksView } from './RisksView';
import { ForensicStudioView } from './ForensicStudioView';
import { SovereignAuthGate } from './foundation/SovereignAuthGate';
const PlatformFoundationPanel = lazy(() =>
  import('./foundation/PlatformFoundationPanel').then((m) => ({ default: m.PlatformFoundationPanel })),
);
const NationalAssetRegistryPanel = lazy(() =>
  import('./registry/NationalAssetRegistryPanel').then((m) => ({ default: m.NationalAssetRegistryPanel })),
);
const SocCoreSiemPanel = lazy(() =>
  import('./siem/SocCoreSiemPanel').then((m) => ({ default: m.SocCoreSiemPanel })),
);
const DetectionEngineeringPanel = lazy(() =>
  import('./detections/DetectionEngineeringPanel').then((m) => ({ default: m.DetectionEngineeringPanel })),
);
const ForensicCustodyPanel = lazy(() =>
  import('./forensics/ForensicCustodyPanel').then((m) => ({ default: m.ForensicCustodyPanel })),
);
const ThreatIntelVulnPanel = lazy(() =>
  import('./intel/ThreatIntelVulnPanel').then((m) => ({ default: m.ThreatIntelVulnPanel })),
);
const SoarApprovalsPanel = lazy(() =>
  import('./soar/SoarApprovalsPanel').then((m) => ({ default: m.SoarApprovalsPanel })),
);
const SectorModulesPanel = lazy(() =>
  import('./sector/SectorModulesPanel').then((m) => ({ default: m.SectorModulesPanel })),
);
const SovereignBackupPanel = lazy(() =>
  import('./operations/SovereignBackupPanel').then((m) => ({ default: m.SovereignBackupPanel })),
);
const UnifiedPlatformLogsPanel = lazy(() =>
  import('./operations/UnifiedPlatformLogsPanel').then((m) => ({ default: m.UnifiedPlatformLogsPanel })),
);
const FinOpsCostPanel = lazy(() =>
  import('./operations/FinOpsCostPanel').then((m) => ({ default: m.FinOpsCostPanel })),
);
const SecureTeamCommsPanel = lazy(() =>
  import('./operations/SecureTeamCommsPanel').then((m) => ({ default: m.SecureTeamCommsPanel })),
);
const RoadmapGovernanceView = lazy(() =>
  import('./operations/RoadmapGovernanceView').then((m) => ({ default: m.RoadmapGovernanceView })),
);

export type TabKey = CommandTabKey;

interface CommandPortalProps {
  onReturnToWebsite: (path: string) => void;
  initialSubpath?: string;
}

const COMMAND_ICONS: Record<TabKey, React.FC<{ className?: string }>> = {
  overview: LayoutDashboard,
  soar_approvals: Zap,
  risks: ShieldAlert,
  gates: CheckSquare,
  finance: Wallet,
  backup: Archive,
  logs: Activity,
  finops: Banknote,
  comms: Radio,
  roadmap: LayoutDashboard,
  phases: Layers,
  forensics: Sparkles,
  foundation: Shield,
  registry: Database,
  siem: Server,
  detections: FileCode2,
  forensic_custody: Scale,
  intel_vuln: Radio,
  sector_modules: Gauge,
};

function readSystemCommandTheme(): 'dark' | 'light' {
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'dark';
  }
}

function readCommandTheme(): ThemePreference {
  try {
    const canonical = window.localStorage.getItem('govshield_theme_mode');
    if (canonical === 'light' || canonical === 'dark' || canonical === 'system') return canonical;
    const dedicated = window.localStorage.getItem(COMMAND_THEME_STORAGE_KEY);
    if (dedicated === 'light' || dedicated === 'dark' || dedicated === 'system') return dedicated;
    return 'dark';
  } catch {
    return 'dark';
  }
}

const CommandShell: React.FC<CommandPortalProps> = ({
  onReturnToWebsite,
  initialSubpath,
}) => {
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
  const [activeTab, setActiveTab] = useState<TabKey>(() =>
    resolveCommandInitialTab(initialSubpath),
  );
  const [activePhaseId, setActivePhaseId] = useState<string>('P0');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('');
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const mobileDrawerRef = useFocusTrap<HTMLElement>(mobileMenuOpen, () => setMobileMenuOpen(false));

  useEffect(() => {
    document.documentElement.dataset.privacyMode = privacyMode ? 'true' : 'false';
    return () => {
      document.documentElement.dataset.privacyMode = 'false';
    };
  }, [privacyMode]);

  const { setPreference: syncGlobalThemePreference } = useTheme();
  // Command Portal preserves its own dedicated persisted theme preference (Light / Dark / System)
  const [commandThemePref, setCommandThemePref] = useState<ThemePreference>(readCommandTheme);
  const [systemTheme, setSystemTheme] = useState<'dark' | 'light'>(readSystemCommandTheme);
  const commandTheme: 'dark' | 'light' =
    commandThemePref === 'system' ? systemTheme : commandThemePref;

  const handleCommandThemeChange = useCallback(
    (next: ThemePreference) => {
      setCommandThemePref(next);
      syncGlobalThemePreference(next);
    },
    [syncGlobalThemePreference],
  );

  const handlePortalLinkClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setMobileMenuOpen(false);
      onReturnToWebsite(path);
    },
    [onReturnToWebsite],
  );

  // Server-verified Z4 session, accessible agencies, and real executive summary telemetry
  const [verifiedSession, setVerifiedSession] = useState<VerifiedSessionResponse | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [loadingTenants, setLoadingTenants] = useState(false);
  const [executiveSummary, setExecutiveSummary] = useState<ExecutivePlatformSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [sseState, setSseState] = useState<{
    status: 'idle' | 'live' | 'offline';
    healthStatus: 'checking' | 'online' | 'degraded' | 'offline';
    eventCount: number;
    lastEventAt: string | null;
  }>({
    status: 'idle',
    healthStatus: 'checking',
    eventCount: 0,
    lastEventAt: null,
  });

  const authEpochRef = useRef(0);

  useEffect(() => {
    if (initialSubpath) {
      setActiveTab(resolveCommandInitialTab(initialSubpath));
    }
  }, [initialSubpath]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    media.addEventListener('change', onMediaChange);
    return () => media.removeEventListener('change', onMediaChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = commandTheme;
    root.classList.toggle('dark', commandTheme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', commandTheme === 'dark' ? '#080C14' : '#F8FAFC');
    }
    try {
      window.localStorage.setItem('govshield_theme_mode', commandThemePref);
      window.localStorage.setItem(COMMAND_THEME_STORAGE_KEY, commandThemePref);
    } catch {
      // Ignore storage quota/privacy restrictions
    }
  }, [commandTheme, commandThemePref]);

  const loadTenants = useCallback(async (isAdmin: boolean, expectedEpoch?: number) => {
    const uid = await requireVerifiedAuthUid();
    if (!uid) {
      setTenants([]);
      setSelectedTenantId('');
      setLoadingTenants(false);
      return;
    }
    setLoadingTenants(true);
    try {
      const list = await listAccessibleTenants(isAdmin);
      if (expectedEpoch !== undefined && expectedEpoch !== authEpochRef.current) return;
      if (!auth.currentUser?.uid) return;
      setTenants(list);
      setSelectedTenantId((prev) => {
        if (prev && list.some((t) => t.tenantId === prev)) return prev;
        const pilot = list.find((t) => t.tenantId === DEFAULT_PILOT_TENANT_ID);
        return pilot ? pilot.tenantId : list[0]?.tenantId || '';
      });
    } catch {
      if (expectedEpoch === undefined || expectedEpoch === authEpochRef.current) {
        setTenants([]);
      }
    } finally {
      if (expectedEpoch === undefined || expectedEpoch === authEpochRef.current) {
        setLoadingTenants(false);
      }
    }
  }, []);

  // Verify Z4 session server-side via /api/v1/me whenever Firebase user changes
  useEffect(() => {
    let active = true;
    const epoch = ++authEpochRef.current;

    if (!user || !user.emailVerified) {
      setVerifiedSession(null);
      setSessionError(null);
      setTenants([]);
      setSelectedTenantId('');
      setExecutiveSummary(null);
      return;
    }

    void fetchVerifiedSession()
      .then((sess) => {
        if (!active || epoch !== authEpochRef.current) return;
        setVerifiedSession(sess);
        setSessionError(null);
        void loadTenants(Boolean(sess.identity.isPlatformAdmin), epoch);
      })
      .catch((err) => {
        if (!active || epoch !== authEpochRef.current) return;
        setVerifiedSession(null);
        setSessionError(err instanceof Error ? err.message : 'Session verification failed');
      });

    return () => {
      active = false;
    };
  }, [user, loadTenants]);

  // Real backend health + SSE snapshot probe
  useEffect(() => {
    if (!user) return;
    let active = true;
    const pollHealthAndSse = async () => {
      try {
        const [healthRes, sseRes] = await Promise.all([
          fetch('/api/health', { headers: { Accept: 'application/json' } }).catch(() => null),
          authFetch('/api/v1/events/stream?once=true', {
            headers: { Accept: 'text/event-stream' },
          }).catch(() => null),
        ]);
        if (!active) return;

        let nextHealth: 'online' | 'degraded' | 'offline' = 'offline';
        if (healthRes && healthRes.ok) {
          const body = (await healthRes.json().catch(() => ({}))) as { status?: string };
          nextHealth = body.status === 'degraded' ? 'degraded' : 'online';
        }

        if (sseRes && sseRes.ok) {
          const text = await sseRes.text();
          const count = text.split('\n').filter((line) => line.startsWith('data:')).length;
          setSseState((prev) => ({
            status: 'live',
            healthStatus: nextHealth,
            eventCount: prev.eventCount + Math.max(count, 1),
            lastEventAt: new Date().toISOString().slice(11, 19),
          }));
        } else {
          setSseState((prev) => ({
            ...prev,
            status: 'offline',
            healthStatus: nextHealth,
          }));
        }
      } catch {
        if (active) {
          setSseState((prev) => ({ ...prev, status: 'offline', healthStatus: 'offline' }));
        }
      }
    };
    void pollHealthAndSse();
    const timer = window.setInterval(() => {
      void pollHealthAndSse();
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  const refreshSummary = useCallback(async () => {
    if (!user || !selectedTenantId) {
      setExecutiveSummary(null);
      setSummaryError(null);
      return;
    }
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const data = await fetchExecutiveSummary(selectedTenantId);
      setExecutiveSummary(data);
    } catch (err) {
      setExecutiveSummary(null);
      setSummaryError(err instanceof Error ? err.message : 'Telemetry unavailable');
    } finally {
      setSummaryLoading(false);
    }
  }, [user, selectedTenantId]);

  useEffect(() => {
    void refreshSummary();
  }, [refreshSummary]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeModule = useMemo(
    () =>
      COMMAND_PORTAL_MODULES.find((m) => m.key === activeTab) ||
      COMMAND_PORTAL_MODULES[0],
    [activeTab],
  );

  const activeTenantRecord = useMemo(
    () => tenants.find((t) => t.tenantId === selectedTenantId) || null,
    [tenants, selectedTenantId],
  );

  const activeTenantName = activeTenantRecord
    ? bn && activeTenantRecord.nameBn
      ? activeTenantRecord.nameBn
      : activeTenantRecord.nameEn
    : selectedTenantId || (bn ? 'কোনো সংস্থা নির্বাচিত নয়' : 'No Agency Selected');

  const isPlatformAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);

  const filteredGroups = useMemo(() => {
    const q = moduleFilter.trim().toLowerCase();
    return COMMAND_NAV_GROUPS.map((group) => ({
      group,
      items: COMMAND_PORTAL_MODULES.filter((item) => {
        if (item.groupId !== group.id) return false;
        if (!q) return true;
        return (
          item.labelEn.toLowerCase().includes(q) ||
          item.labelBn.toLowerCase().includes(q) ||
          item.summaryEn.toLowerCase().includes(q) ||
          item.summaryBn.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.keywords.some((k) => k.toLowerCase().includes(q))
        );
      }),
    })).filter((g) => g.items.length > 0);
  }, [moduleFilter]);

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
        portalNameBn="এক্সিকিউশন ও গভর্নেন্স কমান্ড পোর্টাল (Z4)"
        portalNameEn="Execution & Governance Command Portal (Z4)"
        trustZone="Z4-Privileged-Management"
        locale={language}
        onToggleLocale={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
        onReturnToWebsite={() => onReturnToWebsite(`/${language}`)}
        authReady={authReady}
      />
    );
  }

  const renderNavList = (isCollapsedRail: boolean) => (
    <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
      {filteredGroups.map(({ group, items }) => (
        <div key={group.id} className="space-y-1">
          {!isCollapsedRail && (
            <div className="px-2 py-1 text-[11px] font-semibold text-[var(--gs-text-muted)] border-b border-[var(--gs-border)] flex items-center justify-between">
              <span className="truncate">{bn ? group.titleBn : group.titleEn}</span>
              <span className="font-mono text-[10px] tabular-nums">{items.length}</span>
            </div>
          )}
          <div className="space-y-0.5">
            {items.map((item) => {
              const Icon = COMMAND_ICONS[item.key] || Shield;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={bn ? item.labelBn : item.labelEn}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleNavClick(item.key)}
                  className={`relative w-full min-h-[40px] flex items-center ${
                    isCollapsedRail ? 'justify-center px-2' : 'justify-between px-2.5'
                  } gap-2 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                      : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--gs-text-muted)]'
                      }`}
                      aria-hidden="true"
                    />
                    {!isCollapsedRail && (
                      <span className="truncate">{bn ? item.labelBn : item.labelEn}</span>
                    )}
                  </span>
                  {!isCollapsedRail && (
                    <span
                      className={`text-[10px] font-mono shrink-0 ${
                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--gs-text-muted)]'
                      }`}
                    >
                      {item.code}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[var(--accent-primary)]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {filteredGroups.length === 0 && !isCollapsedRail && (
        <div className="p-4 text-center text-xs text-[var(--gs-text-muted)]">
          {bn ? 'কোনো কমান্ড মডিউল পাওয়া যায়নি' : 'No command modules match search'}
        </div>
      )}
    </div>
  );

  return (
    <div
      data-theme={commandTheme}
      className="gs-portal-shell min-h-dvh bg-[var(--gs-bg-canvas)] text-[var(--gs-text-primary)] flex font-sans"
    >
      <a href="#command-main" className="gs-skip-link">
        {bn ? 'মূল কমান্ড ওয়ার্কস্পেসে যান' : 'Skip to command workspace'}
      </a>

      {/* Tablet Icon Rail (md: 768px–1023px) */}
      <aside
        aria-label={bn ? 'ট্যাবলেট কমান্ড রেল' : 'Tablet command navigation rail'}
        className="hidden md:flex lg:hidden md:flex-col md:fixed md:inset-y-0 md:w-16 bg-[var(--gs-bg-secondary)] border-r border-[var(--gs-border)]"
      >
        <div className="h-14 flex items-center justify-center border-b border-[var(--gs-border)]">
          <GovShieldMark size={28} className="shrink-0" />
        </div>
        <nav className="flex-1 flex flex-col min-h-0" aria-label="Z4 Tablet Rail Navigation">
          {renderNavList(true)}
        </nav>
      </aside>

      {/* Dedicated Z4 Command Portal Desktop Sidebar (lg+: 1024px+) */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-[var(--gs-bg-secondary)] border-r border-[var(--gs-border)] transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-16' : 'lg:w-64'
        }`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between gap-2 border-b border-[var(--gs-border)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <GovShieldMark size={28} className="shrink-0" />
            {!sidebarCollapsed && (
              <div className="flex flex-col min-w-0 leading-tight">
                <span className="text-sm font-bold tracking-tight text-[var(--gs-text-primary)] truncate">
                  GovShield Command
                </span>
                <span className="text-[10px] font-mono text-[var(--accent-primary)] truncate">
                  Z4 Privileged Portal
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((p) => !p)}
            aria-label={
              sidebarCollapsed
                ? bn
                  ? 'সাইডবার প্রসারিত করুন'
                  : 'Expand sidebar'
                : bn
                  ? 'সাইডবার সংকুচিত করুন'
                  : 'Collapse sidebar'
            }
            className="hidden lg:inline-flex min-h-[30px] min-w-[30px] items-center justify-center rounded-md text-[var(--gs-text-muted)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)] cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {!sidebarCollapsed && (
          <div className="p-3 space-y-2 border-b border-[var(--gs-border)]">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[var(--gs-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                aria-label={bn ? '১৯টি কমান্ড মডিউল খুঁজুন' : 'Filter 19 command modules'}
                placeholder={bn ? '১৯টি কমান্ড মডিউল খুঁজুন...' : 'Filter 19 command modules...'}
                className="w-full min-h-[34px] rounded-md border border-[var(--gs-border-strong)] bg-[var(--gs-bg-surface)] pl-8 pr-7 py-1 text-xs text-[var(--gs-text-primary)] placeholder:text-[var(--gs-text-muted)] focus:border-emerald-500 focus:outline-none"
              />
              {moduleFilter && (
                <button
                  type="button"
                  onClick={() => setModuleFilter('')}
                  aria-label={bn ? 'ফিল্টার মুছুন' : 'Clear search'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--gs-text-muted)] hover:text-[var(--gs-text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        <nav className="flex-1 flex flex-col min-h-0" aria-label={bn ? 'Z4 কমান্ড পোর্টাল নেভিগেশন' : 'Z4 Command Portal Navigation'}>
          {renderNavList(sidebarCollapsed)}
        </nav>

        <div className="p-3 border-t border-[var(--gs-border)] space-y-2.5">
          {user ? (
            <div className="space-y-2">
              {!sidebarCollapsed && (
                <>
                  <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                    <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {syncing
                        ? bn
                          ? 'ক্লাউড সিঙ্ক হচ্ছে...'
                          : 'Syncing workspace...'
                        : bn
                          ? 'ক্লাউড ওয়ার্কস্পেস সচল'
                          : 'Workspace Sync Active'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--gs-text-secondary)] truncate font-mono">
                    {user.displayName || user.email}
                  </div>
                </>
              )}
              <button
                type="button"
                onClick={() => setSignOutDialogOpen(true)}
                aria-label={bn ? 'সাইন আউট' : 'Sign Out'}
                className="w-full min-h-[34px] inline-flex items-center justify-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md bg-[var(--gs-bg-surface)] border border-[var(--gs-border)] text-[var(--gs-text-primary)] hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>{bn ? 'সাইন আউট' : 'Sign Out'}</span>}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {!sidebarCollapsed && (
                <div className="flex items-center gap-2 text-xs text-[var(--gs-text-muted)]">
                  <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{bn ? 'অফলাইন প্রিভিউ' : 'Offline Preview'}</span>
                </div>
              )}
              <button
                type="button"
                disabled={!authReady}
                onClick={() => void handleGoogleSignIn()}
                className="w-full min-h-[36px] inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>{bn ? 'গুগল সাইন ইন' : 'Sign in'}</span>}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer (<md) — Focus-Trapped */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[var(--z-drawer)] md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            ref={mobileDrawerRef}
            id="command-mobile-drawer"
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            aria-label={bn ? 'Z4 কমান্ড মোবাইল নেভিগেশন' : 'Z4 Command Mobile Navigation'}
            className="relative z-10 w-72 max-w-[85vw] bg-[var(--gs-bg-secondary)] border-r border-[var(--gs-border)] flex flex-col gs-safe-top gs-safe-bottom focus:outline-none"
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--gs-border)] shrink-0">
              <div className="flex items-center gap-2">
                <GovShieldMark size={24} className="shrink-0" />
                <span className="font-bold text-sm text-[var(--gs-text-primary)]">
                  GovShield Command (Z4)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={bn ? 'মেনু বন্ধ করুন' : 'Close menu'}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 space-y-2 border-b border-[var(--gs-border)] shrink-0">
              <button
                type="button"
                onClick={() => onReturnToWebsite(`/${language}`)}
                className="w-full min-h-[44px] flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--gs-bg-surface)] border border-[var(--gs-border)] text-[var(--gs-text-primary)] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bn ? 'কর্পোরেট ওয়েবসাইট' : 'Corporate Website'}</span>
              </button>
              <a
                href="/console"
                onClick={(e) => handlePortalLinkClick(e, '/console')}
                className="w-full min-h-[44px] flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--gs-bg-surface)] border border-[var(--gs-border)] text-[var(--gs-text-primary)]"
              >
                <Shield className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
              </a>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--gs-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  placeholder={bn ? 'কমান্ড মডিউল খুঁজুন...' : 'Filter command modules...'}
                  className="w-full min-h-[44px] rounded-md border border-[var(--gs-border-strong)] bg-[var(--gs-bg-surface)] pl-8 pr-7 py-2 text-base sm:text-xs text-[var(--gs-text-primary)] placeholder:text-[var(--gs-text-muted)] focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
            <nav className="flex-1 flex flex-col min-h-0" aria-label="Mobile Z4 Command Navigation">
              {renderNavList(false)}
            </nav>
            <div className="sm:hidden border-t border-[var(--gs-border)] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-medium text-[var(--gs-text-secondary)]">
                {bn ? 'থিম মোড' : 'Theme'}
              </span>
              <ThemeModeSegmentedControl
                value={commandThemePref}
                onChange={handleCommandThemeChange}
                bn={bn}
                compact
              />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 md:pl-16 ${
          sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-64'
        }`}
      >
        <header className="sticky top-0 z-[var(--z-header)] min-h-14 bg-[var(--gs-bg-secondary)]/95 backdrop-blur-md border-b border-[var(--gs-border)] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 gs-safe-top">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="command-mobile-drawer"
              aria-label={bn ? 'কমান্ড মেনু খুলুন' : 'Open command menu'}
              className="md:hidden min-h-[44px] min-w-[44px] -ml-1 inline-flex items-center justify-center rounded-md text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
              <span className="hidden sm:inline font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                Z4 Command
              </span>
              <span className="hidden sm:inline text-[var(--gs-text-muted)]" aria-hidden="true">/</span>
              <span className="font-semibold text-[var(--gs-text-primary)] truncate">
                {bn ? activeModule.labelBn : activeModule.labelEn}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Agency / Tenant Context Selector */}
            <div className="hidden lg:flex items-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2.5 py-1 text-xs">
              <select
                aria-label={bn ? 'সক্রিয় সংস্থা নির্বাচন করুন' : 'Select active agency'}
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="bg-transparent text-xs font-medium text-[var(--gs-text-primary)] focus:outline-none max-w-[160px]"
              >
                {tenants.length === 0 ? (
                  <option value="">{bn ? 'সংস্থা নেই' : 'No Agencies'}</option>
                ) : (
                  tenants.map((t) => (
                    <option key={t.tenantId} value={t.tenantId}>
                      {bn && t.nameBn ? t.nameBn : t.nameEn || t.tenantId}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={() => void loadTenants(isPlatformAdmin)}
                aria-label={bn ? 'সংস্থা তালিকা রিফ্রেশ করুন' : 'Refresh agencies'}
                className="p-0.5 text-[var(--gs-text-muted)] hover:text-emerald-500 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingTenants ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* 1. Privacy Mode (Blur PII) */}
            <button
              type="button"
              onClick={() => setPrivacyMode((prev) => !prev)}
              aria-pressed={privacyMode}
              aria-label={
                privacyMode
                  ? bn
                    ? 'প্রাইভেসি মোড বন্ধ করুন (PII দেখান)'
                    : 'Disable Privacy Mode (show PII)'
                  : bn
                    ? 'প্রাইভেসি মোড চালু করুন (PII ব্লার করুন)'
                    : 'Enable Privacy Mode (blur PII)'
              }
              title={privacyMode ? (bn ? 'PII ব্লার সক্রিয়' : 'PII blur active') : bn ? 'প্রাইভেসি মোড' : 'Privacy mode'}
              className={`gs-no-print hidden md:inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border transition-colors shrink-0 cursor-pointer ${
                privacyMode
                  ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                  : 'border-[var(--gs-border)] bg-[var(--gs-bg-surface)] text-[var(--gs-text-secondary)] hover:border-emerald-500 hover:text-[var(--gs-text-primary)]'
              }`}
            >
              {privacyMode ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>

            {/* 2. Environment Pill (Track B Guardrail + Live Backend Health & SSE Status) */}
            <span
              className="hidden 2xl:inline-flex min-h-[34px] items-center px-2 py-1 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] font-mono text-[10px] font-medium tracking-wider text-[var(--gs-text-muted)] whitespace-nowrap shrink-0"
              title={bn ? 'ট্র্যাক বি ডেভেলপমেন্ট ও স্যান্ডবক্স হাব' : 'Track B Development & Sandbox Hub'}
            >
              SANDBOX / DEV HUB
            </span>

            <div
              className="hidden xl:inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2.5 py-1 text-[11px] font-mono text-[var(--gs-text-secondary)] whitespace-nowrap shrink-0"
              title={
                sseState.lastEventAt
                  ? `Backend ${sseState.healthStatus} · SSE sync ${sseState.lastEventAt} UTC`
                  : 'Live backend health and SSE event stream'
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  sseState.healthStatus === 'online'
                    ? 'bg-emerald-500'
                    : sseState.healthStatus === 'degraded'
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                }`}
                aria-hidden="true"
              />
              <Bell className="w-3.5 h-3.5 text-[var(--gs-text-muted)]" aria-hidden="true" />
              <span className="tabular-nums">
                {sseState.status === 'live'
                  ? `API Live · SSE (${sseState.eventCount})`
                  : sseState.healthStatus === 'online'
                    ? 'API Live'
                    : bn
                      ? 'API অফলাইন'
                      : 'API Offline'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              aria-label={bn ? 'রিপোর্ট প্রিন্ট করুন' : 'Print report'}
              title={bn ? 'প্রিন্ট / PDF' : 'Print / Save PDF'}
              className="gs-no-print hidden xl:inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] text-[var(--gs-text-secondary)] hover:border-emerald-500 hover:text-[var(--gs-text-primary)] shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {/* 3. Unified 3-State Theme Switcher (Desktop/Tablet header; moved into drawer on <sm) */}
            <div className="hidden sm:inline-flex shrink-0">
              <ThemeModeSegmentedControl
                value={commandThemePref}
                onChange={handleCommandThemeChange}
                bn={bn}
                compact
              />
            </div>

            {/* 4. Bilingual Language Selector (বাংলা / EN) */}
            <div
              role="group"
              aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
              className="flex items-center p-0.5 bg-[var(--gs-bg-surface)] border border-[var(--gs-border)] rounded-md shrink-0"
            >
              <button
                type="button"
                onClick={() => setLanguage('bn')}
                aria-pressed={language === 'bn'}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'bn'
                    ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]'
                    : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]'
                    : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Secondary Cross-Portal Links */}
            <button
              type="button"
              onClick={() => onReturnToWebsite(`/${language}`)}
              className="hidden md:inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? 'ওয়েবসাইট' : 'Website'}</span>
            </button>

            <a
              href={`/${language}/docs`}
              onClick={(e) => handlePortalLinkClick(e, `/${language}/docs`)}
              className="hidden xl:inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2.5 py-1 text-xs text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? 'ম্যানুয়াল' : 'Manual'}</span>
            </a>

            {/* 5. Primary Sovereign Emerald CTA — Enterprise SOC Console */}
            <a
              href="/console"
              onClick={(e) => handlePortalLinkClick(e, '/console')}
              className="hidden sm:inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
            </a>
          </div>
        </header>

        {/* Cross-Application Boundary Bar — Links to Separate Portals Without Merging Shells */}
        <nav
          aria-label={bn ? 'পৃথক GovShield অ্যাপ্লিকেশনসমূহ' : 'Separate GovShield Applications'}
          className="border-b border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-3 sm:px-6 py-2 flex items-center justify-between gap-2 overflow-x-auto text-xs"
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-mono text-[var(--gs-text-muted)] mr-1 whitespace-nowrap">
              {bn ? 'Z4 দ্রুত অ্যাক্সেস:' : 'Z4 Quick Views:'}
            </span>
            {(
              [
                { key: 'overview' as TabKey, en: 'Executive Overview', bn: 'এক্সিকিউটিভ ওভারভিউ' },
                { key: 'soar_approvals' as TabKey, en: 'Approval Center', bn: 'অনুমোদন কেন্দ্র' },
                { key: 'risks' as TabKey, en: 'Risk Register', bn: 'ঝুঁকি রেজিস্টার' },
                { key: 'backup' as TabKey, en: 'Backup & DR', bn: 'ব্যাকআপ ও DR' },
                { key: 'logs' as TabKey, en: 'WORM Audit', bn: 'WORM অডিট' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  className={`relative px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                      : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)]'
                  }`}
                >
                  {bn ? item.bn : item.en}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-2 right-2 bottom-0 h-0.5 bg-[var(--accent-primary)] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="hidden xl:flex items-center gap-2 text-[11px] text-[var(--gs-text-muted)] shrink-0">
            <span>{bn ? 'অন্যান্য পোর্টাল:' : 'Separate Portals:'}</span>
            <a
              href="/console/soc"
              onClick={(e) => handlePortalLinkClick(e, '/console/soc')}
              className="hover:text-[var(--accent-primary)] whitespace-nowrap"
            >
              {bn ? 'SOC কনসোল' : 'SOC Console'}
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/console/forensics"
              onClick={(e) => handlePortalLinkClick(e, '/console/forensics')}
              className="hover:text-[var(--accent-primary)] whitespace-nowrap"
            >
              {bn ? 'ফরেনসিক স্টুডিও' : 'Forensic Studio'}
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/console/rules"
              onClick={(e) => handlePortalLinkClick(e, '/console/rules')}
              className="hover:text-[var(--accent-primary)] whitespace-nowrap"
            >
              {bn ? 'রুল বিল্ডার' : 'Rule Builder'}
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/console/executive"
              onClick={(e) => handlePortalLinkClick(e, '/console/executive')}
              className="hover:text-[var(--accent-primary)] whitespace-nowrap"
            >
              {bn ? 'এক্সিকিউটিভ CISO' : 'Executive CISO'}
            </a>
          </div>
        </nav>

        <main
          id="command-main"
          tabIndex={-1}
          className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5"
        >
          {/* Mobile / Tablet Agency Selector */}
          <div className="flex lg:hidden items-center justify-between gap-2 rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-3 py-2 text-xs">
            <label htmlFor="command-mobile-tenant" className="font-mono text-[var(--gs-text-muted)]">
              {bn ? 'সংস্থা:' : 'AGENCY:'}
            </label>
            <select
              id="command-mobile-tenant"
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="flex-1 bg-transparent font-medium text-[var(--gs-text-primary)] focus:outline-none min-h-[34px]"
            >
              {tenants.length === 0 ? (
                <option value="">{bn ? 'সংস্থা নেই' : 'No Agencies'}</option>
              ) : (
                tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>
                    {bn && t.nameBn ? t.nameBn : t.nameEn || t.tenantId}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={() => void loadTenants(isPlatformAdmin)}
              aria-label={bn ? 'সংস্থা রিফ্রেশ করুন' : 'Refresh agencies'}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-[var(--gs-text-muted)] hover:text-emerald-500 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingTenants ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Dedicated Z4 Privileged Executive Header & Real KPIs */}
          <CommandExecutiveHeader
            activeModule={activeModule}
            bn={bn}
            verifiedSession={verifiedSession}
            sessionError={sessionError}
            tenantId={selectedTenantId}
            tenantName={activeTenantName}
            summary={executiveSummary}
            summaryLoading={summaryLoading}
            summaryError={summaryError}
            onRefreshSummary={() => void refreshSummary()}
            onOpenApprovals={() => handleNavClick('soar_approvals')}
            onOpenAuditLogs={() => handleNavClick('logs')}
          />

          {/* Active Command Portal Module Viewport (All 19 Existing Modules Preserved Intact) */}
          <div className="gs-module-viewport">
            <Suspense
              fallback={
                <div className="p-8 text-xs font-mono text-[var(--gs-text-secondary)]">
                  Loading workspace module...
                </div>
              }
            >
              {activeTab === 'foundation' && <PlatformFoundationPanel locale={language} />}
              {activeTab === 'registry' && <NationalAssetRegistryPanel locale={language} />}
              {activeTab === 'siem' && <SocCoreSiemPanel locale={language} />}
              {activeTab === 'detections' && <DetectionEngineeringPanel locale={language} />}
              {activeTab === 'forensic_custody' && <ForensicCustodyPanel locale={language} />}
              {activeTab === 'intel_vuln' && <ThreatIntelVulnPanel locale={language} />}
              {activeTab === 'soar_approvals' && <SoarApprovalsPanel locale={language} />}
              {activeTab === 'sector_modules' && <SectorModulesPanel locale={language} />}
              {activeTab === 'backup' && <SovereignBackupPanel locale={language} />}
              {activeTab === 'logs' && (
                <UnifiedPlatformLogsPanel locale={language} tenantId={selectedTenantId} />
              )}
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
            </Suspense>
          </div>
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[var(--z-toast)] px-4 py-2.5 rounded-md border text-xs font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'bg-red-950/95 border-red-700 text-red-200'
              : toast.tone === 'info'
                ? 'bg-[var(--gs-bg-surface)] border-[var(--gs-border-strong)] text-[var(--gs-text-primary)]'
                : 'bg-emerald-950/95 border-emerald-700 text-emerald-200'
          }`}
        >
          {toast.message}
        </div>
      )}

      <ConfirmationDialog
        open={signOutDialogOpen}
        title={bn ? 'Z4 কমান্ড সেশন সাইন আউট নিশ্চিত করুন' : 'Confirm Z4 Command Session Sign Out'}
        description={
          bn
            ? 'সাইন আউট করলে আপনার প্রিভিলেজড Z4 কমান্ড সেশন বন্ধ হবে এবং পুনরায় প্রবেশে প্রমাণীকরণ প্রয়োজন হবে।'
            : 'Signing out closes your privileged Z4 Command Portal session. Re-entry will require verified authentication.'
        }
        confirmLabel={bn ? 'সাইন আউট করুন' : 'Sign Out'}
        cancelLabel={bn ? 'বাতিল করুন' : 'Cancel'}
        destructive
        onCancel={() => setSignOutDialogOpen(false)}
        onConfirm={() => {
          setSignOutDialogOpen(false);
          void handleSignOut();
        }}
      />
    </div>
  );
};

export const CommandPortal: React.FC<CommandPortalProps> = (props) => (
  <WorkspaceProvider>
    <CommandShell {...props} />
  </WorkspaceProvider>
);
