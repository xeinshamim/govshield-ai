import React from 'react';
import { ArrowRight } from 'lucide-react';
import { INDUSTRIES_LIST, SiteLocale } from '../../localization/siteContent';
import { SiteLink } from '../components/SiteLink';

interface IndustriesPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const IndustriesPage: React.FC<IndustriesPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'ইন্ডাস্ট্রি ও খাতভিত্তিক প্রতিরক্ষা' : 'Industries & Sector Architecture'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'সরকারি, আর্থিক, টেলিকম, জ্বালানি, ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার ও এন্টারপ্রাইজ সুরক্ষা'
              : 'Purpose-built cyber defense across six regulated and critical sectors.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'উচ্চ-নিরাপত্তা ও নিয়ন্ত্রিত খাতের ডেটা রেসিডেন্সি, অপারেশনাল সেফটি এবং ফরেনসিক জবাবদিহির চাহিদা বিবেচনায় প্রতিটি সেক্টর আর্কিটেকচার সাজানো হয়েছে।'
              : 'GovShield AI is engineered for organizations where operational resilience, data sovereignty, passive OT safety, and auditable incident response are non-negotiable.'}
          </p>
        </div>
      </section>

      {/* Six Sectors — Editorial Index */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
          {INDUSTRIES_LIST.map((sector, idx) => (
            <article
              key={sector.id}
              className="py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10"
            >
              <div className="lg:col-span-4 space-y-2">
                <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  {String(idx + 1).padStart(2, '0')} · {bn ? 'নিয়ন্ত্রিত খাত' : 'Regulated Sector'}
                </div>
                <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
                  {sector.title[locale]}
                </h2>
              </div>
              <div className="lg:col-span-8 space-y-4">
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.65] max-w-[65ch] text-pretty">
                  {sector.summary[locale]}
                </p>
                <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
                  {sector.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">
                        —
                      </span>
                      <span>{h[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Evaluation Strip */}
      <section className="bg-[var(--surface)] border-t border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-[64ch]">
            <div className="text-xs font-mono text-[var(--text-muted)]">
              {bn ? 'নিয়ন্ত্রিত পাইলট ও মূল্যায়ন' : 'Controlled Sector Evaluation'}
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
              {bn
                ? 'আপনার খাতের নিরাপত্তা ও কমপ্লায়েন্স চাহিদা নিয়ে আলোচনা করুন'
                : 'Scope an architecture review for your sector'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
              {bn
                ? 'অন-প্রেমিস বা এয়ার-গ্যাপড পাইলট মূল্যায়নের মাধ্যমে আপনার পরিবেশে GovShield AI যাচাই করুন।'
                : 'Evaluate GovShield AI in an isolated lab or controlled on-premises pilot aligned to your sector governance policies.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <SiteLink
              href={`${prefix}/demo`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
            <SiteLink
              href={`${prefix}/contact`}
              onNavigate={onNavigate}
              className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-medium rounded-md border border-[var(--border-strong)] bg-[var(--background)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {bn ? 'যোগাযোগ করুন' : 'Contact Team'}
            </SiteLink>
          </div>
        </div>
      </section>
    </div>
  );
};
