import React, { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Fingerprint,
  Inbox,
  Info,
  Lock,
  Monitor,
  Moon,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { ThemePreference, useTheme } from '../../context/ThemeContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { exportRowsToCsv } from '../../utils/enterpriseFormat';

export type SeverityLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

const SEVERITY_META: Record<
  SeverityLevel,
  { dotClass: string; textClass: string; en: string; bn: string }
> = {
  CRITICAL: {
    dotClass: 'bg-red-500',
    textClass: 'text-[var(--status-danger)]',
    en: 'Critical',
    bn: 'জরুরি',
  },
  HIGH: {
    dotClass: 'bg-orange-500',
    textClass: 'text-[var(--status-high)]',
    en: 'High',
    bn: 'উচ্চ',
  },
  MEDIUM: {
    dotClass: 'bg-amber-500',
    textClass: 'text-[var(--status-warning)]',
    en: 'Medium',
    bn: 'মাঝারি',
  },
  LOW: {
    dotClass: 'bg-blue-500',
    textClass: 'text-[var(--status-info)]',
    en: 'Low',
    bn: 'নিম্ন',
  },
  INFO: {
    dotClass: 'bg-slate-400',
    textClass: 'text-[var(--text-secondary)]',
    en: 'Info',
    bn: 'তথ্য',
  },
};

export const SeverityBadge: React.FC<{ level: SeverityLevel; bn?: boolean }> = ({
  level,
  bn = false,
}) => {
  const meta = SEVERITY_META[level] ?? SEVERITY_META.INFO;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums whitespace-nowrap ${meta.textClass}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${meta.dotClass}`} aria-hidden="true" />
      <span>{bn ? meta.bn : meta.en}</span>
    </span>
  );
};

export const StatusBadge: React.FC<{
  label: string;
  tone?: 'nominal' | 'warning' | 'critical' | 'info' | 'neutral';
}> = ({ label, tone = 'neutral' }) => {
  const toneClasses: Record<string, string> = {
    nominal: 'text-[var(--status-success)]',
    warning: 'text-[var(--status-warning)]',
    critical: 'text-[var(--status-danger)]',
    info: 'text-[var(--status-info)]',
    neutral: 'text-[var(--text-secondary)]',
  };
  const Icon =
    tone === 'nominal'
      ? CheckCircle2
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'critical'
          ? ShieldAlert
          : tone === 'info'
            ? Info
            : Clock;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${toneClasses[tone] ?? toneClasses.neutral}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export type SurfaceDensity = 'compact' | 'standard' | 'executive';

export interface MetricTileProps {
  label: string;
  value: string | number | null;
  sourceLabel: string;
  unavailableLabel?: string;
  tone?: 'default' | 'nominal' | 'warning' | 'critical' | 'info' | 'neutral';
  helper?: string;
  density?: SurfaceDensity;
}

export const MetricTile: React.FC<MetricTileProps> = ({
  label,
  value,
  sourceLabel,
  unavailableLabel = 'Data unavailable',
  tone = 'default',
  helper,
  density = 'standard',
}) => {
  const toneText: Record<NonNullable<MetricTileProps['tone']>, string> = {
    default: 'text-[var(--text-primary)]',
    neutral: 'text-[var(--text-primary)]',
    nominal: 'text-[var(--status-success)]',
    warning: 'text-[var(--status-warning)]',
    critical: 'text-[var(--status-danger)]',
    info: 'text-[var(--status-info)]',
  };

  const paddingClass =
    density === 'compact'
      ? 'px-3.5 py-2.5'
      : density === 'executive'
        ? 'px-5 py-4.5'
        : 'px-4 py-3.5';

  const valueSizeClass =
    density === 'compact'
      ? 'mt-1 text-xl'
      : density === 'executive'
        ? 'mt-2 text-3xl'
        : 'mt-1.5 text-2xl';

  return (
    <div className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated ${paddingClass}`}>
      <div className="text-xs font-medium text-[var(--text-secondary)] truncate">{label}</div>
      <div
        className={`${valueSizeClass} font-bold tabular-nums tracking-tight ${
          value === null ? 'text-sm font-medium text-[var(--text-muted)]' : toneText[tone]
        }`}
      >
        {value === null ? unavailableLabel : value}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--text-muted)] truncate">
        <span>{sourceLabel}</span>
        {helper && (
          <>
            <span aria-hidden="true">·</span>
            <span className="truncate">{helper}</span>
          </>
        )}
      </div>
    </div>
  );
};

