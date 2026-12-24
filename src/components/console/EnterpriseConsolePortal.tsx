import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Activity,
  Anchor,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  ChevronDown,
  Cpu,
  Crosshair,
  Database,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Globe,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  PackageCheck,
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
  ShieldCheck,
  Sparkles,
  Terminal,
  TrendingUp,
  UserCheck,
  Users,
  Video,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { auth, authFetch, requireVerifiedAuthUid, signOutAllDevices, signOutUser, subscribeCrossTabSessionSync } from '../../lib/firebase';
import {
  DEFAULT_PILOT_TENANT_ID,
  fetchVerifiedSession,
  listAccessibleTenants,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import { ExecutivePlatformSummary, fetchExecutiveSummary } from '../../lib/sectorStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { useTheme } from '../../context/ThemeContext';
import {
  canRoleAccessModule,
  canRoleAccessPortal,
  CanonicalPortalId,
  COMMAND_PORTAL_META,
  formatRoleLabel,
  getEarliestAssignmentExpiryMs,
  isAssignmentExpired,
  isModuleAuthorizedForPortal,
  isPortalAssigned,
  MODULE_CATALOG,
  NAVIGATION_GROUPS,
  PortalId,
  PRIMARY_PORTALS,
  resolveDefaultSectionForAssignment,
  resolvePortalForSection,
} from '../../localization/platformCatalog';
import { ConfirmationDialog, PermissionDeniedState, ThemeModeSegmentedControl } from '../ui/PlatformPrimitives';
import {
  ClassificationBanner,
  OfflineIndicator,
  PWAInstallButton,
  SessionExpiryDialog,
} from '../ui/SecurityDialogs';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useIdleSessionMonitor } from '../../hooks/useIdleSessionMonitor';
import { UnifiedCommandPalette } from './UnifiedCommandPalette';
import { LiveSystemHealth, NotificationCenterPopover } from './NotificationCenterPopover';
import { PortalWorkspaceBanner } from './PortalWorkspaceBanner';
import { SovereignAuthGate } from '../foundation/SovereignAuthGate';
import { GovShieldMark } from '../ui/GovShieldMark';
const PlatformFoundationPanel = lazy(() =>
  import('../foundation/PlatformFoundationPanel').then((m) => ({ default: m.PlatformFoundationPanel })),
);
const NationalAssetRegistryPanel = lazy(() =>
  import('../registry/NationalAssetRegistryPanel').then((m) => ({ default: m.NationalAssetRegistryPanel })),
);
const SocCoreSiemPanel = lazy(() =>
  import('../siem/SocCoreSiemPanel').then((m) => ({ default: m.SocCoreSiemPanel })),
);
const DetectionEngineeringPanel = lazy(() =>
  import('../detections/DetectionEngineeringPanel').then((m) => ({ default: m.DetectionEngineeringPanel })),
);
const ForensicCustodyPanel = lazy(() =>
  import('../forensics/ForensicCustodyPanel').then((m) => ({ default: m.ForensicCustodyPanel })),
);
const ThreatIntelVulnPanel = lazy(() =>
  import('../intel/ThreatIntelVulnPanel').then((m) => ({ default: m.ThreatIntelVulnPanel })),
);
const SoarApprovalsPanel = lazy(() =>
  import('../soar/SoarApprovalsPanel').then((m) => ({ default: m.SoarApprovalsPanel })),
);
const SectorModulesPanel = lazy(() =>
  import('../sector/SectorModulesPanel').then((m) => ({ default: m.SectorModulesPanel })),
);
import { ThreatRadarView } from './ThreatRadarView';
import { DefacementSimulatorView } from './DefacementSimulatorView';
import { DualControlApprovalsView } from './DualControlApprovalsView';
import { SovereignCliTerminalView } from './SovereignCliTerminalView';
import { CirtThreatFeedView } from './CirtThreatFeedView';
import { SoarPlaybooksView } from './SoarPlaybooksView';
import { CyberRangeView } from './CyberRangeView';
import { AttackSurfaceView } from './AttackSurfaceView';
import { CisoExecutiveView } from './CisoExecutiveView';
import { ForensicDossierView } from './ForensicDossierView';
import { AiRuleBuilderView } from './AiRuleBuilderView';
import { DarkWebIntelView } from './DarkWebIntelView';
import { NetworkTopologyView } from './NetworkTopologyView';
import { BgpDnsSentinelView } from './BgpDnsSentinelView';
import { VoiceDispatcherView } from './VoiceDispatcherView';
import { PqcInventoryView } from './PqcInventoryView';
import { SupplyChainSbomView } from './SupplyChainSbomView';
import { ScadaIcsDefenseView } from './ScadaIcsDefenseView';
import { SatelliteMaritimeView } from './SatelliteMaritimeView';
import { DeepfakeRadarView } from './DeepfakeRadarView';
import { LiveAlertsWorkbench } from './LiveAlertsWorkbench';
import { LiveSigmaRulesView } from './LiveSigmaRulesView';
import { LivePilotReadinessView } from './LivePilotReadinessView';
import { LiveComplianceLicenseView } from './LiveComplianceLicenseView';
import { AgencySelfServiceWorkspace } from './AgencySelfServiceWorkspace';
import { PlatformAdminWorkspace } from './PlatformAdminWorkspace';

export type ConsoleSection =
  | 'foundation'
  | 'asset_registry'
  | 'soc_siem'
  | 'detection_workbench'
  | 'forensic_custody'
  | 'intel_vuln'
  | 'soar_approvals'
  | 'sector_modules'
  | 'threat_map'
  | 'defacement_sim'
  | 'alerts'
  | 'ai_rule_builder'
  | 'dark_web_intel'
  | 'network_topology'
  | 'bgp_dns_sentinel'
  | 'voice_dispatcher'
  | 'pqc_inventory'
  | 'supply_chain_sbom'
  | 'scada_ics_defense'
  | 'satellite_maritime'
  | 'deepfake_radar'
  | 'soar_playbooks'
  | 'approvals'
  | 'cirt_feed'
  | 'cyber_range'
  | 'asm_scanner'
  | 'terminal'
  | 'ciso_hub'
  | 'forensic_dossier'
  | 'rules'
  | 'audit'
  | 'pilots'
  | 'compliance'
  | 'session'
  | 'agency_workspace'
  | 'platform_admin';

const SECTION_ICONS: Record<ConsoleSection, React.FC<{ className?: string }>> = {
  foundation: ShieldCheck,
  asset_registry: Database,
  soc_siem: Server,
  detection_workbench: Sparkles,
  forensic_custody: Scale,
  intel_vuln: Radio,
  soar_approvals: Zap,
  sector_modules: Gauge,
  threat_map: Radio,
  defacement_sim: Globe,
  alerts: ShieldAlert,
  ai_rule_builder: Sparkles,
  dark_web_intel: Globe,
  network_topology: Layers,
  bgp_dns_sentinel: Radio,
  voice_dispatcher: Volume2,
  pqc_inventory: Cpu,
  supply_chain_sbom: PackageCheck,
  scada_ics_defense: Gauge,
  satellite_maritime: Anchor,
  deepfake_radar: Video,
  soar_playbooks: Zap,
  approvals: Users,
  cirt_feed: Shield,
  cyber_range: Crosshair,
  asm_scanner: Globe,
  terminal: Terminal,
  ciso_hub: TrendingUp,
  forensic_dossier: Scale,
  rules: Layers,
  audit: Activity,
  pilots: Award,
  compliance: FileText,
  session: KeyRound,
  agency_workspace: Users,
  platform_admin: ShieldAlert,
};

const VALID_SECTIONS = new Set<string>(MODULE_CATALOG.map((m) => m.id));

