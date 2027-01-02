import React from 'react';
import Link from 'next/link';

interface SectionHeaderProps {
  kicker: string;
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}

export function SectionHeader({
  kicker,
  title,
  description,
  actionHref,
  actionLabel,
}: SectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="max-w-2xl space-y-2.5">
        <div className="text-xs font-mono text-[var(--text-muted)]">
          {kicker}
        </div>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] leading-[1.15] text-balance">
          {title}
        </h2>
        {description ? (
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.65] max-w-[65ch] text-pretty">
            {description}
          </p>
        ) : null}
      </div>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
