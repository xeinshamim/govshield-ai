'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface SafeMarkdownViewProps {
  content: string;
  locale: 'bn' | 'en';
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
}

function isSafeHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches inline code, bold text, or markdown links
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-subtle)] font-mono text-[0.85em] text-[var(--text-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeHref(linkMatch[2])) {
        const external = linkMatch[2].startsWith('http://') || linkMatch[2].startsWith('https://');
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="text-[var(--accent-primary)] underline underline-offset-4 hover:text-[var(--accent-primary-hover)] transition-colors"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function CodeBlock({
  code,
  language,
  locale,
}: {
  code: string;
  language: string;
  locale: 'bn' | 'en';
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      });
    }
  };

  return (
    <div className="my-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
        <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
          {language || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-1 rounded hover:bg-[var(--surface)] transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[var(--status-success)]" aria-hidden="true" />
              <span>{locale === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'bn' ? 'কপি করুন' : 'Copy'}</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs sm:text-[13px] font-mono leading-relaxed text-[var(--text-primary)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

export function SafeMarkdownView({ content, locale }: SafeMarkdownViewProps) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <CodeBlock key={`code-${i}`} code={codeLines.join('\n')} language={lang} locale={locale} />
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-7 border-[var(--border-subtle)]" />);
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].replace(/\s+#*$/, '').trim();
      const id = slugify(headingText);
      if (level === 1) {
        blocks.push(
          <h1
            key={`h1-${i}`}
            id={id}
            className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.02em] mt-2 mb-4 pb-3 border-b border-[var(--border-subtle)]"
          >
            {renderInline(headingText, `h1-${i}`)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={`h2-${i}`}
            id={id}
            className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.015em] mt-9 mb-3 scroll-mt-24"
          >
            {renderInline(headingText, `h2-${i}`)}
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3
            key={`h3-${i}`}
            id={id}
            className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mt-6 mb-2 scroll-mt-24"
          >
            {renderInline(headingText, `h3-${i}`)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h4-${i}`}
            id={id}
            className="text-sm font-semibold uppercase tracking-wide text-[var(--text-secondary)] mt-5 mb-2"
          >
            {renderInline(headingText, `h4-${i}`)}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-5 pl-4 py-2.5 pr-4 border-l-2 border-[var(--accent-primary)] bg-[var(--surface)] rounded-r-md text-sm text-[var(--text-secondary)] leading-relaxed space-y-1.5"
        >
          {quoteLines.map((qLine, qIdx) => (
            <p key={`bq-${i}-${qIdx}`}>{renderInline(qLine, `bq-${i}-${qIdx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Markdown pipe table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const headers = parseTableRow(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-5 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]"
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                {headers.map((head, hIdx) => (
                  <th
                    key={`th-${i}-${hIdx}`}
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                  >
                    {renderInline(head, `th-${i}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((row, rIdx) => (
                <tr key={`tr-${i}-${rIdx}`} className="hover:bg-[var(--surface-elevated)]/60">
                  {headers.map((_, cIdx) => (
                    <td
                      key={`td-${i}-${rIdx}-${cIdx}`}
                      className="px-4 py-2.5 text-[var(--text-secondary)] align-top leading-relaxed"
                    >
                      {renderInline(row[cIdx] ?? '', `td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="my-4 pl-5 list-disc space-y-2 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-[1.68]"
        >
          {items.map((item, idx) => (
            <li key={`li-${i}-${idx}`}>{renderInline(item, `li-${i}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-4 pl-5 list-decimal space-y-2 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-[1.68]"
        >
          {items.map((item, idx) => (
            <li key={`oli-${i}-${idx}`}>{renderInline(item, `oli-${i}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p
        key={`p-${i}`}
        className="my-3.5 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-[1.72] text-pretty"
      >
        {renderInline(paraLines.join(' '), `p-${i}`)}
      </p>
    );
  }

  return <article className="min-w-0">{blocks}</article>;
}
