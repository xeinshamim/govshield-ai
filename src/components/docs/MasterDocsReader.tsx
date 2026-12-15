import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileCode,
  FileText,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';

export interface DocCatalogEntryDto {
  docId: string;
  filePath: string;
  titleEn: string;
  titleBn: string;
  category: 'architecture' | 'operations' | 'security' | 'database' | 'adr' | 'verification';
  trustZone: string;
  restricted: boolean;
}

interface LoadedDocState {
  docId: string;
  entry: DocCatalogEntryDto;
  content: string;
  byteLength: number;
  lineCount: number;
  lastModifiedIso: string;
  source: string;
}

interface MasterDocsReaderProps {
  locale: SiteLocale;
  externalSelectedDocId?: string | null;
  onClearExternalSelection?: () => void;
}

/**
 * Safe inline Markdown renderer (zero dangerouslySetInnerHTML / raw HTML injection).
 * Converts **bold**, __bold__, `code`, *italic*, and safe links into React elements
 * while stripping any stray unmatched ** tokens.
 */
function renderInlineMarkdown(rawText: string, keyPrefix = 'inline'): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let remaining = rawText;
  let idx = 0;

  while (remaining.length > 0) {
    const match = remaining.match(
      /`([^`\n]+)`|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|\[([^\]\n]+)\]\(([^)\s]+)\)|\*([^\s*\n](?:[^*\n]*[^\s*\n])?)\*/,
    );

    if (!match || match.index === undefined) {
      const cleaned = remaining.replace(/\*\*/g, '');
      if (cleaned) {
        nodes.push(<React.Fragment key={`${keyPrefix}-t-${idx++}`}>{cleaned}</React.Fragment>);
      }
      break;
    }

    if (match.index > 0) {
      const prefix = remaining.slice(0, match.index).replace(/\*\*/g, '');
      if (prefix) {
        nodes.push(<React.Fragment key={`${keyPrefix}-p-${idx++}`}>{prefix}</React.Fragment>);
      }
    }

    if (match[1] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded bg-[#111827] border border-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300"
        >
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined || match[3] !== undefined) {
      const inner = (match[2] ?? match[3]) || '';
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-slate-100">
          {renderInlineMarkdown(inner, `${keyPrefix}-b-${idx}`)}
        </strong>,
      );
    } else if (match[4] !== undefined && match[5] !== undefined) {
      const label = match[4];
      const href = match[5];
      const isSafeExternal = /^https?:\/\//i.test(href) || /^mailto:/i.test(href);
      const isSafeRelative = href.startsWith('/') && !href.startsWith('//');

      if (isSafeExternal) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200"
          >
            {label.replace(/\*\*/g, '')}
          </a>,
        );
      } else if (isSafeRelative) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={href}
            className="text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200"
          >
            {label.replace(/\*\*/g, '')}
          </a>,
        );
      } else {
        nodes.push(
          <span key={`${keyPrefix}-s-${idx++}`} className="font-medium text-slate-200">
            {label.replace(/\*\*/g, '')}
          </span>,
        );
      }
    } else if (match[6] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-em-${idx++}`} className="italic text-slate-200">
          {match[6]}
        </em>,
      );
    }

    remaining = remaining.slice(match.index + match[0].length);
  }

  return nodes;
}

/**
 * Safe line-oriented Markdown renderer (zero dangerouslySetInnerHTML / raw HTML injection).
 */