export const WorkflowGuidanceBanner: React.FC<{
  title: string;
  description: string;
  steps?: string[];
  tone?: 'info' | 'warning' | 'nominal' | 'neutral';
  collapsible?: boolean;
  defaultExpanded?: boolean;
}> = ({
  title,
  description,
  steps,
  tone = 'info',
  collapsible = false,
  defaultExpanded = true,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const toneStyles: Record<string, string> = {
    info: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
    warning: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
    nominal: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
    neutral: 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-primary)]',
  };

  return (
    <section
      aria-label={title}
      className={`rounded-lg border px-4 py-2.5 space-y-2 gs-no-print ${toneStyles[tone] ?? toneStyles.info}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">{title}</h3>
            {(!collapsible || expanded) && (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{description}</p>
            )}
          </div>
        </div>
        {collapsible && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[28px] items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]/60 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        )}
      </div>
      {(!collapsible || expanded) && steps && steps.length > 0 && (
        <div
          role="list"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-6 text-xs font-medium text-[var(--text-secondary)]"
        >
          {steps.map((step, index) => (
            <div key={`${step}-${index}`} role="listitem" className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {index + 1}
              </span>
              <span>{step}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export const ModalDialog: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  closeLabel?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, subtitle, closeLabel = 'Close', maxWidthClass = 'max-w-xl', onClose, children }) => {
  const titleId = useId();
  const subtitleId = useId();
  const dialogRef = useFocusTrap<HTMLDivElement>(open, onClose);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} max-h-[90dvh] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] gs-card-elevated p-5 shadow-[var(--shadow-modal)] space-y-4 focus:outline-none gs-safe-bottom`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="space-y-0.5">
            <h3 id={titleId} className="text-base font-semibold text-[var(--text-primary)]">
              {title}
            </h3>
            {subtitle && (
              <p id={subtitleId} className="text-xs text-[var(--text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
};

export const ThemeModeSegmentedControl: React.FC<{
  value: ThemePreference;
  onChange: (next: ThemePreference) => void;
  bn?: boolean;
  compact?: boolean;
}> = ({ value, onChange, bn = false, compact = false }) => {
  const options: { id: ThemePreference; labelEn: string; labelBn: string; icon: React.ReactNode }[] = [
    { id: 'light', labelEn: 'Light', labelBn: 'লাইট', icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: 'dark', labelEn: 'Dark', labelBn: 'ডার্ক', icon: <Moon className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: 'system', labelEn: 'System', labelBn: 'সিস্টেম', icon: <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> },
  ];

  return (
    <div
      role="group"
      aria-label={bn ? 'থিম নির্বাচন করুন' : 'Select theme mode'}
      className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-0.5"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        const label = bn ? opt.labelBn : opt.labelEn;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            title={label}
            aria-label={label}
            className={`inline-flex min-h-[36px] min-w-[36px] sm:min-h-[28px] sm:min-w-[28px] items-center justify-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {opt.icon}
            {!compact && <span className="hidden xl:inline">{label}</span>}
          </button>
        );
      })}
    </div>
  );
};

export const ThemeSwitcher: React.FC<{
  bn?: boolean;
  compact?: boolean;
}> = ({ bn = false, compact = false }) => {
  const { preference, setPreference } = useTheme();
  return (
    <ThemeModeSegmentedControl
      value={preference}
      onChange={setPreference}
      bn={bn}
      compact={compact}
    />
  );
};

export const CodeViewer: React.FC<{
  code: string;
  title?: string;
  language?: string;
  maxHeightClass?: string;
  darkTerminal?: boolean;
}> = ({ code, title, language, maxHeightClass = 'max-h-80', darkTerminal = false }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div
      className={`rounded-lg border overflow-hidden ${
        darkTerminal
          ? 'gs-dark-terminal'
          : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]'
      }`}
    >
      {(title || language) && (
        <div
          className={`flex items-center justify-between gap-2 border-b px-3 py-2 text-xs ${
            darkTerminal
              ? 'gs-terminal-header'
              : 'border-[var(--border-subtle)] bg-[var(--surface)]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {title && (
              <span
                className={`font-mono font-semibold truncate ${
                  darkTerminal ? 'text-slate-100' : 'text-[var(--text-primary)]'
                }`}
              >
                {title}
              </span>
            )}
            {language && (
              <span
                className={`font-mono text-xs shrink-0 ${
                  darkTerminal ? 'gs-terminal-lang' : 'text-[var(--text-muted)]'
                }`}
              >
                {language}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={copied ? 'Copied' : 'Copy code'}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              darkTerminal
                ? copied
                  ? 'gs-terminal-copy-done'
                  : 'gs-terminal-copy'
                : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--status-success)]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      )}
      <pre
        className={`overflow-auto p-3.5 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words ${maxHeightClass} ${
          darkTerminal ? 'gs-terminal-code-neutral' : 'text-[var(--text-primary)]'
        }`}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
};

export function useChartTheme() {
  const { theme } = useTheme();
  return useMemo(() => {
    const isLight = theme === 'light';
    return {
      isLight,
      grid: isLight ? '#e2e8f0' : '#1e293b',
      axis: isLight ? '#475569' : '#94a3b8',
      tooltipBg: isLight ? '#ffffff' : '#162033',
      tooltipBorder: isLight ? '#cbd5e1' : '#334155',
      tooltipText: isLight ? '#0f172a' : '#f1f5f9',
      series: {
        primary: isLight ? '#059669' : '#10b981',
        success: isLight ? '#047857' : '#34d399',
        warning: isLight ? '#d97706' : '#f59e0b',
        danger: isLight ? '#dc2626' : '#ef4444',
        info: isLight ? '#0284c7' : '#38bdf8',
      },
    };
  }, [theme]);
}

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center">
    <Inbox className="mx-auto h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
    <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
    <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-secondary)]">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ErrorState: React.FC<{
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}> = ({ title, message, retryLabel, onRetry }) => (
  <div
    role="alert"
    className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
  >
    <div className="flex items-start gap-3">
      <AlertTriangle className="h-5 w-5 text-[var(--status-danger)] shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">{message}</p>
      </div>
    </div>
    {retryLabel && onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{retryLabel}</span>
      </button>
    )}
  </div>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div
    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
    aria-busy="true"
    aria-label="Loading content"
  >
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="h-9 rounded bg-[var(--surface-secondary)] opacity-75"
      />
    ))}
  </div>
);

