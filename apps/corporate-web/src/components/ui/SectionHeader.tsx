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
        <div className="text-xs font-mono text-cyan-400">{kicker}</div>
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-100 leading-tight">{title}</h2>
        {description ? (
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="text-sm font-semibold text-cyan-400 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
