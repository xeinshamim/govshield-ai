import React from 'react';

interface MetaStripProps {
  items: string[];
  className?: string;
}

export function MetaStrip({ items, className = '' }: MetaStripProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-y-3 gap-x-6 text-xs sm:text-sm text-slate-300 ${className}`}
    >
      {items.map((item, idx) => (
        <React.Fragment key={item}>
          <span className="tabular-nums">{item}</span>
          {idx < items.length - 1 ? (
            <span aria-hidden="true" className="text-slate-600 hidden sm:inline">
              ·
            </span>
          ) : null}
        </React.Fragment>
      ))}
    </div>
  );
}
