import type React from 'react';
import {
  Activity,
  Anchor,
  Award,
  Cpu,
  Crosshair,
  Database,
  FileText,
  Gauge,
  Globe,
  KeyRound,
  Layers,
  PackageCheck,
  Radio,
  Scale,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  TrendingUp,
  Users,
  Video,
  Volume2,
  Zap,
} from 'lucide-react';
import { MODULE_CATALOG } from '../../localization/platformCatalog';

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

export const SECTION_ICONS: Record<ConsoleSection, React.FC<{ className?: string }>> = {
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

export function resolveInitialSection(subpath?: string): ConsoleSection {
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
