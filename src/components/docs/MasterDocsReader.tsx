import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileCode,
  FileText,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { authFetch } from '../../lib/firebase';

export interface DocCatalogEntryDto {
  docId: string;
  filePath?: string;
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
  isRestrictedVerified?: boolean;
  onRequestSignIn?: () => void;
  onActiveDocChange?: (docId: string | null) => void;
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
          className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-xs text-[var(--accent-primary)]"
        >
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined || match[3] !== undefined) {
      const inner = (match[2] ?? match[3]) || '';
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-[var(--text-primary)]">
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
            className="text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-2 hover:text-[var(--accent-primary-hover)]"
          >
            {label.replace(/\*\*/g, '')}
          </a>,
        );
      } else if (isSafeRelative) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={href}
            className="text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-2 hover:text-[var(--accent-primary-hover)]"
          >
            {label.replace(/\*\*/g, '')}
          </a>,
        );
      } else {
        nodes.push(
          <span key={`${keyPrefix}-s-${idx++}`} className="font-medium text-[var(--text-primary)]">
            {label.replace(/\*\*/g, '')}
          </span>,
        );
      }
    } else if (match[6] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-em-${idx++}`} className="italic text-[var(--text-secondary)]">
          {match[6]}
        </em>,
      );
    }

    remaining = remaining.slice(match.index + match[0].length);
  }

  return nodes;
}

/**
 * Cohesive high-contrast dark terminal block for fenced Markdown code snippets.
 */
const MarkdownCodeBlock: React.FC<{ lang: string; code: string; bn?: boolean }> = ({
  lang,
  code,
  bn = false,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be restricted inside sandboxed iframes
    }
  };

  return (
    <div className="gs-dark-terminal my-3 rounded-md border overflow-hidden">
      <div className="gs-terminal-header flex items-center justify-between gap-2 px-3 py-1.5">
        <span className="gs-terminal-lang text-xs font-mono">
          {lang || 'text'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className={`gs-no-print inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
            copied ? 'gs-terminal-copy-done' : 'gs-terminal-copy'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" aria-hidden="true" />
              <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>{bn ? 'কপি করুন' : 'Copy'}</span>
            </>
          )}
        </button>
      </div>
      <pre
        tabIndex={0}
        aria-label={bn ? 'কোড ব্লক' : 'Code block'}
        className="gs-terminal-code-neutral p-3.5 text-xs font-mono overflow-x-auto leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
};

/**
 * Safe line-oriented Markdown renderer (zero dangerouslySetInnerHTML / raw HTML injection).
 */