function renderSafeMarkdownBlocks(markdown: string): React.ReactNode[] {
  const lines = markdown.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code blocks
    if (line.trimStart().startsWith('```')) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      nodes.push(
        <div key={`code-${i}`} className="my-3 rounded-md border border-slate-800 bg-[#070B14] overflow-hidden">
          {lang && (
            <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 border-b border-slate-800 bg-[#0D1426]">
              {lang}
            </div>
          )}
          <pre className="p-3 text-xs font-mono text-cyan-300 overflow-x-auto leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>,
      );
      i += 1;
      continue;
    }

    // Markdown headings (# through ######)
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        nodes.push(
          <h2 key={`h1-${i}`} className="text-lg font-bold text-slate-100 mt-5 mb-2 border-b border-slate-800 pb-2">
            {renderInlineMarkdown(text, `h1-${i}`)}
          </h2>,
        );
      } else if (level === 2) {
        nodes.push(
          <h3 key={`h2-${i}`} className="text-sm font-bold text-cyan-300 mt-5 mb-2">
            {renderInlineMarkdown(text, `h2-${i}`)}
          </h3>,
        );
      } else if (level === 3) {
        nodes.push(
          <h4 key={`h3-${i}`} className="text-xs font-semibold text-slate-100 mt-3.5 mb-1.5">
            {renderInlineMarkdown(text, `h3-${i}`)}
          </h4>,
        );
      } else {
        nodes.push(
          <h5 key={`h4-${i}`} className="text-xs font-semibold text-slate-300 mt-2.5 mb-1">
            {renderInlineMarkdown(text, `h4-${i}`)}
          </h5>,
        );
      }
      i += 1;
      continue;
    }

    // Horizontal rule
    if (line.trim() === '---') {
      nodes.push(<hr key={`hr-${i}`} className="my-4 border-slate-800" />);
      i += 1;
      continue;
    }

    // Markdown table block
    if (line.trimStart().startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('|')) {
        tableLines.push(lines[i]);
        i += 1;
      }
      const rows = tableLines
        .filter((row) => !/^\|\s*[:\-]+\s*(\|\s*[:\-]+\s*)*\|?$/.test(row.trim()))
        .map((row) =>
          row
            .trim()
            .replace(/^\||\|$/g, '')
            .split('|')
            .map((cell) => cell.trim()),
        );
      if (rows.length > 0) {
        const [header, ...body] = rows;
        nodes.push(
          <div key={`tbl-${i}`} className="my-3 overflow-x-auto rounded border border-slate-800">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#0D1426] text-slate-200 font-mono">
                <tr>
                  {header.map((cell, cIdx) => (
                    <th key={cIdx} className="px-2.5 py-2 border-b border-slate-800 whitespace-nowrap">
                      {renderInlineMarkdown(cell, `th-${i}-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {body.map((r, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-900/40">
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-2 align-top">
                        {renderInlineMarkdown(cell, `td-${i}-${rIdx}-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
      }
      continue;
    }

    // Ordered list item (1. ...)
    const orderedMatch = line.match(/^(\s*)(\d+\.)\s+(.+)$/);
    if (orderedMatch) {
      const isNested = orderedMatch[1].length >= 2;
      nodes.push(
        <div
          key={`oli-${i}`}
          className={`flex items-start gap-2 text-xs text-slate-300 leading-relaxed py-0.5 ${isNested ? 'pl-6' : 'pl-2'}`}
        >
          <span className="font-mono text-cyan-400/90 shrink-0">{orderedMatch[2]}</span>
          <span>{renderInlineMarkdown(orderedMatch[3], `oli-${i}`)}</span>
        </div>,
      );
      i += 1;
      continue;
    }

    // Unordered list item (- ... or * ...)
    const unorderedMatch = line.match(/^(\s*)[-*]\s+(.+)$/);
    if (unorderedMatch) {
      const isNested = unorderedMatch[1].length >= 2;
      nodes.push(
        <div
          key={`uli-${i}`}
          className={`flex items-start gap-2 text-xs text-slate-300 leading-relaxed py-0.5 ${isNested ? 'pl-6' : 'pl-2'}`}
        >
          <span className="text-cyan-400 shrink-0">•</span>
          <span>{renderInlineMarkdown(unorderedMatch[2], `uli-${i}`)}</span>
        </div>,
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('> ')) {
      const quoteText = line.trimStart().slice(2);
      nodes.push(
        <div
          key={`bq-${i}`}
          className="my-2 border-l-2 border-cyan-500/60 bg-cyan-950/20 px-3 py-2 text-xs text-cyan-200 rounded-r"
        >
          {renderInlineMarkdown(quoteText, `bq-${i}`)}
        </div>,
      );
      i += 1;
      continue;
    }

    if (line.trim() === '') {
      i += 1;
      continue;
    }

    nodes.push(
      <p key={`p-${i}`} className="text-xs text-slate-300 leading-relaxed my-1.5">
        {renderInlineMarkdown(line, `p-${i}`)}
      </p>,
    );
    i += 1;
  }

  return nodes;
}

export const MasterDocsReader: React.FC<MasterDocsReaderProps> = ({
  locale,
  externalSelectedDocId,
  onClearExternalSelection,
}) => {
  const bn = locale === 'bn';
  const [catalog, setCatalog] = useState<DocCatalogEntryDto[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'LOADING' | 'REAL' | 'UNVERIFIED'>('LOADING');
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');

  const [activeDoc, setActiveDoc] = useState<LoadedDocState | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [copiedDoc, setCopiedDoc] = useState(false);

  const loadCatalog = useCallback(async () => {
    setCatalogStatus('LOADING');
    setCatalogError(null);
    try {
      const res = await fetch('/api/v1/docs/catalog');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.detail || `HTTP ${res.status}`);
      }
      setCatalog(Array.isArray(data.documents) ? data.documents : []);
      setCatalogStatus('REAL');
    } catch (err) {
      setCatalogStatus('UNVERIFIED');
      setCatalogError(err instanceof Error ? err.message : 'Unable to reach /api/v1/docs/catalog');
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const openDocument = useCallback(async (docId: string) => {
    setDocLoading(true);
    setDocError(null);
    try {
      const res = await fetch(`/api/v1/docs/document?docId=${encodeURIComponent(docId)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.detail || `HTTP ${res.status}`);
      }
      setActiveDoc({
        docId,
        entry: data.entry,
        content: String(data.content ?? ''),
        byteLength: Number(data.byteLength ?? 0),
        lineCount: Number(data.lineCount ?? 0),
        lastModifiedIso: String(data.lastModifiedIso ?? ''),
        source: String(data.source ?? 'govshield-server-docs-reader'),
      });
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Failed to load document');
    } finally {
      setDocLoading(false);
    }
  }, []);

  useEffect(() => {
    if (externalSelectedDocId) {
      void openDocument(externalSelectedDocId);
    }
  }, [externalSelectedDocId, openDocument]);

  const closeModal = () => {
    setActiveDoc(null);
    setDocError(null);
    onClearExternalSelection?.();
  };

  const copyMarkdown = async () => {
    if (!activeDoc) return;
    try {
      await navigator.clipboard?.writeText(activeDoc.content);
      setCopiedDoc(true);
      setTimeout(() => setCopiedDoc(false), 2000);
    } catch {
      // Clipboard API may be blocked inside iframe policies
    }
  };

  const filteredCatalog =
    filterCategory === 'ALL'
      ? catalog
      : catalog.filter((entry) => entry.category === filterCategory);

  return (
    <div className="space-y-4">
      {/* Catalog Provenance Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0D1426] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          {catalogStatus === 'REAL' ? (
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          )}
          <span className="font-mono text-[11px] text-slate-200">
            {catalogStatus === 'REAL'
              ? `PROVENANCE: REAL · ${catalog.length} ${bn ? 'টি ভেরিফায়েড রিপোজিটরি ডকুমেন্ট' : 'Verified Repository Documents'}`
              : catalogStatus === 'LOADING'
              ? bn
                ? 'ক্যাটালগ লোড হচ্ছে...'
                : 'Loading server catalog...'
              : `PROVENANCE: UNVERIFIED — ${catalogError || 'Unavailable'}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label={bn ? 'ডকুমেন্ট ধরন ফিল্টার' : 'Filter document category'}
            className="rounded border border-slate-700 bg-[#111827] px-2 py-1 text-[11px] font-mono text-slate-200 focus:border-cyan-500 focus:outline-hidden cursor-pointer"
          >
            <option value="ALL">{bn ? 'সব ডকুমেন্ট' : 'All Docs'}</option>
            <option value="architecture">Architecture</option>
            <option value="security">Security</option>
            <option value="operations">Operations</option>
            <option value="database">Database</option>
            <option value="verification">Verification</option>
            <option value="adr">ADRs</option>
          </select>
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Clickable Document Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredCatalog.map((doc) => (
          <button
            key={doc.docId}
            type="button"
            onClick={() => void openDocument(doc.docId)}
            className="text-left rounded-md border border-slate-800 bg-[#0D1426] p-3.5 hover:border-cyan-500/60 hover:bg-[#111C33] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-cyan-400/90">
                <FileCode className="h-3.5 w-3.5 shrink-0" />
                <span>{doc.category}</span>
              </span>
              <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                {doc.trustZone}
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-100 leading-snug">
              {bn ? doc.titleBn : doc.titleEn}
            </div>
          </button>
        ))}
      </div>

      {/* Interactive Document Modal Viewer */}
      {(activeDoc || docLoading || docError) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activeDoc
              ? bn
                ? activeDoc.entry.titleBn
                : activeDoc.entry.titleEn
              : 'Master Document Viewer'
          }
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-lg border border-slate-700 bg-[#0B1120] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0F172A]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 truncate">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span>
                    {activeDoc
                      ? bn
                        ? activeDoc.entry.titleBn
                        : activeDoc.entry.titleEn
                      : bn
                        ? 'লোড হচ্ছে...'
                        : 'Loading...'}
                  </span>
                </div>
                {activeDoc && (
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    PROVENANCE: REAL · {activeDoc.lineCount} lines · {activeDoc.byteLength} bytes ·{' '}
                    {activeDoc.entry.trustZone}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeDoc && (
                  <button
                    type="button"
                    onClick={() => void copyMarkdown()}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500 cursor-pointer"
                  >
                    {copiedDoc ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-400" />
                        <span>{bn ? 'কপি করুন' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label={bn ? 'বন্ধ করুন' : 'Close viewer'}
                  className="rounded border border-slate-700 bg-[#111827] p-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {docLoading ? (
                <div className="py-12 text-center text-xs font-mono text-slate-400">
                  {bn ? 'রিপোজিটরি ডকুমেন্ট লোড হচ্ছে...' : 'Loading repository document...'}
                </div>
              ) : docError ? (
                <div className="rounded border border-rose-500/40 bg-rose-950/30 p-4 text-xs font-mono text-rose-200">
                  PROVENANCE: UNVERIFIED — {docError}
                </div>
              ) : activeDoc ? (
                <div className="space-y-1">{renderSafeMarkdownBlocks(activeDoc.content)}</div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