function resolveInitialSection(subpath?: string): ConsoleSection {
  if (!subpath) return 'soc_siem';
  const normalized = subpath.toLowerCase();
  if (normalized === 'soc') return 'soc_siem';
  if (normalized === 'forensics') return 'forensic_custody';
  if (normalized === 'rules') return 'detection_workbench';
  if (normalized === 'executive' || normalized === 'ciso') return 'ciso_hub';
  if (normalized === 'agency') return 'agency_workspace';
  if (normalized === 'admin') return 'platform_admin';
  if (VALID_SECTIONS.has(normalized)) return normalized as ConsoleSection;
  return 'soc_siem';
}

interface EnterpriseConsolePortalProps {
  onReturnToWebsite: () => void;
  onOpenDocs?: () => void;
  onOpenCommand?: () => void;
  onLocaleChange?: (locale: 'bn' | 'en') => void;
  initialLocale?: 'bn' | 'en';
  initialSubpath?: string;
}

export const EnterpriseConsolePortal: React.FC<EnterpriseConsolePortalProps> = ({
  onReturnToWebsite,
  onOpenDocs,
  onOpenCommand,
  onLocaleChange,
  initialLocale = 'bn',
  initialSubpath,
}) => {
  const { theme, preference, setPreference, toggleTheme, applyPortalDefaultTheme } = useTheme();
  const pwaInstall = usePWAInstall();
  const [locale, setLocale] = useState<'bn' | 'en'>(initialLocale);
  const updateLocale = useCallback(
    (next: 'bn' | 'en' | ((prev: 'bn' | 'en') => 'bn' | 'en')) => {
      setLocale((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        onLocaleChange?.(resolved);
        return resolved;
      });
    },
    [onLocaleChange],
  );
  const bn = locale === 'bn';

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionVerifying, setSessionVerifying] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [verifiedSession, setVerifiedSession] = useState<VerifiedSessionResponse | null>(null);

  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [loadingTenants, setLoadingTenants] = useState<boolean>(false);

  const [activeSection, setActiveSection] = useState<ConsoleSection>(() =>
    resolveInitialSection(initialSubpath),
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [signOutAllDialogOpen, setSignOutAllDialogOpen] = useState(false);
  const [sessionRevokedModalOpen, setSessionRevokedModalOpen] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const mobileDrawerRef = useFocusTrap<HTMLElement>(mobileNavOpen, () => setMobileNavOpen(false));
  const profileMenuRef = useFocusTrap<HTMLDivElement>(profileMenuOpen, () => setProfileMenuOpen(false));

  useEffect(() => {
    document.documentElement.dataset.privacyMode = privacyMode ? 'true' : 'false';
    return () => {
      document.documentElement.dataset.privacyMode = 'false';
    };
  }, [privacyMode]);

  const handleIdleSignOut = useCallback(async () => {
    await signOutUser({ reason: 'Operator session timed out due to inactivity' });
  }, []);

  const { expiringOpen: idleExpiringOpen, dismissExpiring: dismissIdleExpiring } = useIdleSessionMonitor({
    enabled: Boolean(firebaseUser && firebaseUser.emailVerified),
    onTimeout: handleIdleSignOut,
  });

  useEffect(() => {
    const onSessionRevoked = () => setSessionRevokedModalOpen(true);
    window.addEventListener('govshield:session-revoked', onSessionRevoked);
    const unsubscribeCrossTab = subscribeCrossTabSessionSync((ev) => {
      if (ev.type === 'revoked') {
        setSessionRevokedModalOpen(true);
      } else {
        setVerifiedSession(null);
        setFirebaseUser(null);
      }
    });
    return () => {
      window.removeEventListener('govshield:session-revoked', onSessionRevoked);
      unsubscribeCrossTab();
    };
  }, []);

  const [systemHealth, setSystemHealth] = useState<LiveSystemHealth>({
    status: 'checking',
    streamEventsCount: 0,
  });
  const [executiveSummary, setExecutiveSummary] = useState<ExecutivePlatformSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const authEpochRef = useRef(0);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (initialSubpath) {
      setActiveSection(resolveInitialSection(initialSubpath));
    }
  }, [initialSubpath]);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K for Command Palette, Escape to close drawers)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [profileMenuOpen]);

  const activePortalId = useMemo(
    () => resolvePortalForSection(activeSection),
    [activeSection],
  );
  const activePortal = useMemo(
    () => PRIMARY_PORTALS.find((p) => p.id === activePortalId) || PRIMARY_PORTALS[0],
    [activePortalId],
  );

  // Respect per-portal default theme only once verified session confirms the portal is assigned
  useEffect(() => {
    if (!verifiedSession) return;
    if (!isPortalAssigned(verifiedSession.navigation?.assignedPortals, activePortal.id)) return;
    applyPortalDefaultTheme(activePortal.defaultTheme);
  }, [verifiedSession, activePortal.id, activePortal.defaultTheme, applyPortalDefaultTheme]);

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

  const refreshSessionIdentity = useCallback(
    async (options?: { silent?: boolean; autoLand?: boolean }) => {
      if (!auth.currentUser?.uid) return null;
      const epoch = authEpochRef.current;
      if (!options?.silent) setSessionVerifying(true);
      try {
        const sess = await fetchVerifiedSession();
        if (epoch !== authEpochRef.current || !auth.currentUser?.uid) return null;
        setVerifiedSession(sess);
        setSessionError(null);
        setSessionVerifying(false);
        if (options?.autoLand && !initialSubpath && sess.navigation) {
          const assigned = sess.navigation.assignedPortals ?? [];
          const modMap = sess.navigation.authorizedModules ?? {};
          const landingSection = resolveDefaultSectionForAssignment(assigned, modMap);
          if (landingSection) {
            setActiveSection(landingSection);
          }
        }
        void loadTenants(Boolean(sess.identity.isPlatformAdmin), epoch);
        return sess;
      } catch (err) {
        if (epoch === authEpochRef.current) {
          setVerifiedSession(null);
          setSessionError(err instanceof Error ? err.message : 'Unable to verify server session.');
          setSessionVerifying(false);
        }
        return null;
      }
    },
    [initialSubpath, loadTenants],
  );

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!active) return;
      const epoch = ++authEpochRef.current;
      setFirebaseUser(u);
      setAuthReady(true);
      if (!u || !u.emailVerified) {
        setSessionVerifying(false);
        setSessionError(null);
        setVerifiedSession(null);
        setTenants([]);
        setSelectedTenantId('');
        setLoadingTenants(false);
        setExecutiveSummary(null);
      } else {
        setSessionVerifying(true);
        setSessionError(null);
        void fetchVerifiedSession()
          .then((sess) => {
            if (!active || epoch !== authEpochRef.current || !auth.currentUser?.uid) return;
            setVerifiedSession(sess);
            setSessionError(null);
            setSessionVerifying(false);
            if (!initialSubpath && sess.navigation) {
              const assigned = sess.navigation.assignedPortals ?? [];
              const modMap = sess.navigation.authorizedModules ?? {};
              const landingSection = resolveDefaultSectionForAssignment(assigned, modMap);
              if (landingSection) {
                setActiveSection(landingSection);
              }
            }
            void loadTenants(Boolean(sess.identity.isPlatformAdmin), epoch);
          })
          .catch((err) => {
            if (active && epoch === authEpochRef.current) {
              setVerifiedSession(null);
              setSessionError(err instanceof Error ? err.message : 'Unable to verify server session.');
              setSessionVerifying(false);
            }
          });
      }
    });
    return () => {
      active = false;
      authEpochRef.current += 1;
      unsub();
    };
  }, [initialSubpath, loadTenants]);

  // Immediately re-verify server assignments when a 403 portal/module denial occurs
  useEffect(() => {
    const onAuthzRevoked = () => {
      void refreshSessionIdentity({ silent: true });
    };
    const onWindowFocus = () => {
      if (auth.currentUser?.emailVerified) {
        void refreshSessionIdentity({ silent: true });
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && auth.currentUser?.emailVerified) {
        void refreshSessionIdentity({ silent: true });
      }
    };
    window.addEventListener('govshield:authorization-revoked', onAuthzRevoked);
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('govshield:authorization-revoked', onAuthzRevoked);
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshSessionIdentity]);

  // Schedule proactive navigation refresh at the earliest temporary/emergency assignment expiry
  useEffect(() => {
    const earliest = getEarliestAssignmentExpiryMs(verifiedSession?.navigation?.assignments);
    if (!earliest) return;
    const delayMs = Math.max(500, Math.min(earliest - Date.now() + 250, 2_147_000_000));
    const timer = window.setTimeout(() => {
      void refreshSessionIdentity({ silent: true });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [verifiedSession?.navigation?.assignments, refreshSessionIdentity]);

  const assignedPortalsRaw: CanonicalPortalId[] = useMemo(
    () => verifiedSession?.navigation?.assignedPortals ?? [],
    [verifiedSession],
  );
  const authorizedModulesRaw = useMemo(
    () => verifiedSession?.navigation?.authorizedModules ?? {},
    [verifiedSession],
  );
  const activeNavAssignments = useMemo(
    () =>
      (verifiedSession?.navigation?.assignments ?? []).filter(
        (a) => !isAssignmentExpired(a.expiresAtIso),
      ),
    [verifiedSession],
  );
  const canSubscribeEventsStream = useMemo(() => {
    if (!verifiedSession) return false;
    if (isPortalAssigned(assignedPortalsRaw, 'command')) return true;
    return (
      isModuleAuthorizedForPortal(assignedPortalsRaw, authorizedModulesRaw, 'soc', 'alerts') ||
      isModuleAuthorizedForPortal(assignedPortalsRaw, authorizedModulesRaw, 'soc', 'soc_siem')
    );
  }, [verifiedSession, assignedPortalsRaw, authorizedModulesRaw]);

  // Live backend health + event stream snapshot probe (SSE gated on authorized stream modules)
  const refreshSystemHealth = useCallback(async () => {
    if (!firebaseUser || !verifiedSession) return;
    try {
      const [healthRes, streamRes] = await Promise.all([
        fetch('/api/health', { headers: { Accept: 'application/json' } }),
        canSubscribeEventsStream
          ? authFetch('/api/v1/events/stream?once=true', {
              headers: { Accept: 'text/event-stream' },
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
      const nowIso = new Date().toISOString();
      if (!healthRes.ok) {
        setSystemHealth((prev) => ({
          ...prev,
          status: 'offline',
          checkedAtIso: nowIso,
          errorMessage: `HTTP ${healthRes.status}`,
        }));
        return;
      }
      const healthBody = (await healthRes.json().catch(() => ({}))) as {
        status?: string;
        mode?: string;
      };
      let addedEvents = 0;
      if (streamRes && streamRes.ok) {
        const text = await streamRes.text();
        addedEvents = text.split('\n').filter((line) => line.startsWith('data:')).length;
      }
      setSystemHealth((prev) => ({
        status: healthBody.status === 'degraded' ? 'degraded' : 'online',
        backendMode: healthBody.mode,
        checkedAtIso: nowIso,
        streamEventsCount: prev.streamEventsCount + addedEvents,
      }));
    } catch (err) {
      setSystemHealth((prev) => ({
        ...prev,
        status: 'offline',
        checkedAtIso: new Date().toISOString(),
        errorMessage: err instanceof Error ? err.message : 'Network error',
      }));
    }
  }, [firebaseUser, verifiedSession, canSubscribeEventsStream]);

  useEffect(() => {
    if (!firebaseUser || !verifiedSession) return;
    void refreshSystemHealth();
    const timer = window.setInterval(() => {
      void refreshSystemHealth();
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [firebaseUser, verifiedSession, refreshSystemHealth]);

  const assignedPortals: CanonicalPortalId[] = assignedPortalsRaw;
  const authorizedModules = authorizedModulesRaw;
  const hasCommandPortal = useMemo(
    () => isPortalAssigned(assignedPortals, 'command'),
    [assignedPortals],
  );

  // Fetch real portal summary from backend API only when user has assigned portals
  const refreshSummary = useCallback(async () => {
    if (!firebaseUser || !selectedTenantId || !verifiedSession || assignedPortals.length === 0) {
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
  }, [firebaseUser, selectedTenantId, verifiedSession, assignedPortals.length]);

  useEffect(() => {
    void refreshSummary();
  }, [refreshSummary]);

  const isSuperAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);
  const verifiedRoles = verifiedSession?.identity.roles ?? [];
  const currentRole = verifiedRoles[0] || (isSuperAdmin ? 'PLATFORM_SUPER_ADMIN' : 'UNASSIGNED');
  const currentSub = verifiedSession?.identity.email || firebaseUser?.email || 'verified-operator';
  const mfaVerified = Boolean(verifiedSession?.identity.mfaVerified);

  const visiblePortals = useMemo(
    () =>
      PRIMARY_PORTALS.filter(
        (p) =>
          isPortalAssigned(assignedPortals, p.id) &&
          canRoleAccessPortal(verifiedRoles, isSuperAdmin, p),
      ),
    [assignedPortals, verifiedRoles, isSuperAdmin],
  );

  const showPortalSwitcher =
    visiblePortals.length > 1 || (visiblePortals.length > 0 && hasCommandPortal);

  const activeModuleDef = useMemo(
    () => MODULE_CATALOG.find((m) => m.id === activeSection) || null,
    [activeSection],
  );

  const activePortalAssigned = useMemo(
    () => isPortalAssigned(assignedPortals, activePortal.id),
    [assignedPortals, activePortal.id],
  );

  const activeSectionAuthorized = useMemo(() => {
    if (!verifiedSession || assignedPortals.length === 0) return false;
    if (!activePortalAssigned) return false;
    if (!canRoleAccessPortal(verifiedRoles, isSuperAdmin, activePortal)) return false;
    if (!isModuleAuthorizedForPortal(assignedPortals, authorizedModules, activePortal.id, activeSection)) {
      return false;
    }
    if (activeModuleDef && !canRoleAccessModule(verifiedRoles, isSuperAdmin, activeModuleDef)) {
      return false;
    }
    return true;
  }, [
    verifiedSession,
    assignedPortals,
    authorizedModules,
    activePortalAssigned,
    verifiedRoles,
    isSuperAdmin,
    activePortal,
    activeSection,
    activeModuleDef,
  ]);

  const activeTenantRecord = useMemo(
    () => tenants.find((t) => t.tenantId === selectedTenantId) || null,
    [tenants, selectedTenantId],
  );

  const activeTenantName = activeTenantRecord
    ? bn && activeTenantRecord.nameBn
      ? activeTenantRecord.nameBn
      : activeTenantRecord.nameEn
    : selectedTenantId || (bn ? 'কোনো টেন্যান্ট নির্বাচিত নয়' : 'No Tenant Selected');

  const navigateToSection = useCallback(
    (nextSection: ConsoleSection) => {
      const targetPortal = resolvePortalForSection(nextSection);
      if (!isModuleAuthorizedForPortal(assignedPortals, authorizedModules, targetPortal, nextSection)) {
        void refreshSessionIdentity({ silent: true });
        return;
      }
      setActiveSection(nextSection);
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/console')) {
        const nextUrl = `/console/${nextSection}`;
        if (window.location.pathname !== nextUrl) {
          window.history.replaceState(null, '', nextUrl);
        }
      }
    },
    [assignedPortals, authorizedModules, refreshSessionIdentity],
  );

  const revalidatePrivilegedNavigation = useCallback(
    async (_targetLabel: string, proceed: () => void) => {
      const fresh = await refreshSessionIdentity({ silent: true });
      if (!fresh?.navigation) return;
      const freshPortals = fresh.navigation.assignedPortals ?? [];
      const freshModules = fresh.navigation.authorizedModules ?? {};
      if (_targetLabel === 'command') {
        if (isPortalAssigned(freshPortals, 'command')) proceed();
        return;
      }
      const modPortal = resolvePortalForSection(_targetLabel as ConsoleSection);
      if (isModuleAuthorizedForPortal(freshPortals, freshModules, modPortal, _targetLabel as ConsoleSection)) {
        proceed();
      }
    },
    [refreshSessionIdentity],
  );

  const handleSelectPortal = useCallback(
    (portalId: PortalId) => {
      if (!isPortalAssigned(assignedPortals, portalId)) return;
      const portal = PRIMARY_PORTALS.find((p) => p.id === portalId);
      if (!portal) return;
      const allowed = authorizedModules[portalId] ?? [];
      if (allowed.includes(portal.defaultSection)) {
        navigateToSection(portal.defaultSection);
        return;
      }
      const firstValid = portal.sections.find((sec) => allowed.includes(sec));
      if (firstValid) {
        navigateToSection(firstValid);
      }
    },
    [assignedPortals, authorizedModules, navigateToSection],
  );

  const liveModuleProps: LiveConsoleModuleProps = {
    tenantId: selectedTenantId,
    tenantName: activeTenantName,
    actorRole: currentRole,
    bn,
    verifiedSession,
    onNavigateTab: (tabId: string) => navigateToSection(tabId as ConsoleSection),
  };

  // Build portal-scoped navigation tree filtered strictly by server-assigned portals & modules
  const filteredNavGroups = useMemo(() => {
    if (!verifiedSession || !activePortalAssigned) return [];
    const q = moduleFilter.trim().toLowerCase();
    return NAVIGATION_GROUPS.filter((g) => g.portalId === activePortalId)
      .map((group) => {
        const items = MODULE_CATALOG.filter((item) => {
          if (item.groupId !== group.id) return false;
          if (!isModuleAuthorizedForPortal(assignedPortals, authorizedModules, item.portalId, item.id)) {
            return false;
          }
          const portal = PRIMARY_PORTALS.find((p) => p.id === item.portalId);
          if (portal && !canRoleAccessPortal(verifiedRoles, isSuperAdmin, portal)) return false;
          if (!canRoleAccessModule(verifiedRoles, isSuperAdmin, item)) return false;
          if (!q) return true;
          return (
            item.labelEn.toLowerCase().includes(q) ||
            item.labelBn.toLowerCase().includes(q) ||
            item.summaryEn.toLowerCase().includes(q) ||
            item.summaryBn.toLowerCase().includes(q) ||
            (item.code && item.code.toLowerCase().includes(q)) ||
            item.keywords.some((k) => k.toLowerCase().includes(q)) ||
            group.titleEn.toLowerCase().includes(q) ||
            group.titleBn.toLowerCase().includes(q)
          );
        });
        return { group, items };
      })
      .filter((entry) => entry.items.length > 0);
  }, [
    verifiedSession,
    activePortalAssigned,
    moduleFilter,
    activePortalId,
    assignedPortals,
    authorizedModules,
    verifiedRoles,
    isSuperAdmin,
  ]);

  const notificationAttentionCount = useMemo(() => {
    let count = 0;
    if (systemHealth.status === 'offline') count += 1;
    if (executiveSummary?.soc.criticalOpenAlerts) count += executiveSummary.soc.criticalOpenAlerts;
    if (executiveSummary?.soc.auditChainStatus === 'TAMPER_DETECTED') count += 1;
    return count;
  }, [systemHealth.status, executiveSummary]);

  if (!authReady || !firebaseUser) {
    return (
      <SovereignAuthGate
        portalNameBn="GovShield AI — জাতীয় সাইবার নিরাপত্তা প্ল্যাটফর্ম"
        portalNameEn="GovShield AI — National Cybersecurity Platform"
        trustZone="Z2-SOC-Operations"
        locale={locale}
        onToggleLocale={() => updateLocale((p) => (p === 'bn' ? 'en' : 'bn'))}
        onReturnToWebsite={onReturnToWebsite}
        onOpenDocs={onOpenDocs}
        authReady={authReady}
      />
    );
  }

  // Fail-closed minimal loading shell: never expose application chrome while session/assignments are unresolved
  if (sessionVerifying) {
    return (
      <div className="min-h-dvh bg-[var(--gs-bg-canvas)] text-[var(--gs-text-primary)] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-xl border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] p-6 text-center space-y-3">
          <GovShieldMark size={32} className="mx-auto" />
          <div className="text-sm font-semibold">
            {bn ? 'সেশন ও পোর্টাল বরাদ্দ যাচাই হচ্ছে...' : 'Verifying Session & Portal Assignments'}
          </div>
          <p className="text-xs text-[var(--gs-text-secondary)]">
            {bn
              ? 'অনুমোদিত পোর্টাল ও মডিউল প্রদর্শনের পূর্বে সার্ভার থেকে আপনার প্রবেশাধিকার যাচাই করা হচ্ছে।'
              : 'Authoritative backend permissions are being verified before loading any portal workspace.'}
          </p>
        </div>
      </div>
    );
  }

  // Fail-closed minimal access-denied shell when session verification failed or no console portal is assigned
  if (!verifiedSession || visiblePortals.length === 0) {
    const commandOnlyUser = Boolean(verifiedSession && hasCommandPortal && visiblePortals.length === 0);
    return (
      <div className="min-h-dvh bg-[var(--gs-bg-canvas)] text-[var(--gs-text-primary)] flex items-center justify-center p-6">
        <div className="max-w-2xl w-full space-y-4">
          <PermissionDeniedState
            bn={bn}
            title={
              sessionError
                ? bn
                  ? 'সেশন যাচাই ব্যর্থ হয়েছে'
                  : 'Unable to Verify Access'
                : commandOnlyUser
                  ? bn
                    ? 'এই কনসোল পোর্টালে আপনার প্রবেশাধিকার নেই'
                    : 'No Console Portal Assigned'
                  : bn
                    ? 'কোনো অনুমোদিত পোর্টাল নির্ধারিত নেই'
                    : 'No Valid Portal Assignment'
            }
            description={
              sessionError
                ? sessionError
                : commandOnlyUser
                  ? bn
                    ? 'আপনার অ্যাকাউন্টটি শুধুমাত্র আপনার নির্ধারিত পোর্টালের জন্য অনুমোদিত। নিচের বাটনে ক্লিক করে সেখানে প্রবেশ করুন।'
                    : 'Your account does not have an active assignment for this console workspace. Continue to your assigned portal below.'
                  : bn
                    ? 'আপনার অ্যাকাউন্টের জন্য বর্তমানে কোনো সক্রিয় পোর্টাল বা মডিউল বরাদ্দ নেই অথবা অ্যাসাইনমেন্টের মেয়াদ শেষ হয়েছে।'
                    : 'Your account currently has no active portal or module assignment, or a temporary assignment has expired or been revoked.'
            }
            currentRole={verifiedSession ? formatRoleLabel(currentRole, bn) : undefined}
            requiredRoles={[]}
            onReturn={
              commandOnlyUser && onOpenCommand
                ? onOpenCommand
                : () => onReturnToWebsite()
            }
            returnLabel={
              commandOnlyUser
                ? bn
                  ? `${COMMAND_PORTAL_META.nameBn} খুলুন`
                  : `Open ${COMMAND_PORTAL_META.nameEn}`
                : bn
                  ? 'পাবলিক সাইটে ফিরুন'
                  : 'Return to Public Site'
            }
            onRefresh={() => void refreshSessionIdentity({ autoLand: true })}
          />
          <div className="flex items-center justify-center gap-4 text-xs">
            {commandOnlyUser && (
              <button
                type="button"
                onClick={onReturnToWebsite}
                className="text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] underline cursor-pointer"
              >
                {bn ? 'পাবলিক সাইটে ফিরুন' : 'Return to Public Site'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              {bn ? 'সাইন আউট করুন' : 'Sign Out'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderSidebarNav = (isCollapsedRail: boolean, onSelect?: () => void) => (
    <div className="flex flex-col h-full">
      {!isCollapsedRail && (
        <div className="p-3 border-b border-[var(--gs-border)] space-y-2">
          <div className="relative">
            <Search
              className="h-3.5 w-3.5 text-[var(--gs-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              aria-label={bn ? 'মডিউল খুঁজুন' : 'Filter platform modules'}
              placeholder={
                bn ? 'অনুমোদিত মডিউল খুঁজুন...' : 'Filter authorized modules...'
              }
              className="w-full min-h-[34px] rounded-md border border-[var(--gs-border-strong)] bg-[var(--gs-bg-surface)] pl-8 pr-7 py-1 text-xs text-[var(--gs-text-primary)] placeholder:text-[var(--gs-text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            {moduleFilter && (
              <button
                type="button"
                onClick={() => setModuleFilter('')}
                aria-label={bn ? 'ফিল্টার মুছুন' : 'Clear module filter'}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--gs-text-muted)] hover:text-[var(--gs-text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-[var(--gs-text-secondary)]">
            <span className="truncate">{bn ? activePortal.nameBn : activePortal.nameEn}</span>
          </div>
        </div>
      )}

      <nav
        aria-label={bn ? 'GovShield AI প্ল্যাটফর্ম নেভিগেশন' : 'GovShield AI Platform Navigation'}
        className="flex-1 p-2.5 space-y-3.5 overflow-y-auto"
      >
        {filteredNavGroups.map(({ group, items }) => (
          <div key={group.id} className="space-y-1">
            {!isCollapsedRail && (
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--gs-text-muted)] flex items-center justify-between border-b border-[var(--gs-border)]">
                <span className="truncate">
                  {group.number}. {bn ? group.titleBn : group.titleEn}
                </span>
                <span className="font-mono text-[10px] tabular-nums">{items.length}</span>
              </div>
            )}
            <div className="space-y-0.5">
              {items.map((item) => {
                const Icon = SECTION_ICONS[item.id] || Shield;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={bn ? item.labelBn : item.labelEn}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      navigateToSection(item.id);
                      onSelect?.();
                    }}
                    className={`relative w-full flex items-center ${
                      isCollapsedRail ? 'justify-center px-2' : 'justify-between px-2.5'
                    } gap-2 rounded-md py-2 text-xs font-medium transition-colors text-left cursor-pointer ${
                      active
                        ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                        : 'text-[var(--gs-text-secondary)] hover:bg-[var(--gs-bg-surface)] hover:text-[var(--gs-text-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[var(--accent-primary)]' : 'text-[var(--gs-text-muted)]'
                        }`}
                        aria-hidden="true"
                      />
                      {!isCollapsedRail && (
                        <span className="truncate">{bn ? item.labelBn : item.labelEn}</span>
                      )}
                    </span>
                    {!isCollapsedRail && item.code && (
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

        {filteredNavGroups.length === 0 && !isCollapsedRail && (
          <div className="px-3 py-6 text-center text-xs text-[var(--gs-text-muted)]">
            {bn ? 'কোনো মডিউল মেলেনি' : 'No modules matched'}
          </div>
        )}
      </nav>

      {/* Footer Rail Toggle & Quick Command Link (only if Command Portal assigned) */}
      <div className="border-t border-[var(--gs-border)] p-2 flex items-center justify-between gap-1">
        {!isCollapsedRail && hasCommandPortal && (
          <a
            href="/command"
            onClick={(e) => {
              if (!onOpenCommand || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onSelect?.();
              onOpenCommand();
            }}
            className="flex-1 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-[var(--gs-text-secondary)] hover:bg-[var(--gs-bg-surface)] hover:text-[var(--gs-text-primary)] whitespace-nowrap truncate"
          >
            <Server className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
            <span className="truncate">{bn ? COMMAND_PORTAL_META.nameBn : COMMAND_PORTAL_META.nameEn}</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((prev) => !prev)}
          aria-label={
            sidebarCollapsed
              ? bn
                ? 'সাইডবার প্রসারিত করুন'
                : 'Expand sidebar'
              : bn
                ? 'সাইডবার সংকুচিত করুন'
                : 'Collapse sidebar'
          }
          className="hidden lg:inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-[var(--gs-text-muted)] hover:bg-[var(--gs-bg-surface)] hover:text-[var(--gs-text-primary)] cursor-pointer mx-auto"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="gs-portal-shell min-h-dvh bg-[var(--gs-bg-canvas)] text-[var(--gs-text-primary)] flex flex-col font-sans">
      <a href="#gs-main-workspace" className="gs-skip-link">
        {bn ? 'মূল ওয়ার্কস্পেসে যান' : 'Skip to main workspace'}
      </a>

      {/* Unified Sovereign Top Navigation Header */}
      <header className="sticky top-0 z-[var(--z-header)] min-h-14 border-b border-[var(--gs-border)] bg-[var(--gs-bg-secondary)]/95 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 gs-safe-top">
        {/* Left: Drawer trigger + Brand + 4-Portal Switcher */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-controls="console-mobile-drawer"
            aria-label={
              mobileNavOpen
                ? bn
                  ? 'কনসোল মেনু বন্ধ করুন'
                  : 'Close console navigation'
                : bn
                  ? 'কনসোল মেনু খুলুন'
                  : 'Open console navigation'
            }
            className="md:hidden min-h-[44px] min-w-[44px] -ml-1 inline-flex items-center justify-center rounded-md text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)] cursor-pointer shrink-0"
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <GovShieldMark size={28} className="shrink-0" />
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-sm font-bold tracking-tight text-[var(--gs-text-primary)]">
                  GovShield AI
                </span>
                <span className="hidden 2xl:inline-block px-1.5 py-0.5 rounded border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] font-mono text-[9px] font-medium tracking-wider text-[var(--gs-text-muted)]">
                  SANDBOX
                </span>
              </div>
              <div className="text-[10px] font-mono text-[var(--gs-text-muted)] hidden sm:block whitespace-nowrap">
                {bn ? activePortal.shortBn : activePortal.shortEn} · {systemHealth.status === 'online' ? 'API LIVE' : systemHealth.status.toUpperCase()}
              </div>
            </div>
          </div>

          {/* Assigned Portal Switcher (Desktop & Landscape Tablet lg+) — Hidden when <= 1 portal assigned */}
          {showPortalSwitcher && (
            <nav
              aria-label={bn ? 'নির্ধারিত পোর্টাল সুইচার' : 'Assigned Portal Switcher'}
              className="hidden lg:flex items-center gap-1 ml-2 pl-3 border-l border-[var(--gs-border)]"
            >
              {visiblePortals.map((portal) => {
                const active = portal.id === activePortalId;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    onClick={() => handleSelectPortal(portal.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                        : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)]'
                    }`}
                  >
                    {bn ? portal.shortBn : portal.shortEn}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-2 right-2 bottom-0 h-0.5 bg-[var(--accent-primary)] rounded-full"
                      />
                    )}
                  </button>
                );
              })}
              {hasCommandPortal && (
                <a
                  href="/command"
                  onClick={(e) => {
                    if (!onOpenCommand || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onOpenCommand();
                  }}
                  className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)] whitespace-nowrap"
                >
                  {bn ? COMMAND_PORTAL_META.shortBn : COMMAND_PORTAL_META.shortEn}
                </a>
              )}
            </nav>
          )}
        </div>

        {/* Right: Search, Agency Selector, Health/Notifications, Theme, Language, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Command Palette Trigger */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label={bn ? 'কমান্ড প্যালেট খুলুন (Ctrl+K)' : 'Open command palette (Ctrl+K)'}
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-2 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2 sm:px-2.5 py-1 text-xs text-[var(--gs-text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--gs-text-primary)] cursor-pointer whitespace-nowrap"
          >
            <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{bn ? 'অনুসন্ধান' : 'Search'}</span>
            <kbd className="hidden xl:inline-block rounded border border-[var(--gs-border)] px-1 font-mono text-[10px] text-[var(--gs-text-muted)]">
              ⌘K
            </kbd>
          </button>

          {/* Agency / Tenant Selector (Desktop) */}
          <div className="hidden lg:flex items-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2.5 py-1 text-xs">
            <select
              aria-label={bn ? 'সক্রিয় সংস্থা বা টেন্যান্ট নির্বাচন করুন' : 'Select active agency or tenant'}
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="bg-transparent text-xs font-medium text-[var(--gs-text-primary)] focus:outline-none max-w-[170px]"
            >
              {tenants.length === 0 ? (
                <option value="">{bn ? 'টেন্যান্ট নেই' : 'No Tenants'}</option>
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
              onClick={() => void loadTenants(isSuperAdmin)}
              aria-label={bn ? 'টেন্যান্ট তালিকা রিফ্রেশ করুন' : 'Refresh accessible tenants'}
              className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded text-[var(--gs-text-muted)] hover:text-[var(--accent-primary)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingTenants ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Notification Center + Live Health Status */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen((prev) => !prev)}
              aria-expanded={notificationsOpen}
              aria-label={bn ? 'সিস্টেম নোটিফিকেশন খুলুন' : 'Open system notifications'}
              className="relative inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] text-[var(--gs-text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--gs-text-primary)] cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span
                className={`absolute top-2 right-2 sm:top-1.5 sm:right-1.5 h-2 w-2 rounded-full ${
                  systemHealth.status === 'offline' || notificationAttentionCount > 0
                    ? 'bg-red-500'
                    : systemHealth.status === 'online'
                      ? 'bg-emerald-500'
                      : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
            </button>
            <NotificationCenterPopover
              open={notificationsOpen}
              onClose={() => setNotificationsOpen(false)}
              bn={bn}
              health={systemHealth}
              summary={executiveSummary}
              summaryError={summaryError}
              assignedPortals={assignedPortals}
              authorizedModules={authorizedModules}
              onRefresh={() => {
                void refreshSystemHealth();
                void refreshSummary();
              }}
              onNavigateSection={(sec) => navigateToSection(sec)}
            />
          </div>

          {/* Privacy Mode (Blur PII during screen shares) & Print */}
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
            className={`gs-no-print hidden md:inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border transition-colors cursor-pointer ${
              privacyMode
                ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                : 'border-[var(--gs-border)] bg-[var(--gs-bg-surface)] text-[var(--gs-text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--gs-text-primary)]'
            }`}
          >
            {privacyMode ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            aria-label={bn ? 'রিপোর্ট প্রিন্ট করুন' : 'Print report'}
            title={bn ? 'প্রিন্ট / PDF' : 'Print / Save PDF'}
            className="gs-no-print hidden xl:inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] text-[var(--gs-text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--gs-text-primary)] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* Cross-Platform PWA Install Button (hidden on <sm header, available in mobile drawer) */}
          <div className="hidden sm:inline-flex">
            <PWAInstallButton
              bn={bn}
              isInstallable={pwaInstall.isInstallable}
              isInstalled={pwaInstall.isInstalled}
              isIOS={pwaInstall.isIOS}
              onInstall={pwaInstall.install}
            />
          </div>

          {/* Unified 3-State Theme Switcher (Desktop/Tablet header; moved into drawer on <sm) */}
          <div className="hidden sm:inline-flex">
            <ThemeModeSegmentedControl
              value={preference}
              onChange={setPreference}
              bn={bn}
              compact
            />
          </div>

          {/* Bilingual Selector (বাংলা / EN) */}
          <div
            role="group"
            aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
            className="flex items-center p-0.5 bg-[var(--gs-bg-surface)] border border-[var(--gs-border)] rounded-md shrink-0"
          >
            <button
              type="button"
              onClick={() => updateLocale('bn')}
              aria-pressed={locale === 'bn'}
              className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                locale === 'bn'
                  ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]'
                  : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => updateLocale('en')}
              aria-pressed={locale === 'en'}
              className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                locale === 'en'
                  ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]'
                  : 'text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)]'
              }`}
            >
              EN
            </button>
          </div>

          {/* User Profile & Verified Session Popover */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-expanded={profileMenuOpen}
              aria-label={bn ? 'অপারেটর প্রোফাইল ও সেশন' : 'Operator profile and session menu'}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1.5 rounded-md border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-2 sm:px-2.5 py-1 text-xs text-[var(--gs-text-primary)] hover:border-[var(--accent-primary)] cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span className="hidden md:inline max-w-[120px] truncate font-medium">
                {formatRoleLabel(currentRole, bn)}
              </span>
              <ChevronDown className="hidden sm:inline h-3.5 w-3.5 text-[var(--gs-text-muted)]" aria-hidden="true" />
            </button>

            {profileMenuOpen && (
              <div
                ref={profileMenuRef}
                role="menu"
                tabIndex={-1}
                aria-label={bn ? 'অপারেটর প্রোফাইল মেনু' : 'Operator profile menu'}
                className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 z-[var(--z-dropdown)] sm:w-72 max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-xl border border-[var(--gs-border-strong)] bg-[var(--surface-elevated)] gs-card-elevated shadow-2xl text-xs focus:outline-none"
              >
                <div className="p-3.5 border-b border-[var(--gs-border)] space-y-1">
                  <div className="font-semibold text-[var(--gs-text-primary)] truncate gs-pii">{currentSub}</div>
                  <div className="text-[11px] text-[var(--gs-text-secondary)]">
                    {formatRoleLabel(currentRole, bn)} ({currentRole})
                  </div>
                  <div className="flex items-center gap-2 pt-1 text-[11px] font-mono">
                    <span className={mfaVerified ? 'text-[var(--status-success)]' : 'text-[var(--status-warning)]'}>
                      {mfaVerified ? 'MFA VERIFIED' : 'MFA CHECK PENDING'}
                    </span>
                    <span aria-hidden="true" className="text-[var(--gs-text-muted)]">·</span>
                    <span className="text-[var(--gs-text-muted)]">
                      {verifiedSession?.identity.roleSource || 'OIDC'}
                    </span>
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5">
                  {isModuleAuthorizedForPortal(assignedPortals, authorizedModules, 'executive', 'session') && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        navigateToSection('session');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-secondary)] cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[var(--gs-text-muted)]" />
                      <span>{bn ? 'যাচাইকৃত সেশন ও পরিচয়' : 'Verified Session & Identity'}</span>
                    </button>
                  )}
                  {isModuleAuthorizedForPortal(assignedPortals, authorizedModules, 'forensics', 'audit') && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        navigateToSection('audit');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-secondary)] cursor-pointer"
                    >
                      <Activity className="h-3.5 w-3.5 text-[var(--gs-text-muted)]" />
                      <span>{bn ? 'WORM অডিট লেজার' : 'WORM Audit Ledger'}</span>
                    </button>
                  )}
                  {hasCommandPortal && (
                    <a
                      href="/command"
                      role="menuitem"
                      onClick={(e) => {
                        if (!onOpenCommand || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        setProfileMenuOpen(false);
                        onOpenCommand();
                      }}
                      className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-secondary)]"
                    >
                      <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      <span>{bn ? COMMAND_PORTAL_META.nameBn : COMMAND_PORTAL_META.nameEn}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      if (onOpenDocs) onOpenDocs();
                      else window.location.assign('/docs');
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-secondary)] cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[var(--gs-text-muted)]" />
                    <span>{bn ? 'অপারেটর ম্যানুয়াল ও ডক্স' : 'Operator Manual & Docs'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onReturnToWebsite();
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-secondary)] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 text-[var(--gs-text-muted)]" />
                    <span>{bn ? 'পাবলিক সাইটে ফিরুন' : 'Return to Public Site'}</span>
                  </button>
                </div>

                <div className="border-t border-[var(--gs-border)] p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setSignOutDialogOpen(true);
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{bn ? 'সেশন সাইন আউট করুন' : 'Sign Out Session'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setSignOutAllDialogOpen(true);
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left font-medium text-red-700 dark:text-red-300 hover:bg-red-500/15 cursor-pointer"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>{bn ? 'সব ডিভাইস থেকে লগআউট' : 'Sign Out All Devices'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Tablet / Mobile Assigned Portal Quick Switcher Strip (hidden when <= 1 portal assigned) */}
      {showPortalSwitcher && (
        <nav
          aria-label={bn ? 'নির্ধারিত পোর্টাল সুইচার' : 'Assigned Portal Switcher'}
          className="lg:hidden border-b border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-3 sm:px-5 py-1.5 flex items-center gap-1.5 overflow-x-auto"
        >
          {visiblePortals.map((portal) => {
            const active = portal.id === activePortalId;
            return (
              <button
                key={portal.id}
                type="button"
                onClick={() => handleSelectPortal(portal.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                    : 'text-[var(--gs-text-secondary)] hover:bg-[var(--gs-bg-surface)] hover:text-[var(--gs-text-primary)]'
                }`}
              >
                {bn ? portal.shortBn : portal.shortEn}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2.5 right-2.5 bottom-0 h-0.5 bg-[var(--accent-primary)] rounded-full"
                  />
                )}
              </button>
            );
          })}
          {hasCommandPortal && (
            <a
              href="/command"
              onClick={(e) => {
                if (!onOpenCommand || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onOpenCommand();
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 text-[var(--gs-text-secondary)] hover:bg-[var(--gs-bg-surface)] hover:text-[var(--gs-text-primary)] inline-flex items-center"
            >
              {bn ? COMMAND_PORTAL_META.shortBn : COMMAND_PORTAL_META.shortEn}
            </a>
          )}
        </nav>
      )}

      {/* Main Workspace with Tablet Icon Rail (md) + Collapsible Desktop Sidebar (lg+) + Mobile Focus-Trapped Drawer */}
      <div className="flex-1 flex overflow-hidden">
        {/* Tablet compact icon rail (md: 768px–1023px) */}
        <aside
          aria-label={bn ? 'ট্যাবলেট নেভিগেশন রেল' : 'Tablet navigation rail'}
          className="hidden md:flex lg:hidden flex-col w-16 border-r border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] shrink-0"
        >
          {renderSidebarNav(true)}
        </aside>

        {/* Full / Collapsible Desktop Sidebar (lg+: 1024px+) */}
        <aside
          className={`hidden lg:flex lg:flex-col border-r border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] shrink-0 transition-[width] duration-200 ${
            sidebarCollapsed ? 'w-16' : 'w-64'
          }`}
        >
          {renderSidebarNav(sidebarCollapsed)}
        </aside>

        {mobileNavOpen && (
          <div id="console-mobile-drawer" className="fixed inset-0 z-[var(--z-drawer)] md:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <aside
              ref={mobileDrawerRef}
              role="dialog"
              aria-modal="true"
              tabIndex={-1}
              aria-label={bn ? 'প্ল্যাটফর্ম মডিউল নেভিগেশন' : 'Platform module navigation'}
              className="relative z-10 w-72 max-w-[85vw] bg-[var(--gs-bg-secondary)] border-r border-[var(--gs-border)] flex flex-col gs-safe-top gs-safe-bottom focus:outline-none"
            >
              <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--gs-border)] shrink-0">
                <span className="text-sm font-bold text-[var(--gs-text-primary)] truncate">
                  {bn ? activePortal.shortBn : activePortal.shortEn}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label={bn ? 'মেনু বন্ধ করুন' : 'Close menu'}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-[var(--gs-text-secondary)] hover:text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-surface)] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderSidebarNav(false, () => setMobileNavOpen(false))}
              <div className="sm:hidden border-t border-[var(--gs-border)] px-4 py-3 space-y-2.5 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--gs-text-secondary)]">
                    {bn ? 'থিম মোড' : 'Theme'}
                  </span>
                  <ThemeModeSegmentedControl
                    value={preference}
                    onChange={setPreference}
                    bn={bn}
                    compact
                  />
                </div>
                <PWAInstallButton
                  bn={bn}
                  isInstallable={pwaInstall.isInstallable}
                  isInstalled={pwaInstall.isInstalled}
                  isIOS={pwaInstall.isIOS}
                  onInstall={pwaInstall.install}
                />
              </div>
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <main
          id="gs-main-workspace"
          tabIndex={-1}
          className="flex-1 min-w-0 p-3.5 sm:p-5 overflow-y-auto space-y-4 gs-safe-bottom focus:outline-none"
        >
          {/* Mobile/Tablet Tenant Switcher */}
          <div className="flex lg:hidden items-center justify-between gap-2 rounded-lg border border-[var(--gs-border)] bg-[var(--gs-bg-surface)] px-3 py-2 text-xs">
            <label htmlFor="mobile-tenant-select" className="font-mono text-[var(--gs-text-muted)]">
              {bn ? 'সংস্থা:' : 'AGENCY:'}
            </label>
            <select
              id="mobile-tenant-select"
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="flex-1 bg-transparent font-medium text-[var(--gs-text-primary)] focus:outline-none min-h-[34px]"
            >
              {tenants.length === 0 ? (
                <option value="">{bn ? 'টেন্যান্ট নেই' : 'No Tenants'}</option>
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
              onClick={() => void loadTenants(isSuperAdmin)}
              aria-label={bn ? 'টেন্যান্ট তালিকা রিফ্রেশ করুন' : 'Refresh accessible tenants'}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-[var(--gs-text-muted)] hover:text-[var(--accent-primary)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingTenants ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Offline / API Degraded Indicator */}
          <OfflineIndicator bn={bn} apiOffline={systemHealth.status === 'offline'} />

          {/* L1–L5 Sovereign Data Classification Banner */}
          <ClassificationBanner
            level={
              activePortal.id === 'forensics' || activeSection === 'platform_admin'
                ? 'L5'
                : 'L4'
            }
            tenantLabel={activeTenantName || selectedTenantId}
            bn={bn}
          />

          {/* Unified Portal Workspace Header & Live Telemetry KPIs (only when portal is assigned) */}
          {activePortalAssigned && (
            <PortalWorkspaceBanner
              portal={activePortal}
              activeSection={activeSection}
              tenantId={selectedTenantId}
              tenantName={activeTenantName}
              bn={bn}
              summary={executiveSummary}
              summaryLoading={summaryLoading}
              summaryError={summaryError}
              authorizedModules={authorizedModules[activePortal.id] ?? []}
              onRefreshSummary={() => void refreshSummary()}
              onSelectSection={(sec) => navigateToSection(sec)}
            />
          )}

          {/* Assigned-Portal & Role-Protected Module Viewport */}
          <div className="gs-module-viewport space-y-5">
            {!activeSectionAuthorized ? (
              <PermissionDeniedState
                bn={bn}
                currentRole={formatRoleLabel(currentRole, bn)}
                requiredRoles={[]}
                onRefresh={() => void refreshSessionIdentity({ autoLand: false })}
                onReturn={
                  visiblePortals.length > 0
                    ? () => {
                        const fallbackSec = resolveDefaultSectionForAssignment(
                          assignedPortals,
                          authorizedModules,
                        );
                        if (fallbackSec) navigateToSection(fallbackSec);
                      }
                    : hasCommandPortal && onOpenCommand
                      ? () => onOpenCommand()
                      : undefined
                }
              />
            ) : (
              <>
                {/* DEDICATED AGENCY SELF-SERVICE & PLATFORM ADMINISTRATION WORKSPACES */}
                {activeSection === 'agency_workspace' && (
                  <AgencySelfServiceWorkspace {...liveModuleProps} />
                )}
                {activeSection === 'platform_admin' && (
                  <PlatformAdminWorkspace {...liveModuleProps} />
                )}

                {/* PHASE 1–8 CORE PANELS */}
                <Suspense
                  fallback={
                    <div className="p-8 text-xs font-mono text-[var(--text-secondary)]">
                      Loading workspace module...
                    </div>
                  }
                >
                  {activeSection === 'foundation' && (
                    <PlatformFoundationPanel locale={locale} initialSubTab="orgs_rbac" />
                  )}
                  {activeSection === 'asset_registry' && (
                    <NationalAssetRegistryPanel locale={locale} initialSubTab="inventory" />
                  )}
                  {activeSection === 'soc_siem' && (
                    <SocCoreSiemPanel locale={locale} initialSubTab="connectors" />
                  )}
                  {activeSection === 'detection_workbench' && (
                    <DetectionEngineeringPanel locale={locale} initialSubTab="library" />
                  )}
                  {activeSection === 'forensic_custody' && (
                    <ForensicCustodyPanel locale={locale} initialSubTab="evidence" />
                  )}
                  {activeSection === 'intel_vuln' && (
                    <ThreatIntelVulnPanel locale={locale} initialSubTab="feeds_iocs" />
                  )}
                  {activeSection === 'soar_approvals' && (
                    <SoarApprovalsPanel locale={locale} initialSubTab="playbooks" />
                  )}
                  {activeSection === 'sector_modules' && (
                    <SectorModulesPanel locale={locale} initialSubTab="cii_banking" />
                  )}
                  {activeSection === 'audit' && (
                    <PlatformFoundationPanel locale={locale} initialSubTab="audit" />
                  )}
                  {activeSection === 'session' && (
                    <PlatformFoundationPanel locale={locale} initialSubTab="session" />
                  )}
                </Suspense>

                {/* LIVE COMMAND CENTER */}
                {activeSection === 'threat_map' && <ThreatRadarView {...liveModuleProps} />}
                {activeSection === 'alerts' && <LiveAlertsWorkbench {...liveModuleProps} />}
                {activeSection === 'ciso_hub' && <CisoExecutiveView {...liveModuleProps} />}

                {/* LIVE THREAT INTEL */}
                {activeSection === 'dark_web_intel' && <DarkWebIntelView {...liveModuleProps} />}
                {activeSection === 'cirt_feed' && <CirtThreatFeedView {...liveModuleProps} />}
                {activeSection === 'asm_scanner' && <AttackSurfaceView {...liveModuleProps} />}

                {/* LIVE AI DETECTION & FIM */}
                {activeSection === 'ai_rule_builder' && <AiRuleBuilderView {...liveModuleProps} />}
                {activeSection === 'defacement_sim' && <DefacementSimulatorView {...liveModuleProps} />}
                {activeSection === 'deepfake_radar' && <DeepfakeRadarView {...liveModuleProps} />}
                {activeSection === 'rules' && <LiveSigmaRulesView {...liveModuleProps} />}

                {/* LIVE CRITICAL INFRASTRUCTURE */}
                {activeSection === 'scada_ics_defense' && <ScadaIcsDefenseView {...liveModuleProps} />}
                {activeSection === 'satellite_maritime' && <SatelliteMaritimeView {...liveModuleProps} />}
                {activeSection === 'bgp_dns_sentinel' && <BgpDnsSentinelView {...liveModuleProps} />}
                {activeSection === 'network_topology' && <NetworkTopologyView {...liveModuleProps} />}

                {/* LIVE PQC & SUPPLY CHAIN */}
                {activeSection === 'pqc_inventory' && <PqcInventoryView {...liveModuleProps} />}
                {activeSection === 'supply_chain_sbom' && <SupplyChainSbomView {...liveModuleProps} />}

                {/* LIVE SOC & SOAR OPS */}
                {activeSection === 'soar_playbooks' && <SoarPlaybooksView {...liveModuleProps} />}
                {activeSection === 'voice_dispatcher' && <VoiceDispatcherView {...liveModuleProps} />}
                {activeSection === 'terminal' && <SovereignCliTerminalView {...liveModuleProps} />}

                {/* LIVE GOVERNANCE, FORENSICS & PIPELINE VERIFICATION */}
                {activeSection === 'approvals' && <DualControlApprovalsView {...liveModuleProps} />}
                {activeSection === 'forensic_dossier' && <ForensicDossierView {...liveModuleProps} />}
                {activeSection === 'compliance' && <LiveComplianceLicenseView {...liveModuleProps} />}
                {activeSection === 'pilots' && <LivePilotReadinessView {...liveModuleProps} />}
                {activeSection === 'cyber_range' && <CyberRangeView {...liveModuleProps} />}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Global Command Palette (Ctrl+K / Cmd+K) */}
      <UnifiedCommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        bn={bn}
        theme={theme}
        roles={verifiedRoles}
        isPlatformAdmin={isSuperAdmin}
        assignedPortals={assignedPortals}
        authorizedModules={authorizedModules}
        assignments={activeNavAssignments}
        onRevalidatePrivileged={revalidatePrivilegedNavigation}
        onSelectSection={(sec) => navigateToSection(sec)}
        onSelectPortal={handleSelectPortal}
        onToggleTheme={toggleTheme}
        onToggleLocale={() => updateLocale((p) => (p === 'bn' ? 'en' : 'bn'))}
        onRefreshTenants={() => void loadTenants(isSuperAdmin)}
        onOpenDocs={onOpenDocs}
        onOpenCommand={onOpenCommand}
      />

      {/* Destructive Sign-Out Confirmation Dialog */}
      <ConfirmationDialog
        open={signOutDialogOpen}
        title={bn ? 'সেশন সাইন আউট নিশ্চিত করুন' : 'Confirm Session Sign Out'}
        description={
          bn
            ? 'সাইন আউট করলে আপনার বর্তমান যাচাইকৃত সেশন সার্ভারে বাতিল হবে এবং পুনরায় প্রবেশের জন্য প্রমাণীকরণ প্রয়োজন হবে।'
            : 'Signing out revokes your current verified session on the server. Re-entry will require authenticated sign-in.'
        }
        confirmLabel={bn ? 'সাইন আউট করুন' : 'Sign Out'}
        cancelLabel={bn ? 'বাতিল করুন' : 'Cancel'}
        destructive
        onCancel={() => setSignOutDialogOpen(false)}
        onConfirm={() => {
          setSignOutDialogOpen(false);
          void signOutUser();
        }}
      />

      {/* Global Sign-Out All Devices Confirmation Dialog */}
      <ConfirmationDialog
        open={signOutAllDialogOpen}
        title={bn ? 'সব ডিভাইস থেকে গ্লোবাল লগআউট' : 'Sign Out From All Devices'}
        description={
          bn
            ? 'এটি আপনার সকল সক্রিয় ব্রাউজার ও ডিভাইসের সেশন ও রিফ্রেশ টোকেন সার্ভারে অবিলম্বে বাতিল করবে।'
            : 'This immediately invalidates all active sessions and revokes refresh tokens across every browser and device.'
        }
        confirmLabel={bn ? 'সব ডিভাইস লগআউট' : 'Revoke All Devices'}
        cancelLabel={bn ? 'বাতিল করুন' : 'Cancel'}
        destructive
        onCancel={() => setSignOutAllDialogOpen(false)}
        onConfirm={() => {
          setSignOutAllDialogOpen(false);
          void signOutAllDevices('Operator requested global sign-out across all devices');
        }}
      />

      {/* Proactive Session Revoked & Idle Expiry Dialogs */}
      <SessionExpiryDialog
        open={sessionRevokedModalOpen || idleExpiringOpen}
        reason={sessionRevokedModalOpen ? 'revoked' : 'expiring'}
        bn={bn}
        onDismiss={sessionRevokedModalOpen ? undefined : dismissIdleExpiring}
        onSignOut={() => {
          setSessionRevokedModalOpen(false);
          dismissIdleExpiring();
          void signOutUser();
        }}
      />
    </div>
  );
};