function renderSafeMarkdownBlocks(markdown: string, bn = false): React.ReactNode[] {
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
      nodes.push(<MarkdownCodeBlock key={`code-${i}`} lang={lang} code={codeLines.join('\n')} bn={bn} />);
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
          <h2 key={`h1-${i}`} className="text-lg font-bold text-[var(--text-primary)] mt-5 mb-2 border-b border-[var(--border-subtle)] pb-2">
            {renderInlineMarkdown(text, `h1-${i}`)}
          </h2>,
        );
      } else if (level === 2) {
        nodes.push(
          <h3 key={`h2-${i}`} className="text-sm font-bold text-[var(--accent-primary)] mt-5 mb-2">
            {renderInlineMarkdown(text, `h2-${i}`)}
          </h3>,
        );
      } else if (level === 3) {
        nodes.push(
          <h4 key={`h3-${i}`} className="text-xs font-semibold text-[var(--text-primary)] mt-3.5 mb-1.5">
            {renderInlineMarkdown(text, `h3-${i}`)}
          </h4>,
        );
      } else {
        nodes.push(
          <h5 key={`h4-${i}`} className="text-xs font-semibold text-[var(--text-secondary)] mt-2.5 mb-1">
            {renderInlineMarkdown(text, `h4-${i}`)}
          </h5>,
        );
      }
      i += 1;
      continue;
    }

    // Horizontal rule
    if (line.trim() === '---') {
      nodes.push(<hr key={`hr-${i}`} className="my-4 border-[var(--border-subtle)]" />);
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
          <div key={`tbl-${i}`} className="my-3 overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--surface-secondary)] text-[var(--text-primary)] font-mono">
                <tr>
                  {header.map((cell, cIdx) => (
                    <th key={cIdx} scope="col" className="px-2.5 py-2 border-b border-[var(--border-subtle)] whitespace-nowrap">
                      {renderInlineMarkdown(cell, `th-${i}-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                {body.map((r, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[var(--surface-secondary)]/60">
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
          className={`flex items-start gap-2 text-xs text-[var(--text-secondary)] leading-relaxed py-0.5 ${isNested ? 'pl-6' : 'pl-2'}`}
        >
          <span className="font-mono text-[var(--accent-primary)] shrink-0">{orderedMatch[2]}</span>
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
          className={`flex items-start gap-2 text-xs text-[var(--text-secondary)] leading-relaxed py-0.5 ${isNested ? 'pl-6' : 'pl-2'}`}
        >
          <span className="text-[var(--accent-primary)] shrink-0">•</span>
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
          className="my-2 rounded-md border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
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
      <p key={`p-${i}`} className="text-xs text-[var(--text-secondary)] leading-relaxed my-1.5">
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
  isRestrictedVerified = false,
  onRequestSignIn,
  onActiveDocChange,
}) => {
  const bn = locale === 'bn';
  const [catalog, setCatalog] = useState<DocCatalogEntryDto[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'LOADING' | 'REAL' | 'UNVERIFIED'>('LOADING');
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [docSearch, setDocSearch] = useState<string>('');

  const [activeDoc, setActiveDoc] = useState<LoadedDocState | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [lockedEntry, setLockedEntry] = useState<DocCatalogEntryDto | null>(null);
  const [copiedDoc, setCopiedDoc] = useState(false);
  const [autoSync, setAutoSync] = useState(false);
  const [syncingDoc, setSyncingDoc] = useState(false);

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
      setCatalogError(err instanceof Error ? err.message : 'Unable to load documentation catalog');
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const openDocument = useCallback(
    async (docId: string, knownEntry?: DocCatalogEntryDto) => {
      const targetEntry = knownEntry ?? catalog.find((d) => d.docId === docId);
      setDocError(null);
      setLockedEntry(null);
      setActiveDoc(null);

      if (targetEntry?.restricted && !isRestrictedVerified) {
        setLockedEntry(targetEntry);
        onActiveDocChange?.(docId);
        return;
      }

      setDocLoading(true);
      try {
        const useRestricted = Boolean(targetEntry?.restricted && isRestrictedVerified);
        const res = useRestricted
          ? await authFetch(`/api/v1/docs/restricted-document?docId=${encodeURIComponent(docId)}`)
          : await fetch(`/api/v1/docs/document?docId=${encodeURIComponent(docId)}`);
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
        onActiveDocChange?.(docId);
      } catch (err) {
        setDocError(err instanceof Error ? err.message : 'Failed to load document');
      } finally {
        setDocLoading(false);
      }
    },
    [catalog, isRestrictedVerified, onActiveDocChange],
  );

  useEffect(() => {
    if (externalSelectedDocId && catalogStatus !== 'LOADING') {
      void openDocument(externalSelectedDocId);
    }
  }, [externalSelectedDocId, catalogStatus, openDocument]);

  const refreshActiveDocument = useCallback(async () => {
    if (!activeDoc) return;
    setSyncingDoc(true);
    try {
      const useRestricted = Boolean(activeDoc.entry.restricted && isRestrictedVerified);
      const res = useRestricted
        ? await authFetch(`/api/v1/docs/restricted-document?docId=${encodeURIComponent(activeDoc.docId)}`)
        : await fetch(`/api/v1/docs/document?docId=${encodeURIComponent(activeDoc.docId)}`, {
            cache: 'no-store',
          });
      if (!res.ok) return;
      const data = await res.json();
      setActiveDoc({
        docId: activeDoc.docId,
        entry: data.entry,
        content: String(data.content ?? ''),
        byteLength: Number(data.byteLength ?? 0),
        lineCount: Number(data.lineCount ?? 0),
        lastModifiedIso: String(data.lastModifiedIso ?? ''),
        source: String(data.source ?? 'govshield-server-docs-reader'),
      });
    } catch {
      // Keep last verified snapshot intact; user sees unchanged timestamp
    } finally {
      setSyncingDoc(false);
    }
  }, [activeDoc, isRestrictedVerified]);

  useEffect(() => {
    if (!autoSync || !activeDoc) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshActiveDocument();
      }
    }, 15000);
    return () => window.clearInterval(id);
  }, [autoSync, activeDoc, refreshActiveDocument]);

  const closeModal = useCallback(() => {
    setActiveDoc(null);
    setDocError(null);
    setLockedEntry(null);
    onClearExternalSelection?.();
    onActiveDocChange?.(null);
  }, [onClearExternalSelection, onActiveDocChange]);

  const isViewerOpen = Boolean(activeDoc || docLoading || docError || lockedEntry);
  const viewerDialogRef = useFocusTrap<HTMLDivElement>(isViewerOpen, closeModal);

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

  const normalizedSearch = docSearch.trim().toLowerCase();
  const filteredCatalog = catalog.filter((entry) => {
    if (filterCategory !== 'ALL' && entry.category !== filterCategory) {
      return false;
    }
    if (!normalizedSearch) {
      return true;
    }
    return (
      entry.titleEn.toLowerCase().includes(normalizedSearch) ||
      entry.titleBn.toLowerCase().includes(normalizedSearch) ||
      entry.docId.toLowerCase().includes(normalizedSearch) ||
      entry.category.toLowerCase().includes(normalizedSearch) ||
      entry.trustZone.toLowerCase().includes(normalizedSearch)
    );
  });

  return (
    <div className="space-y-4">
      {/* Catalog Provenance Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          {catalogStatus === 'REAL' ? (
            <ShieldCheck className="h-4 w-4 text-[var(--status-success)] shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-[var(--status-warning)] shrink-0" />
          )}
          <span className="font-mono text-xs text-[var(--text-primary)]">
            {catalogStatus === 'REAL'
              ? `PROVENANCE: REAL · ${filteredCatalog.length}/${catalog.length} ${bn ? 'টি ভেরিফায়েড রিপোজিটরি ডকুমেন্ট' : 'Verified Repository Documents'}`
              : catalogStatus === 'LOADING'
              ? bn
                ? 'ক্যাটালগ লোড হচ্ছে...'
                : 'Loading server catalog...'
              : `PROVENANCE: UNVERIFIED — ${catalogError || 'Unavailable'}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              aria-label={bn ? 'মাস্টার ডকুমেন্ট খুঁজুন' : 'Search master documents'}
              placeholder={bn ? 'ডক খুঁজুন (adr, soc, ebpf, pqc)...' : 'Filter docs (adr, soc, ebpf, pqc)...'}
              className="rounded border border-[var(--border-strong)] bg-[var(--surface)] pl-8 pr-2.5 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-hidden w-48 sm:w-56"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label={bn ? 'ডকুমেন্ট ধরন ফিল্টার' : 'Filter document category'}
            className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-hidden cursor-pointer"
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
            className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Clickable Document Cards */}
      {filteredCatalog.length === 0 && catalogStatus === 'REAL' ? (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-6 text-center space-y-2 text-xs">
          <div className="text-[var(--text-primary)] font-semibold">
            {bn ? 'এই ফিল্টারে কোনো মাস্টার ডকুমেন্ট পাওয়া যায়নি' : 'No master documents matched your filter'}
          </div>
          <button
            type="button"
            onClick={() => {
              setDocSearch('');
              setFilterCategory('ALL');
            }}
            className="text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            {bn ? 'ফিল্টার রিসেট করুন' : 'Reset filters'}
          </button>
        </div>
      ) : null}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredCatalog.map((doc) => {
          const isLocked = doc.restricted && !isRestrictedVerified;
          return (
            <button
              key={doc.docId}
              type="button"
              onClick={() => void openDocument(doc.docId, doc)}
              className="text-left rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 hover:border-[var(--accent-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[var(--accent-primary)]">
                  <FileCode className="h-3.5 w-3.5 shrink-0" />
                  <span>{doc.category}</span>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {doc.restricted && (
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-mono border ${
                        isLocked
                          ? 'bg-[var(--status-warning-bg)] border-[var(--status-warning-border)] text-[var(--status-warning)]'
                          : 'bg-[var(--status-success-bg)] border-[var(--status-success-border)] text-[var(--status-success)]'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{bn ? 'লক' : 'Restricted'}</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{bn ? 'যাচাইকৃত' : 'Unlocked'}</span>
                        </>
                      )}
                    </span>
                  )}
                  <span className="rounded bg-[var(--surface)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-xs font-mono text-[var(--text-secondary)]">
                    {doc.trustZone}
                  </span>
                </div>
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                {bn ? doc.titleBn : doc.titleEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Document Modal Viewer */}
      {(activeDoc || docLoading || docError || lockedEntry) && (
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
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="fixed inset-0 z-[var(--z-modal)] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div
            ref={viewerDialogRef}
            tabIndex={-1}
            className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] gs-card-elevated shadow-2xl overflow-hidden text-[var(--text-primary)] focus:outline-none"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)] truncate">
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
                  <div className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                    LIVE DISK · {activeDoc.lineCount} lines · {activeDoc.byteLength} bytes ·{' '}
                    {activeDoc.entry.trustZone}
                    {activeDoc.lastModifiedIso
                      ? ` · Updated ${new Date(activeDoc.lastModifiedIso).toLocaleString()}`
                      : ''}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeDoc && (
                  <>
                    <button
                      type="button"
                      onClick={() => setAutoSync((prev) => !prev)}
                      aria-pressed={autoSync}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1.5 text-xs font-mono cursor-pointer transition-colors ${
                        autoSync
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                          : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${autoSync && syncingDoc ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{bn ? (autoSync ? 'অটো-সিঙ্ক চালু' : 'অটো-সিঙ্ক') : autoSync ? 'Live Sync ON' : 'Live Sync'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void refreshActiveDocument()}
                      disabled={syncingDoc}
                      aria-label={bn ? 'ডিস্ক থেকে রিফ্রেশ করুন' : 'Refresh document from server'}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-xs text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${syncingDoc ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyMarkdown()}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                    >
                      {copiedDoc ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                          <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          <span>{bn ? 'কপি করুন' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label={bn ? 'বন্ধ করুন' : 'Close viewer'}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {lockedEntry ? (
                <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-6 text-center space-y-4">
                  <Lock className="h-8 w-8 text-[var(--status-warning)] mx-auto" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <div className="text-xs font-mono text-[var(--status-warning)]">
                      RESTRICTED DOCUMENT · SERVER AUTHORIZATION REQUIRED
                    </div>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">
                      {bn ? lockedEntry.titleBn : lockedEntry.titleEn}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
                      {bn
                        ? 'এই সংরক্ষিত কারিগরি ডকুমেন্টটি দেখতে সার্ভার-যাচাইকৃত প্রাতিষ্ঠানিক অ্যাকাউন্টে সাইন ইন করুন।'
                        : 'Sign in with a server-verified operator identity to read this restricted technical document.'}
                    </p>
                  </div>
                  {onRequestSignIn && (
                    <button
                      type="button"
                      onClick={() => {
                        onRequestSignIn();
                      }}
                      className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'যাচাইকৃত সাইন ইন করুন' : 'Sign in with Verified Identity'}</span>
                    </button>
                  )}
                </div>
              ) : docLoading ? (
                <div className="py-12 text-center text-xs font-mono text-[var(--text-muted)]">
                  {bn ? 'রিপোজিটরি ডকুমেন্ট লোড হচ্ছে...' : 'Loading repository document...'}
                </div>
              ) : docError ? (
                <div className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4 text-xs font-mono text-[var(--status-danger)]">
                  PROVENANCE: UNVERIFIED — {docError}
                </div>
              ) : activeDoc ? (
                <div className="space-y-1">{renderSafeMarkdownBlocks(activeDoc.content, bn)}</div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
