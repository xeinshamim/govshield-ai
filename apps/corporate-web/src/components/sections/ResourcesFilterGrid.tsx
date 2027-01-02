'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileDown } from 'lucide-react';
import type { SiteLocale } from '@/lib/i18n';
import { RESOURCE_LIBRARY, type ResourceCategory } from '@/content/corporateCatalog';

interface ResourcesFilterGridProps {
  locale: SiteLocale;
}

const FILTER_TABS: { id: ResourceCategory; bn: string; en: string }[] = [
  { id: 'all', bn: 'সব রিসোর্স', en: 'All Resources' },
  { id: 'architecture', bn: 'আর্কিটেকচার', en: 'Architecture' },
  { id: 'deployment', bn: 'ডিপ্লয়মেন্ট ও পাইলট', en: 'Deployment & Pilot' },
  { id: 'detection', bn: 'ডিটেকশন', en: 'Detection' },
  { id: 'governance', bn: 'গভর্নেন্স ও সিকিউরিটি', en: 'Governance & Security' },
];

export function ResourcesFilterGrid({ locale }: ResourcesFilterGridProps) {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const [activeCategory, setActiveCategory] = useState<ResourceCategory>('all');

  const visibleResources =
    activeCategory === 'all'
      ? RESOURCE_LIBRARY
      : RESOURCE_LIBRARY.filter((item) => item.category === activeCategory);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)]">
        <div
          role="tablist"
          aria-label={bn ? 'রিসোর্স ক্যাটাগরি' : 'Resource categories'}
          className="flex flex-wrap items-center gap-6 -mb-px"
        >
          {FILTER_TABS.map((tab, idx) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                id={`corp-res-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`corp-res-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveCategory(tab.id)}
                onKeyDown={(e) => {
                  let nextIdx: number | null = null;
                  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    nextIdx = (idx + 1) % FILTER_TABS.length;
                  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    nextIdx = (idx - 1 + FILTER_TABS.length) % FILTER_TABS.length;
                  } else if (e.key === 'Home') {
                    nextIdx = 0;
                  } else if (e.key === 'End') {
                    nextIdx = FILTER_TABS.length - 1;
                  }
                  if (nextIdx !== null) {
                    e.preventDefault();
                    const nextTab = FILTER_TABS[nextIdx];
                    setActiveCategory(nextTab.id);
                    document.getElementById(`corp-res-tab-${nextTab.id}`)?.focus();
                  }
                }}
                className={`pb-3.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {bn ? tab.bn : tab.en}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 pb-3.5 self-start sm:self-auto">
          <Link
            href={`${prefix}/docs`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
          >
            <span>{bn ? 'ডকুমেন্টেশন পোর্টাল খুলুন' : 'Open Docs Portal'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={`${prefix}/demo`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap"
          >
            <span>{bn ? 'টেকনিক্যাল ব্রিফিং অনুরোধ করুন' : 'Request Technical Briefing'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div
        id={`corp-res-panel-${activeCategory}`}
        role="tabpanel"
        aria-labelledby={`corp-res-tab-${activeCategory}`}
        tabIndex={0}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]"
      >
        {visibleResources.map((doc) => {
          const isDownload = Boolean(doc.downloadFilename);
          const href = isDownload ? doc.targetPath : `${prefix}${doc.targetPath}`;
          return (
            <article
              key={doc.id}
              className="bg-[var(--surface)] p-6 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-medium text-[var(--text-primary)]">
                    {doc.categoryLabel[locale]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{doc.format}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{doc.updated}</span>
                </div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)] leading-snug tracking-[-0.015em]">
                  {doc.title[locale]}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {doc.summary[locale]}
                </p>
              </div>

              <div className="pt-4 border-t border-[var(--border-subtle)]">
                {isDownload ? (
                  <a
                    href={href}
                    download={doc.downloadFilename}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{doc.ctaLabel[locale]}</span>
                  </a>
                ) : (
                  <Link
                    href={href}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    <span>{doc.ctaLabel[locale]}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
