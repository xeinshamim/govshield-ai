'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Search, ShieldCheck } from 'lucide-react';
import type { SiteLocale } from '@/lib/i18n';
import {
  PUBLIC_DOC_CATEGORY_LABELS,
  type PublicDocCategory,
  type PublicDocEntry,
} from '@/lib/docsReader';

interface CorporateDocsExplorerProps {
  locale: SiteLocale;
  docs: readonly PublicDocEntry[];
}

const CATEGORY_ORDER: Array<'all' | PublicDocCategory> = [
  'all',
  'getting-started',
  'architecture',
  'guides',
  'security',
  'ai-governance',
  'compliance',
  'adr',
];

export function CorporateDocsExplorer({ locale, docs }: CorporateDocsExplorerProps) {
  const bn = locale === 'bn';
  const [activeCategory, setActiveCategory] = useState<'all' | PublicDocCategory>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((doc) => {
      if (activeCategory !== 'all' && doc.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        doc.titleEn.toLowerCase().includes(q) ||
        doc.titleBn.toLowerCase().includes(q) ||
        doc.summaryEn.toLowerCase().includes(q) ||
        doc.summaryBn.toLowerCase().includes(q) ||
        doc.relativePath.toLowerCase().includes(q) ||
        doc.audience.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, docs, query]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
        <div className="relative w-full lg:max-w-md">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              bn
                ? 'ডকুমেন্ট, ADR, গাইড বা পাথ খুঁজুন...'
                : 'Search docs, ADRs, guides, or file paths...'
            }
            aria-label={bn ? 'ডকুমেন্টেশন অনুসন্ধান' : 'Search technical documentation'}
            className="w-full pl-10 pr-4 py-2.5 min-h-[44px] text-sm rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label={bn ? 'ডকুমেন্ট বিভাগ' : 'Documentation categories'}>
          {CATEGORY_ORDER.map((cat) => {
            const active = activeCategory === cat;
            const label =
              cat === 'all'
                ? bn
                  ? `সকল (${docs.length})`
                  : `All (${docs.length})`
                : bn
                  ? PUBLIC_DOC_CATEGORY_LABELS[cat].bn
                  : PUBLIC_DOC_CATEGORY_LABELS[cat].en;

            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-md border transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border-[var(--accent-primary)]'
                    : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-center space-y-2">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            {bn ? 'কোনো ডকুমেন্ট পাওয়া যায়নি' : 'No matching documents found'}
          </p>
          <p className="text-sm text-[var(--text-secondary)]">
            {bn
              ? 'অনুসন্ধান শব্দ পরিবর্তন করুন বা অন্য বিভাগ নির্বাচন করুন।'
              : 'Try another search keyword or switch the active category filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((doc) => {
            const catLabel = PUBLIC_DOC_CATEGORY_LABELS[doc.category];
            return (
              <Link
                key={doc.id}
                href={`/${locale}/docs/${doc.id}`}
                className="group p-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--border-strong)] transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--text-muted)]">
                    <span className="text-[var(--accent-primary)] font-semibold uppercase tracking-wide">
                      {bn ? catLabel.bn : catLabel.en}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {doc.zoneScope}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors leading-snug">
                    {bn ? doc.titleBn : doc.titleEn}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {bn ? doc.summaryBn : doc.summaryEn}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[var(--text-muted)] truncate">
                    {doc.relativePath}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] shrink-0">
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bn ? 'পড়ুন' : 'Read'}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
