import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ExecutivePlatformSummary } from '../../lib/sectorStore';
import {
  CanonicalPortalId,
  isModuleAuthorizedForPortal,
  resolvePortalForSection,
} from '../../localization/platformCatalog';
import type { ConsoleSection } from './EnterpriseConsolePortal';
import { useFocusTrap } from '../../hooks/useFocusTrap';

export interface LiveSystemHealth {
  status: 'online' | 'degraded' | 'offline' | 'checking';
  backendMode?: string;
  checkedAtIso?: string;
  streamEventsCount: number;
  errorMessage?: string;
}

interface NotificationCenterPopoverProps {
  open: boolean;
  onClose: () => void;
  bn: boolean;
  health: LiveSystemHealth;
  summary: ExecutivePlatformSummary | null;
  summaryError: string | null;
  assignedPortals?: CanonicalPortalId[];
  authorizedModules?: Partial<Record<CanonicalPortalId, string[]>>;
  onRefresh: () => void;
  onNavigateSection: (section: ConsoleSection) => void;
}

export const NotificationCenterPopover: React.FC<NotificationCenterPopoverProps> = ({
  open,
  onClose,
  bn,
  health,
  summary,
  summaryError,
  assignedPortals = [],
  authorizedModules = {},
  onRefresh,
  onNavigateSection,
}) => {
  const panelRef = useFocusTrap<HTMLDivElement>(open, onClose);

  useEffect(() => {
    if (!open) return;
    const onPointerOutside = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('pointerdown', onPointerOutside);
    return () => {
      document.removeEventListener('pointerdown', onPointerOutside);
    };
  }, [open, onClose, panelRef]);

  if (!open) return null;

  const items: {
    id: string;
    tone: 'critical' | 'warning' | 'nominal' | 'info';
    title: string;
    detail: string;
    target?: ConsoleSection;
  }[] = [];

  const canTargetSection = (sec: ConsoleSection): ConsoleSection | undefined => {
    const portalId = resolvePortalForSection(sec);
    return isModuleAuthorizedForPortal(assignedPortals, authorizedModules, portalId, sec)
      ? sec
      : undefined;
  };

  if (health.status === 'offline') {
    items.push({
      id: 'health-offline',
      tone: 'critical',
      title: bn ? 'ব্যাকএন্ড হেলথ প্রোব অফলাইন' : 'Backend Health Probe Offline',
      detail:
        health.errorMessage ||
        (bn
          ? 'কোর টেলিমেট্রি হেলথ সার্ভিসে সংযোগ স্থাপন করা যায়নি। স্বয়ংক্রিয়ভাবে পুনরায় চেষ্টা চলছে।'
          : 'Core telemetry health service is unreachable. Retrying automatically.'),
    });
  } else if (health.status === 'online') {
    items.push({
      id: 'health-online',
      tone: 'nominal',
      title: bn ? 'কোর API ও ইভেন্ট স্ট্রিম সক্রিয়' : 'Core API & Event Stream Reachable',
      detail: bn
        ? `সর্বশেষ যাচাই: ${health.checkedAtIso || '—'} · স্ট্রিম স্ন্যাপশট: ${health.streamEventsCount}`
        : `Last verified: ${health.checkedAtIso || '—'} · Stream snapshots: ${health.streamEventsCount}`,
      target: canTargetSection('soc_siem'),
    });
  }

  if (summary) {
    if (summary.soc.criticalOpenAlerts > 0) {
      items.push({
        id: 'crit-alerts',
        tone: 'critical',
        title: bn
          ? `${summary.soc.criticalOpenAlerts}টি জরুরি অ্যালার্ট অমীমাংসিত`
          : `${summary.soc.criticalOpenAlerts} Critical Alerts Open`,
        detail: bn
          ? `মোট খোলা অ্যালার্ট: ${summary.soc.openAlerts} · খোলা ইনসিডেন্ট: ${summary.soc.openIncidents}`
          : `Total open alerts: ${summary.soc.openAlerts} · Active incidents: ${summary.soc.openIncidents}`,
        target: canTargetSection('alerts'),
      });
    }

    if (summary.soc.auditChainStatus === 'TAMPER_DETECTED') {
      items.push({
        id: 'worm-tamper',
        tone: 'critical',
        title: bn ? 'WORM অডিট চেইনে অসঙ্গতি শনাক্ত' : 'WORM Audit Chain Tamper Alert',
        detail: bn
          ? 'অডিট লেজার তাৎক্ষণিক যাচাই ও ফরেনসিক পর্যালোচনা প্রয়োজন।'
          : 'Immediate audit ledger verification and forensic review required.',
        target: canTargetSection('audit'),
      });
    } else {
      items.push({
        id: 'worm-ok',
        tone: 'nominal',
        title: bn ? 'WORM অডিট চেইন যাচাইকৃত' : 'WORM Audit Chain Verified',
        detail: bn
          ? `${summary.soc.auditEventsCount}টি অপরিবর্তনীয় ইভেন্ট অখণ্ড আছে।`
          : `${summary.soc.auditEventsCount} immutable ledger events verified intact.`,
        target: canTargetSection('audit'),
      });
    }

    if (summary.sector.otAnomaliesDetected > 0) {
      items.push({
        id: 'ot-anomaly',
        tone: 'warning',
        title: bn
          ? `${summary.sector.otAnomaliesDetected}টি প্যাসিভ OT/SCADA অসঙ্গতি`
          : `${summary.sector.otAnomaliesDetected} Passive OT/SCADA Anomalies`,
        detail: bn
          ? 'প্যাসিভ মনিটরিং মোড সক্রিয়; কোনো অ্যাক্টিভ PLC কমান্ড অনুমোদিত নয়।'
          : 'Passive monitoring enforced; active PLC writes blocked by safety interlock.',
        target: canTargetSection('scada_ics_defense'),
      });
    }
  } else if (summaryError) {
    items.push({
      id: 'summary-unavailable',
      tone: 'warning',
      title: bn ? 'টেন্যান্ট টেলিমেট্রি অনুপলব্ধ' : 'Tenant Telemetry Unavailable',
      detail: summaryError,
      target: canTargetSection('foundation'),
    });
  }

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-[var(--z-dropdown)] bg-slate-950/50 backdrop-blur-[1px] sm:hidden"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={bn ? 'সিস্টেম নোটিফিকেশন কেন্দ্র' : 'System Notification Center'}
        className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 z-[var(--z-dropdown)] sm:w-[340px] max-h-[calc(100dvh-5.5rem)] flex flex-col rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] gs-card-elevated shadow-2xl overflow-hidden focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5 shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{bn ? 'রিয়েল-টাইম নোটিফিকেশন' : 'Live Notifications'}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              aria-label={bn ? 'রিফ্রেশ করুন' : 'Refresh notifications'}
              className="min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-autofocus="true"
              onClick={onClose}
              aria-label={bn ? 'বন্ধ করুন' : 'Close notifications'}
              className="min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
        {items.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-muted)]">
            {bn ? 'টেলিমেট্রি সংকেতের জন্য অপেক্ষা করা হচ্ছে।' : 'Awaiting live backend telemetry signals.'}
          </div>
        ) : (
          items.map((item) => {
            const Icon =
              item.tone === 'critical'
                ? ShieldAlert
                : item.tone === 'warning'
                  ? AlertTriangle
                  : item.tone === 'nominal'
                    ? ShieldCheck
                    : Radio;
            const iconColor =
              item.tone === 'critical'
                ? 'text-[var(--status-danger)]'
                : item.tone === 'warning'
                  ? 'text-[var(--status-warning)]'
                  : item.tone === 'nominal'
                    ? 'text-[var(--status-success)]'
                    : 'text-[var(--status-info)]';
            return (
              <button
                key={item.id}
                type="button"
                disabled={!item.target}
                onClick={() => {
                  if (item.target) {
                    onNavigateSection(item.target);
                    onClose();
                  }
                }}
                className="w-full px-3.5 py-3 text-left hover:bg-[var(--surface-secondary)] transition-colors flex items-start gap-2.5 cursor-pointer disabled:cursor-default"
              >
                <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {item.detail}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3.5 py-2 flex items-center justify-between text-[11px] text-[var(--text-muted)] shrink-0">
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3 text-[var(--status-success)]" aria-hidden="true" />
          <span>{bn ? 'কোনো সিমুলেটেড অ্যালার্ট নেই' : 'Live backend signals only'}</span>
        </span>
        <span className="font-mono tabular-nums">{health.checkedAtIso ? health.checkedAtIso.slice(11, 19) : '—'}</span>
      </div>
    </div>
    </>
  );
};
