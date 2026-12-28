import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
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
    <div>
      {/* Executive Page Header */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-4">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {bn ? 'ইন্ডাস্ট্রি ও খাতভিত্তিক প্রতিরক্ষা' : 'Industries & Sector Architecture'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] max-w-3xl tracking-tight text-balance">
            {bn
              ? 'সরকারি, আর্থিক, টেলিকম, জ্বালানি, ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার ও এন্টারপ্রাইজ সুরক্ষা'
              : 'Purpose-Built Cyber Defense Across Six Regulated and Critical Sectors'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-relaxed text-pretty">
            {bn
              ? 'উচ্চ-নিরাপত্তা ও নিয়ন্ত্রিত খাতের ডেটা রেসিডেন্সি, অপারেশনাল সেফটি এবং ফরেনসিক জবাবদিহির চাহিদা বিবেচনায় প্রতিটি সেক্টর আর্কিটেকচার সাজানো হয়েছে।'
              : 'GovShield AI is engineered for organizations where operational resilience, data sovereignty, passive OT safety, and auditable incident response are non-negotiable.'}
          </p>
        </div>
      </section>

      {/* Six Sectors */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        {INDUSTRIES_LIST.map((sector) => (
          <article
            key={sector.id}
            className="bg-[var(--surface)] border border-[var(--border-subtle)] gs-card-elevated rounded-lg p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            <div className="lg:col-span-4 space-y-2">
              <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                {bn ? 'নিয়ন্ত্রিত খাত' : 'Regulated Sector'}
              </div>
              <h2 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                {sector.title[locale]}
              </h2>
            </div>
            <div className="lg:col-span-8 space-y-4">
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-[65ch] text-pretty">
                {sector.summary[locale]}
              </p>
              <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
                {sector.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{h[locale]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      {/* CTA Strip */}
      <section className="bg-[var(--surface)] border-t border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-[65ch]">
            <div className="text-xs font-mono font-semibold text-[var(--status-success)]">
              {bn ? 'নিয়ন্ত্রিত পাইলট ও মূল্যায়ন' : 'Controlled Sector Evaluation'}
            </div>
            <h2 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              {bn
                ? 'আপনার খাতের নিরাপত্তা ও কমপ্লায়েন্স চাহিদা নিয়ে আলোচনা করুন'
                : 'Scope an Architecture Review for Your Sector'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed text-pretty">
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
              className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {bn ? 'যোগাযোগ করুন' : 'Contact Team'}
            </SiteLink>
          </div>
        </div>
      </section>
    </div>
  );
};
