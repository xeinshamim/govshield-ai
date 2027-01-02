import React, { useState } from 'react';
import { ArrowRight, BookOpen, FileDown } from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';
import { RESOURCE_LIBRARY, ResourceCategory } from '../../localization/corporateCatalog';

interface ResourcesPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

const FILTER_TABS: { id: ResourceCategory; bn: string; en: string }[] = [
  { id: 'all', bn: 'সব রিসোর্স', en: 'All Resources' },
  { id: 'architecture', bn: 'আর্কিটেকচার', en: 'Architecture' },
  { id: 'deployment', bn: 'ডিপ্লয়মেন্ট ও ডক্স', en: 'Deployment & Docs' },
  { id: 'detection', bn: 'ডিটেকশন', en: 'Detection' },
  { id: 'governance', bn: 'গভর্নেন্স ও সিকিউরিটি', en: 'Governance & Security' },
];

export const ResourcesPage: React.FC<ResourcesPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const [activeCategory, setActiveCategory] = useState<ResourceCategory>('all');

  const visibleResources =
    activeCategory === 'all'
      ? RESOURCE_LIBRARY
      : RESOURCE_LIBRARY.filter((item) => item.category === activeCategory);

  const resolveHref = (targetPath: string) =>
    targetPath === '/docs' ? `${prefix}/docs` : `${prefix}${targetPath}`;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(target);
  };

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'রিসোর্স ও ইঞ্জিনিয়ারিং নথি' : 'Resources & Engineering Documentation'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'আর্কিটেকচার ব্রিফ, ডিপ্লয়মেন্ট গাইড এবং সিকিউরিটি ডকুমেন্টেশন'
              : 'Architecture briefs, deployment guides & security documentation.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'সিকিউরিটি আর্কিটেক্ট, SOC লিড এবং অডিটরদের জন্য GovShield AI-এর যাচাইযোগ্য কারিগরি ডকুমেন্টেশন, ডিপ্লয়মেন্ট প্রোফাইল এবং অপারেটর ম্যানুয়াল।'
              : 'Technical documentation, deployment comparisons, Sigma governance notes, and operator guides for security architects, SOC leads, and compliance reviewers.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার (PDF)' : 'Architecture Whitepaper (PDF)'}</span>
            </a>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {bn ? 'v2.0 · ৬ পৃষ্ঠা · পাবলিক রেফারেন্স' : 'v2.0 · 6 Pages · Public Reference'}
            </span>
          </div>
        </div>
      </section>

      {/* Filter Bar & Resource Ledger */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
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
                  id={`res-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`res-panel-${tab.id}`}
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
                      document.getElementById(`res-tab-${nextTab.id}`)?.focus();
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

          <a
            href={`${prefix}/docs`}
            onClick={(e) => handleLinkClick(e, `${prefix}/docs`)}
            className="inline-flex items-center gap-2 pb-3.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <BookOpen className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span>{bn ? 'পূর্ণাঙ্গ ডকুমেন্টেশন পোর্টাল' : 'Open Documentation Portal'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        <div
          id={`res-panel-${activeCategory}`}
          role="tabpanel"
          aria-labelledby={`res-tab-${activeCategory}`}
          tabIndex={0}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]"
        >
          {visibleResources.map((doc) => {
            const isDownload = Boolean(doc.downloadFilename);
            const href = isDownload ? doc.targetPath : resolveHref(doc.targetPath);
            return (
              <article
                key={doc.id}
                className="bg-[var(--surface)] p-6 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-primary)]">{doc.categoryLabel[locale]}</span>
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
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{doc.ctaLabel[locale]}</span>
                    </a>
                  ) : (
                    <a
                      href={href}
                      onClick={(e) => handleLinkClick(e, href)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                    >
                      <span>{doc.ctaLabel[locale]}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
