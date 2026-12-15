import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Server,
  FileText,
  Terminal,
  Activity,
  Layers,
  Sparkles,
  ArrowLeft,
  RefreshCw,
  Award,
  Database,
  UserCheck,
  Globe,
  BookOpen,
  Radio,
  Users,
  Zap,
  Crosshair,
  Scale,
  TrendingUp,
  Volume2,
  Cpu,
  PackageCheck,
  Gauge,
  Anchor,
  Video,
  Menu,
  X,
  Search,
} from 'lucide-react';
import { auth, requireVerifiedAuthUid, signOutUser } from '../../lib/firebase';
import {
  DEFAULT_PILOT_TENANT_ID,
  fetchVerifiedSession,
  listAccessibleTenants,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { SovereignAuthGate } from '../foundation/SovereignAuthGate';
import { PlatformFoundationPanel } from '../foundation/PlatformFoundationPanel';
import { NationalAssetRegistryPanel } from '../registry/NationalAssetRegistryPanel';
import { SocCoreSiemPanel } from '../siem/SocCoreSiemPanel';
import { DetectionEngineeringPanel } from '../detections/DetectionEngineeringPanel';
import { ForensicCustodyPanel } from '../forensics/ForensicCustodyPanel';
import { ThreatIntelVulnPanel } from '../intel/ThreatIntelVulnPanel';
import { SoarApprovalsPanel } from '../soar/SoarApprovalsPanel';
import { SectorModulesPanel } from '../sector/SectorModulesPanel';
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
  | 'session';

interface EnterpriseConsolePortalProps {
  onReturnToWebsite: () => void;
  onOpenDocs?: () => void;
  initialLocale?: 'bn' | 'en';
}

export const EnterpriseConsolePortal: React.FC<EnterpriseConsolePortalProps> = ({
  onReturnToWebsite,
  onOpenDocs,
  initialLocale = 'bn',
}) => {
  const [locale, setLocale] = useState<'bn' | 'en'>(initialLocale);
  const bn = locale === 'bn';

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [verifiedSession, setVerifiedSession] = useState<VerifiedSessionResponse | null>(null);

  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [loadingTenants, setLoadingTenants] = useState<boolean>(false);

  const [activeSection, setActiveSection] = useState<ConsoleSection>('foundation');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const authEpochRef = useRef(0);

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

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!active) return;
      const epoch = ++authEpochRef.current;
      setFirebaseUser(u);
      setAuthReady(true);
      if (!u || !u.emailVerified) {
        setVerifiedSession(null);
        setTenants([]);
        setSelectedTenantId('');
        setLoadingTenants(false);
      } else {
        void fetchVerifiedSession()
          .then((sess) => {
            if (!active || epoch !== authEpochRef.current || !auth.currentUser?.uid) return;
            setVerifiedSession(sess);
            void loadTenants(Boolean(sess.identity.isPlatformAdmin), epoch);
          })
          .catch(() => {
            if (active && epoch === authEpochRef.current) {
              setVerifiedSession(null);
            }
          });
      }
    });
    return () => {
      active = false;
      authEpochRef.current += 1;
      unsub();
    };
  }, [loadTenants]);

  const isSuperAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);
  const currentRole =
    verifiedSession?.identity.roles[0] ||
    (isSuperAdmin ? 'PLATFORM_SUPER_ADMIN' : 'SOC_ANALYST');
  const currentSub = verifiedSession?.identity.email || firebaseUser?.email || 'verified-operator';

  const activeTenantRecord = useMemo(
    () => tenants.find((t) => t.tenantId === selectedTenantId) || null,
    [tenants, selectedTenantId],
  );

  const activeTenantName = activeTenantRecord
    ? bn && activeTenantRecord.nameBn
      ? activeTenantRecord.nameBn
      : activeTenantRecord.nameEn
    : selectedTenantId || (bn ? 'কোনো টেন্যান্ট নির্বাচিত নয়' : 'No Tenant Selected');

  const liveModuleProps: LiveConsoleModuleProps = {
    tenantId: selectedTenantId,
    tenantName: activeTenantName,
    actorRole: currentRole,
    bn,
    verifiedSession,
    onNavigateTab: (tabId: string) => setActiveSection(tabId as ConsoleSection),
  };

  if (!authReady || !firebaseUser) {
    return (
      <SovereignAuthGate
        portalNameBn="এন্টারপ্রাইজ এসওসি কনসোল (Z2-SOC-Operations)"
        portalNameEn="Enterprise SOC Console (Z2-SOC-Operations)"
        trustZone="Z2-SOC-Operations"
        locale={locale}
        onToggleLocale={() => setLocale((p) => (p === 'bn' ? 'en' : 'bn'))}
        onReturnToWebsite={onReturnToWebsite}
        onOpenDocs={onOpenDocs}
        authReady={authReady}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0F1E] text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-800/80 bg-[#0D1426]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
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
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-slate-800/60 cursor-pointer shrink-0"
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shrink-0">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-sm font-bold tracking-tight text-slate-100">GovShield AI</span>
              <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-xs font-semibold text-cyan-300 hidden sm:inline">
                {bn ? 'SOC কনসোল' : 'SOC Console'}
              </span>
            </div>
            <div className="text-xs text-slate-400 truncate max-w-[180px] sm:max-w-md">
              {activeTenantName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Active Tenant Selector */}
          <div className="hidden lg:flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs">
            <span className="text-[11px] font-mono text-slate-400">TENANT:</span>
            <select
              aria-label={bn ? 'সক্রিয় টেন্যান্ট নির্বাচন করুন' : 'Select active tenant'}
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="bg-transparent text-xs font-mono text-cyan-300 focus:outline-none max-w-[180px]"
            >
              {tenants.length === 0 ? (
                <option value="" className="bg-[#0D1426]">
                  {bn ? 'টেন্যান্ট নেই' : 'No Tenants'}
                </option>
              ) : (
                tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId} className="bg-[#0D1426]">
                    {t.nameEn || t.tenantId}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={() => void loadTenants(isSuperAdmin)}
              aria-label={bn ? 'টেন্যান্ট তালিকা রিফ্রেশ করুন' : 'Refresh accessible tenants'}
              title={bn ? 'টেন্যান্ট তালিকা রিফ্রেশ করুন' : 'Refresh accessible tenants'}
              className="p-1 text-slate-400 hover:text-cyan-300 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingTenants ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Principal & Role summary */}
          <div className="hidden xl:flex items-center gap-2 rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs">
            <UserCheck className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="font-mono text-slate-200 max-w-[150px] truncate">{currentSub}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className={`font-mono text-[11px] font-semibold ${isSuperAdmin ? 'text-purple-300' : 'text-cyan-300'}`}>
              {currentRole}
            </span>
          </div>

          {/* Cross-Link: Direct National Command Portal Access */}
          <a
            href="/command"
            className="hidden md:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/40 hover:text-emerald-100 hover:border-emerald-400/70 transition-colors whitespace-nowrap"
          >
            <Server className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
          </a>

          {/* Unified Dual-Pill Language Selector */}
          <div
            role="group"
            aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
            className="flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md shrink-0"
          >
            <button
              type="button"
              onClick={() => setLocale('bn')}
              className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                locale === 'bn'
                  ? 'bg-[#162033] text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                locale === 'en'
                  ? 'bg-[#162033] text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              EN
            </button>
          </div>

          {onOpenDocs ? (
            <button
              type="button"
              onClick={onOpenDocs}
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>{bn ? 'ম্যানুয়াল' : 'Manual'}</span>
            </button>
          ) : (
            <a
              href="/docs"
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-300 hover:text-cyan-300 transition-colors whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>{bn ? 'ম্যানুয়াল' : 'Manual'}</span>
            </a>
          )}

          <button
            type="button"
            onClick={onReturnToWebsite}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{bn ? 'সাইটে ফিরুন' : 'Website'}</span>
          </button>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="min-h-[36px] rounded-md border border-rose-900/40 bg-rose-950/20 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-900/30 cursor-pointer whitespace-nowrap"
          >
            {bn ? 'সাইন আউট' : 'Sign Out'}
          </button>
        </div>
      </header>

      {/* Compact Trust Zone Demarcation Bar */}
      <div className="border-b border-slate-800 bg-[#090D1A] px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex items-center gap-2 text-slate-300">
          <span className="text-cyan-400 font-semibold">Z2-SOC-Operations</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-emerald-400">
            {bn ? 'সার্ভার-যাচাইকৃত সেশন' : 'Server-Verified Session'}
          </span>
        </div>
        <div className="hidden md:block text-slate-400">
          {bn
            ? 'OCSF-1.1 · WORM SHA-256 · ৪-আইজ SOAR · প্যাসিভ OT ও PQC'
            : 'OCSF-1.1 · WORM SHA-256 · 4-Eyes SOAR · Passive OT & PQC'}
        </div>
      </div>

      {/* Main Workspace with Responsive Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {(() => {
          const navGroups = [
            {
              categoryBn: '০. ফেজ ১–৮ কোর ওয়ার্কবেঞ্চ',
              categoryEn: '0. Phase 1–8 Core',
              items: [
                { id: 'foundation' as const, labelBn: 'টেন্যান্ট, RBAC ও AI গভর্নেন্স', labelEn: 'Tenant, RBAC & AI Gov', icon: ShieldCheck, code: 'P1' },
                { id: 'asset_registry' as const, labelBn: 'জাতীয় অ্যাসেট রেজিস্ট্রি', labelEn: 'National Asset Registry', icon: Database, code: 'P2' },
                { id: 'soc_siem' as const, labelBn: 'SOC কোর ও OCSF SIEM', labelEn: 'SOC Core & OCSF SIEM', icon: Server, code: 'P3' },
                { id: 'detection_workbench' as const, labelBn: 'ডিটেকশন ও AI রুল স্টুডিও', labelEn: 'Detection & AI Studio', icon: Sparkles, code: 'P4' },
                { id: 'forensic_custody' as const, labelBn: 'AI ফরেনসিক ও কাস্টডি', labelEn: 'AI Forensic Custody', icon: Scale, code: 'P5' },
                { id: 'intel_vuln' as const, labelBn: 'থ্রেট ইন্টেল ও CVE', labelEn: 'Threat Intel & Vulns', icon: Radio, code: 'P6' },
                { id: 'soar_approvals' as const, labelBn: 'SOAR ও ৪-আইজ অনুমোদন', labelEn: 'SOAR & 4-Eyes Control', icon: Zap, code: 'P7' },
                { id: 'sector_modules' as const, labelBn: 'সেক্টর মডিউল (CII · OT · PQC)', labelEn: 'Sector (CII · OT · PQC)', icon: Gauge, code: 'P8' },
                { id: 'audit' as const, labelBn: 'WORM অডিট চেইন ভেরিফায়ার', labelEn: 'WORM Audit Ledger', icon: Activity, code: 'WORM' },
                { id: 'session' as const, labelBn: 'যাচাইকৃত সেশন ও পরিচয়', labelEn: 'Verified Session', icon: KeyRound, code: 'ID' },
              ],
            },
            {
              categoryBn: '১. কমান্ড ও থ্রেট অপারেশনস',
              categoryEn: '1. Command & Threat Ops',
              items: [
                { id: 'threat_map' as const, labelBn: 'সাইবার থ্রেট র‍্যাডার', labelEn: 'Threat Radar Map', icon: Radio, code: '' },
                { id: 'alerts' as const, labelBn: 'অ্যালার্ট ওয়ার্কবেঞ্চ', labelEn: 'Alerts Workbench', icon: ShieldAlert, code: '' },
                { id: 'ciso_hub' as const, labelBn: 'সিআইএসও এক্সিকিউটিভ হাব', labelEn: 'CISO Executive Hub', icon: TrendingUp, code: '' },
              ],
            },
            {
              categoryBn: '২. থ্রেট ইন্টেল ও ডিটেকশন',
              categoryEn: '2. Intel & Detection',
              items: [
                { id: 'dark_web_intel' as const, labelBn: 'ডার্ক ওয়েব ও HIBP অডিট', labelEn: 'Dark Web & HIBP Audit', icon: Globe, code: '' },
                { id: 'cirt_feed' as const, labelBn: 'BGD CIRT থ্রেট হাব', labelEn: 'CIRT Threat Hub', icon: Shield, code: '' },
                { id: 'asm_scanner' as const, labelBn: 'লাইভ অ্যাটাক সারফেস ও CVE', labelEn: 'Live ASM & CVEs', icon: Globe, code: '' },
                { id: 'ai_rule_builder' as const, labelBn: 'এআই সিগমা রুল স্টুডিও', labelEn: 'AI Rule Builder', icon: Sparkles, code: '' },
                { id: 'defacement_sim' as const, labelBn: 'ওয়েব অখণ্ডতা ও FIM প্রোব', labelEn: 'Web Integrity & FIM', icon: Globe, code: '' },
                { id: 'deepfake_radar' as const, labelBn: 'ডিপফেক ও গুজব র‍্যাডার', labelEn: 'Deepfake & Disinfo', icon: Video, code: '' },
                { id: 'rules' as const, labelBn: 'সিগমা রুলস ইন্সপেক্টর', labelEn: 'Sigma Rules', icon: Layers, code: '' },
              ],
            },
            {
              categoryBn: '৩. ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার ও PQC',
              categoryEn: '3. Critical Infra & PQC',
              items: [
                { id: 'scada_ics_defense' as const, labelBn: 'পাওয়ার গ্রিড ও SCADA ডিফেন্স', labelEn: 'SCADA / ICS Defense', icon: Gauge, code: 'OT' },
                { id: 'satellite_maritime' as const, labelBn: 'স্যাটেলাইট ও বন্দর সেন্টিনেল', labelEn: 'Satellite & Port Radar', icon: Anchor, code: '' },
                { id: 'bgp_dns_sentinel' as const, labelBn: 'বিজিপি ও ডিএনএস সেন্টিনেল', labelEn: 'BGP & DNS Sentinel', icon: Radio, code: '' },
                { id: 'network_topology' as const, labelBn: 'জিরো-ট্রাস্ট টপোলজি', labelEn: 'Zero-Trust Topology', icon: Layers, code: '' },
                { id: 'pqc_inventory' as const, labelBn: 'কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC)', labelEn: 'Post-Quantum (PQC)', icon: Cpu, code: '' },
                { id: 'supply_chain_sbom' as const, labelBn: 'সাপ্লাই চেইন ও SBOM', labelEn: 'Supply Chain & SBOM', icon: PackageCheck, code: '' },
              ],
            },
            {
              categoryBn: '৪. SOAR, CLI ও গভর্নেন্স',
              categoryEn: '4. SOAR, CLI & Audit',
              items: [
                { id: 'soar_playbooks' as const, labelBn: 'এসওএআর অটোমেশন প্লেবুক', labelEn: 'SOAR Runbooks', icon: Zap, code: '' },
                { id: 'voice_dispatcher' as const, labelBn: 'এসওসি ভয়েস অ্যালার্ট', labelEn: 'SOC Voice Dispatcher', icon: Volume2, code: '' },
                { id: 'terminal' as const, labelBn: 'সভরেইন সিএলআই টার্মিনাল', labelEn: 'Sovereign CLI Terminal', icon: Terminal, code: '' },
                { id: 'approvals' as const, labelBn: 'ডুয়াল-কন্ট্রোল অনুমোদন', labelEn: 'Dual-Control Approvals', icon: Users, code: '4-Eyes' },
                { id: 'forensic_dossier' as const, labelBn: 'ডিজিটাল ফরেনসিক ডজিয়ার', labelEn: 'Court Evidence Dossier', icon: Scale, code: '' },
                { id: 'compliance' as const, labelBn: 'ISO 27001 ও অ্যাটাস্টেশন', labelEn: 'ISO 27001 & Attestation', icon: FileText, code: '' },
                { id: 'pilots' as const, labelBn: 'পাইলট রেডিনেস (G6)', labelEn: 'Pilot Readiness (G6)', icon: Award, code: 'G6' },
                { id: 'cyber_range' as const, labelBn: 'সাইবার রেঞ্জ ও ভেরিফিকেশন', labelEn: 'Cyber Range Verification', icon: Crosshair, code: '' },
              ],
            },
          ];

          const normalizedQuery = moduleFilter.trim().toLowerCase();
          const filteredGroups = navGroups
            .map((g) => ({
              ...g,
              items: normalizedQuery
                ? g.items.filter(
                    (it) =>
                      it.labelEn.toLowerCase().includes(normalizedQuery) ||
                      it.labelBn.toLowerCase().includes(normalizedQuery) ||
                      it.code.toLowerCase().includes(normalizedQuery),
                  )
                : g.items,
            }))
            .filter((g) => g.items.length > 0);

          const renderSidebarNav = (onSelect?: () => void) => (
            <div className="flex flex-col h-full">
              <div className="p-3 border-b border-slate-800/80">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="text"
                    value={moduleFilter}
                    onChange={(e) => setModuleFilter(e.target.value)}
                    aria-label={bn ? 'মডিউল খুঁজুন' : 'Filter console modules'}
                    placeholder={bn ? 'মডিউল খুঁজুন...' : 'Filter modules...'}
                    className="w-full rounded-md border border-slate-800 bg-[#111827] pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  {moduleFilter && (
                    <button
                      type="button"
                      onClick={() => setModuleFilter('')}
                      aria-label={bn ? 'ফিল্টার মুছুন' : 'Clear module filter'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <nav
                aria-label={bn ? 'এসওসি কনসোল নেভিগেশন' : 'SOC Console Navigation'}
                className="flex-1 p-3 space-y-4 overflow-y-auto"
              >
                {filteredGroups.map((group, gIdx) => (
                  <div key={gIdx} className="space-y-1">
                    <div className="px-2 py-1 text-[11px] font-mono text-slate-400 font-semibold border-b border-slate-800/80">
                      {bn ? group.categoryBn : group.categoryEn}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeSection === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setActiveSection(item.id);
                              onSelect?.();
                            }}
                            className={`w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors text-left cursor-pointer ${
                              active
                                ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 font-semibold'
                                : 'text-slate-300 border border-transparent hover:bg-slate-800/60 hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} aria-hidden="true" />
                              <span className="truncate">{bn ? item.labelBn : item.labelEn}</span>
                            </span>
                            {item.code && (
                              <span className={`text-[11px] font-mono shrink-0 ${active ? 'text-cyan-300' : 'text-slate-400'}`}>
                                {item.code}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </div>
          );

          return (
            <>
              <aside className="hidden lg:flex lg:flex-col w-64 border-r border-slate-800 bg-[#0B1120] shrink-0">
                {renderSidebarNav()}
              </aside>

              {mobileNavOpen && (
                <div id="console-mobile-drawer" className="fixed inset-0 z-50 lg:hidden flex">
                  <div
                    className="fixed inset-0 bg-slate-950/75"
                    onClick={() => setMobileNavOpen(false)}
                    aria-hidden="true"
                  />
                  <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0B1120] border-r border-slate-800 flex flex-col">
                    <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
                      <span className="text-sm font-bold text-slate-100">
                        {bn ? 'SOC মডিউল' : 'SOC Modules'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMobileNavOpen(false)}
                        aria-label={bn ? 'মেনু বন্ধ করুন' : 'Close menu'}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    {renderSidebarNav(() => setMobileNavOpen(false))}
                  </aside>
                </div>
              )}
            </>
          );
        })()}

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-5 overflow-y-auto space-y-5">
          {/* Mobile/Tablet Tenant Switcher */}
          <div className="flex lg:hidden items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-2 text-xs">
            <label htmlFor="mobile-tenant-select" className="font-mono text-slate-400">
              TENANT:
            </label>
            <select
              id="mobile-tenant-select"
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="flex-1 bg-transparent font-mono text-cyan-300 focus:outline-none min-h-[36px]"
            >
              {tenants.map((t) => (
                <option key={t.tenantId} value={t.tenantId} className="bg-[#0D1426]">
                  {t.nameEn || t.tenantId}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadTenants(isSuperAdmin)}
              aria-label={bn ? 'টেন্যান্ট তালিকা রিফ্রেশ করুন' : 'Refresh accessible tenants'}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-cyan-300 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingTenants ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* PHASE 1–8 CORE PANELS */}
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
        </main>
      </div>
    </div>
  );
};