export const PermissionDeniedState: React.FC<{
  bn?: boolean;
  title?: string;
  description?: string;
  requiredRoles?: string[];
  currentRole?: string;
  onReturn?: () => void;
  returnLabel?: string;
  onRefresh?: () => void;
  refreshLabel?: string;
}> = ({
  bn = false,
  title,
  description,
  requiredRoles = [],
  currentRole,
  onReturn,
  returnLabel,
  onRefresh,
  refreshLabel,
}) => (
  <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-6 max-w-2xl mx-auto">
    <div className="flex items-start gap-3">
      <Lock className="h-5 w-5 text-[var(--status-warning)] shrink-0 mt-0.5" aria-hidden="true" />
      <div className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {title || (bn ? 'অনুমতি সীমাবদ্ধ (RBAC নীতি)' : 'Access Restricted by Role Policy')}
        </h2>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {description ||
            (bn
              ? 'আপনার বর্তমান যাচাইকৃত ভূমিকার জন্য এই পোর্টাল বা মডিউলে প্রবেশাধিকার অনুমোদিত নয়। ব্যাকএন্ড সার্ভার প্রতিটি অনুরোধে অনুমোদন যাচাই করে।'
              : 'Your verified server role is not authorized for this portal or module. Backend authorization enforces access on every API request.')}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)] pt-1">
          {currentRole && (
            <span>
              {bn ? 'বর্তমান ভূমিকা:' : 'Active role:'} {currentRole}
            </span>
          )}
          {requiredRoles.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {bn ? 'প্রয়োজনীয় ভূমিকা:' : 'Required:'} {requiredRoles.join(', ')}
              </span>
            </>
          )}
        </div>
        {(onReturn || onRefresh) && (
          <div className="pt-2 flex flex-wrap items-center gap-2">
            {onReturn && (
              <button
                type="button"
                onClick={onReturn}
                className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer whitespace-nowrap"
              >
                {returnLabel || (bn ? 'অনুমোদিত পোর্টালে ফিরুন' : 'Return to Authorized Portal')}
              </button>
            )}
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] cursor-pointer whitespace-nowrap"
              >
                {refreshLabel || (bn ? 'অ্যাসাইনমেন্ট পুনরায় যাচাই করুন' : 'Refresh Assignments')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  </div>
);

export const ConfirmationDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useFocusTrap<HTMLDivElement>(open, onCancel);

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] gs-card-elevated p-5 shadow-[var(--shadow-modal)] focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 id={titleId} className="text-base font-semibold text-[var(--text-primary)]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label={cancelLabel}
            className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p id={descId} className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            data-autofocus={destructive ? 'true' : undefined}
            className="min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[40px] rounded-md px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              destructive
                ? 'bg-[var(--status-danger)] text-[var(--status-danger-fg)] hover:opacity-90'
                : 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  csvValue?: (row: T) => unknown;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  pageSize = 10,
  emptyTitle,
  emptyDescription,
  loading = false,
  csvFilename,
  exportLabel = 'Export CSV',
  selectable = false,
  bulkActions,
  density = 'standard',
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  pageSize?: number;
  emptyTitle: string;
  emptyDescription: string;
  loading?: boolean;
  csvFilename?: string;
  exportLabel?: string;
  selectable?: boolean;
  bulkActions?: (selectedIds: string[], clearSelection: () => void) => React.ReactNode;
  density?: SurfaceDensity;
}) {
  const cellPadClass =
    density === 'compact'
      ? 'px-3 py-1.5'
      : density === 'executive'
        ? 'px-4 py-3'
        : 'px-3.5 py-2.5';
  const [page, setPage] = useState(0);
  const [sortState, setSortState] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const sortedRows = useMemo(() => {
    if (!sortState) return rows;
    const col = columns.find((c) => c.key === sortState.key);
    if (!col || !col.sortValue) return rows;
    const getVal = col.sortValue;
    return [...rows].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
      }
      return sortState.dir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, sortState]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const clampedPage = Math.min(page, totalPages - 1);

  const visibleRows = useMemo(
    () => sortedRows.slice(clampedPage * pageSize, (clampedPage + 1) * pageSize),
    [sortedRows, clampedPage, pageSize],
  );

  const toggleSort = (key: string) => {
    setSortState((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' };
      if (prev.dir === 'asc') return { key, dir: 'desc' };
      return null;
    });
  };

  const handleExport = () => {
    if (!csvFilename) return;
    const exportCols = columns.filter((c) => c.csvValue || c.sortValue);
    const colsToUse = exportCols.length > 0 ? exportCols : columns;
    exportRowsToCsv(
      csvFilename,
      colsToUse.map((c) => c.header),
      sortedRows.map((row) =>
        colsToUse.map((c) => (c.csvValue ? c.csvValue(row) : c.sortValue ? c.sortValue(row) : '')),
      ),
    );
  };

  const allVisibleSelected =
    selectable && visibleRows.length > 0 && visibleRows.every((r) => selectedKeys.includes(rowKey(r)));

  const toggleAllVisible = () => {
    const visibleIds = visibleRows.map(rowKey);
    if (allVisibleSelected) {
      setSelectedKeys((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedKeys((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedKeys((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
      {(csvFilename || (selectable && selectedKeys.length > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3.5 py-2 text-xs gs-no-print">
          <div className="flex flex-wrap items-center gap-2">
            {selectable && selectedKeys.length > 0 && (
              <>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {selectedKeys.length} selected
                </span>
                {bulkActions?.(selectedKeys, () => setSelectedKeys([]))}
                <button
                  type="button"
                  onClick={() => setSelectedKeys([])}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>
          {csvFilename && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exportLabel}</span>
            </button>
          )}
        </div>
      )}
      {/* Mobile Responsive Card List (<md: eliminates forced horizontal scroll while preserving every column) */}
      <div className="md:hidden divide-y divide-[var(--border-subtle)]">
        {visibleRows.map((row) => {
          const id = rowKey(row);
          const isSelected = selectedKeys.includes(id);
          return (
            <div
              key={id}
              className={`p-3.5 space-y-2 text-xs transition-colors ${
                isSelected ? 'bg-[var(--accent-subtle)]' : ''
              }`}
            >
              {selectable && (
                <label className="inline-flex min-h-[36px] items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleOne(id)}
                    aria-label={`Select row ${id}`}
                    className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <span>Select</span>
                </label>
              )}
              <dl className="grid grid-cols-1 gap-1.5">
                {columns.map((col) => (
                  <div
                    key={col.key}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-0.5 border-b border-[var(--border-subtle)]/50 last:border-b-0"
                  >
                    <dt className="text-xs font-medium text-[var(--text-muted)] shrink-0">
                      {col.header}
                    </dt>
                    <dd className="text-xs text-[var(--text-primary)] text-right break-words min-w-0">
                      {col.render(row)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </div>

      {/* Tablet & Desktop Sortable Data Table (md+) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--text-secondary)]">
              {selectable && (
                <th scope="col" className={`w-10 ${cellPadClass}`}>
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    aria-label="Select all rows on page"
                    className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                </th>
              )}
              {columns.map((col) => {
                const isSorted = sortState?.key === col.key;
                const ariaSort = isSorted
                  ? sortState?.dir === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : col.sortable && col.sortValue
                    ? 'none'
                    : undefined;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort}
                    className={`${cellPadClass} whitespace-nowrap ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                  >
                    {col.sortable && col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 cursor-pointer hover:text-[var(--text-primary)] transition-colors ${col.align === 'right' ? 'flex-row-reverse' : ''}`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortState?.dir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
            {visibleRows.map((row) => {
              const id = rowKey(row);
              const isSelected = selectedKeys.includes(id);
              return (
                <tr
                  key={id}
                  className={`hover:bg-[var(--surface-secondary)]/60 transition-colors ${
                    isSelected ? 'bg-[var(--accent-subtle)]' : ''
                  }`}
                >
                  {selectable && (
                    <td className={cellPadClass}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleOne(id)}
                        aria-label={`Select row ${id}`}
                        className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`${cellPadClass} text-[var(--text-primary)] ${col.align === 'right' ? 'text-right tabular-nums' : 'text-left'}`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-secondary)] gs-no-print">
          <span className="tabular-nums">
            {clampedPage + 1} / {totalPages} ({sortedRows.length})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={clampedPage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={clampedPage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const FilterPanel: React.FC<{
  searchValue: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder: string;
  options?: { id: string; label: string }[];
  activeOption?: string;
  onOptionChange?: (id: string) => void;
}> = ({ searchValue, onSearchChange, searchPlaceholder, options, activeOption, onOptionChange }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="relative flex-1 max-w-md">
      <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input
        type="text"
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={searchPlaceholder}
        aria-label={searchPlaceholder}
        className="w-full min-h-[44px] sm:min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] pl-9 pr-3 py-1.5 text-base sm:text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
      />
    </div>
    {options && onOptionChange && (
      <div className="flex flex-wrap items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-1">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onOptionChange(opt.id)}
            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeOption === opt.id
                ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    )}
  </div>
);

export const TimelineList: React.FC<{
  items: { id: string; timestamp: string; title: string; detail: string; actor?: string }[];
  emptyText: string;
}> = ({ items, emptyText }) => {
  if (items.length === 0) {
    return <p className="text-xs text-[var(--text-muted)] py-4">{emptyText}</p>;
  }
  return (
    <ol className="space-y-3 border-l border-[var(--border-strong)] pl-4 ml-1.5">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] bg-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)] tabular-nums">
            <Clock className="h-3 w-3" aria-hidden="true" />
            <span>{item.timestamp}</span>
            {item.actor && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.actor}</span>
              </>
            )}
          </div>
          <div className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">{item.title}</div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{item.detail}</p>
        </li>
      ))}
    </ol>
  );
};

export const EvidenceCard: React.FC<{
  evidenceId: string;
  caseId: string;
  source: string;
  acquiredAt: string;
  acquiredBy: string;
  sha256: string;
  verified: boolean;
  bn?: boolean;
}> = ({ evidenceId, caseId, source, acquiredAt, acquiredBy, sha256, verified, bn = false }) => (
  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <div className="text-xs font-semibold font-mono text-[var(--text-primary)] truncate">
        {evidenceId} · {caseId}
      </div>
      <span className={`inline-flex items-center gap-1 text-xs font-medium ${verified ? 'text-[var(--status-success)]' : 'text-[var(--status-warning)]'}`}>
        {verified ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
        <span>{verified ? (bn ? 'অখণ্ডতা যাচাইকৃত' : 'Hash Verified') : (bn ? 'যাচাই অপেক্ষমাণ' : 'Pending Verification')}</span>
      </span>
    </div>
    <div className="text-xs text-[var(--text-secondary)]">
      {source} · {acquiredBy} · <span className="font-mono tabular-nums">{acquiredAt}</span>
    </div>
    <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] break-all">
      <Fingerprint className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>SHA-256: {sha256}</span>
    </div>
  </div>
);

export const ApprovalPanel: React.FC<{
  requester: string;
  approver?: string;
  justification: string;
  timestamp: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  auditRef?: string;
  bn?: boolean;
}> = ({ requester, approver, justification, timestamp, status, auditRef, bn = false }) => (
  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2">
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="font-semibold text-[var(--text-primary)]">
        {bn ? '৪-আইজ অনুমোদন রেকর্ড' : 'Four-Eyes Approval Record'}
      </span>
      <StatusBadge
        label={status}
        tone={status === 'APPROVED' ? 'nominal' : status === 'REJECTED' ? 'critical' : 'warning'}
      />
    </div>
    <p className="text-xs text-[var(--text-secondary)]">{justification}</p>
    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)] tabular-nums">
      <span>{bn ? 'অনুরোধকারী:' : 'Requester:'} {requester}</span>
      {approver && (
        <>
          <span aria-hidden="true">·</span>
          <span>{bn ? 'অনুমোদনকারী:' : 'Approver:'} {approver}</span>
        </>
      )}
      <span aria-hidden="true">·</span>
      <span>{timestamp}</span>
      {auditRef && (
        <>
          <span aria-hidden="true">·</span>
          <span>WORM: {auditRef}</span>
        </>
      )}
    </div>
  </div>
);

export const ChartPanel: React.FC<{
  title: string;
  source: string;
  timeRange: string;
  lastUpdated?: string | null;
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyLabel?: string;
  children: React.ReactNode;
}> = ({
  title,
  source,
  timeRange,
  lastUpdated,
  loading = false,
  error = null,
  empty = false,
  emptyLabel = 'Awaiting telemetry',
  children,
}) => (
  <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)] tabular-nums">
        <span>{source}</span>
        <span aria-hidden="true">·</span>
        <span>{timeRange}</span>
        {lastUpdated && (
          <>
            <span aria-hidden="true">·</span>
            <span>{lastUpdated}</span>
          </>
        )}
      </div>
    </div>
    <div className="pt-3">
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState title={title} message={error} />
      ) : empty ? (
        <EmptyState title={title} description={emptyLabel} />
      ) : (
        children
      )}
    </div>
  </section>
);

export const AuditTrailSummary: React.FC<{
  checkedCount: number;
  status: 'VERIFIED' | 'TAMPER_DETECTED' | 'UNVERIFIED';
  headHash?: string;
  bn?: boolean;
}> = ({ checkedCount, status, headHash, bn = false }) => (
  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
    <div className="flex items-center gap-2">
      <CheckCircle2
        className={`h-4 w-4 ${
          status === 'VERIFIED'
            ? 'text-[var(--status-success)]'
            : status === 'TAMPER_DETECTED'
              ? 'text-[var(--status-danger)]'
              : 'text-[var(--text-muted)]'
        }`}
        aria-hidden="true"
      />
      <span className="font-semibold text-[var(--text-primary)]">
        {bn ? 'WORM অডিট চেইন:' : 'WORM Audit Chain:'} {status}
      </span>
      <span className="text-[var(--text-muted)] tabular-nums">
        ({checkedCount} {bn ? 'রেকর্ড' : 'entries'})
      </span>
    </div>
    {headHash && (
      <span className="font-mono text-xs text-[var(--text-muted)] truncate max-w-xs">
        HEAD: {headHash.slice(0, 16)}…
      </span>
    )}
  </div>
);
