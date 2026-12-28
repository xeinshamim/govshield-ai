'use client';

import React, { useId } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  Info,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';

export type ConsoleSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
export type ConsoleTone = 'nominal' | 'warning' | 'critical' | 'info' | 'neutral';

const SEVERITY_META: Record<
  ConsoleSeverity,
  { dotClass: string; textClass: string; en: string; bn: string }
> = {
  CRITICAL: {
    dotClass: 'bg-[var(--status-danger)]',
    textClass: 'text-[var(--status-danger)]',
    en: 'Critical',
    bn: 'জরুরি',
  },
  HIGH: {
    dotClass: 'bg-[var(--status-high)]',
    textClass: 'text-[var(--status-high)]',
    en: 'High',
    bn: 'উচ্চ',
  },
  MEDIUM: {
    dotClass: 'bg-[var(--status-warning)]',
    textClass: 'text-[var(--status-warning)]',
    en: 'Medium',
    bn: 'মাঝারি',
  },
  LOW: {
    dotClass: 'bg-[var(--status-info)]',
    textClass: 'text-[var(--status-info)]',
    en: 'Low',
    bn: 'নিম্ন',
  },
  INFO: {
    dotClass: 'bg-[var(--text-muted)]',
    textClass: 'text-[var(--text-secondary)]',
    en: 'Info',
    bn: 'তথ্য',
  },
};

export function ConsoleSeverityBadge({
  level,
  label,
  bn = false,
}: {
  level: ConsoleSeverity | Lowercase<ConsoleSeverity>;
  label?: string;
  bn?: boolean;
}) {
  const normalized = level.toUpperCase() as ConsoleSeverity;
  const meta = SEVERITY_META[normalized] ?? SEVERITY_META.INFO;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums whitespace-nowrap ${meta.textClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${meta.dotClass}`} aria-hidden="true" />
      <span>{label ?? (bn ? meta.bn : meta.en)}</span>
    </span>
  );
}

export function ConsoleStatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: ConsoleTone;
}) {
  const toneClasses: Record<ConsoleTone, string> = {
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
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${toneClasses[tone]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ConsoleMetricTile({
  label,
  value,
  helper,
  tone = 'neutral',
  compact = false,
}: {
  label: string;
  value: string | number;
  helper?: string;
  tone?: ConsoleTone;
  compact?: boolean;
}) {
  const valueTone: Record<ConsoleTone, string> = {
    neutral: 'text-[var(--text-primary)]',
    nominal: 'text-[var(--status-success)]',
    warning: 'text-[var(--status-warning)]',
    critical: 'text-[var(--status-danger)]',
    info: 'text-[var(--status-info)]',
  };

  return (
    <div
      className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
      }`}
    >
      <div className="text-xs font-medium text-[var(--text-secondary)] truncate">{label}</div>
      <div
        className={`${compact ? 'mt-1 text-xl' : 'mt-1.5 text-2xl'} font-bold tabular-nums tracking-tight ${valueTone[tone]}`}
      >
        {value}
      </div>
      {helper && (
        <div className="mt-1 text-xs text-[var(--text-muted)] truncate">{helper}</div>
      )}
    </div>
  );
}

export function ConsoleEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center">
      <Inbox className="mx-auto h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
      <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-secondary)] leading-relaxed">
        {description}
      </p>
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
}

export function ConsoleErrorState({
  title,
  message,
  retryLabel,
  onRetry,
}: {
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="h-5 w-5 text-[var(--status-danger)] shrink-0 mt-0.5"
          aria-hidden="true"
        />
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
}

export function ConsoleLoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2.5"
      aria-busy="true"
      aria-label="Loading content"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-9 rounded-md bg-[var(--surface-secondary)] opacity-75"
        />
      ))}
    </div>
  );
}

export function ConsoleModalDialog({
  open,
  title,
  subtitle,
  closeLabel = 'Close',
  maxWidthClass = 'max-w-xl',
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  closeLabel?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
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
}
