import React from 'react';

export function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-sm font-semibold text-[var(--text-primary)] pt-2 border-t border-[var(--border-subtle)]/70">
      {children}
    </h3>
  );
}

export function Paragraph({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-[72ch]">
      {children}
    </p>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-secondary)] max-w-[72ch]">
      {items.map((item) => (
        <li key={item} className="leading-relaxed">
          {item}
        </li>
      ))}
    </ul>
  );
}

export function StepList({ steps }: { steps: { title: string; detail: string }[] }) {
  return (
    <ol className="space-y-2.5 max-w-[72ch]">
      {steps.map((step, idx) => (
        <li
          key={step.title}
          className="flex items-start gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3"
        >
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {idx + 1}
          </span>
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-[var(--text-primary)]">{step.title}</div>
            <div className="text-[var(--text-secondary)] leading-relaxed">{step.detail}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function SpecTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--surface)]">
      <table className="w-full text-left text-xs">
        <thead className="bg-[var(--surface-secondary)] text-[var(--text-primary)] font-mono">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="px-3 py-2 border-b border-[var(--border-subtle)] whitespace-nowrap"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
          {rows.map((row, rIdx) => (
            <tr key={`${row[0]}-${rIdx}`}>
              {row.map((cell, cIdx) => (
                <td
                  key={`${rIdx}-${cIdx}`}
                  className={`px-3 py-2 align-top leading-relaxed ${
                    cIdx === 0 ? 'font-mono text-[var(--text-primary)] whitespace-nowrap' : ''
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function NoteBox({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 text-xs text-[var(--text-secondary)] space-y-1 max-w-[72ch]">
      <div className="font-semibold text-[var(--text-primary)]">{title}</div>
      <p className="leading-relaxed">{body}</p>
    </div>
  );
}
