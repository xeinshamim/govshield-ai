import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import {
  ADR_DECISIONS,
  APPROVED_STACK_GROUPS,
  PERFORMANCE_TARGETS,
} from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'technology');
}

export default async function TechnologyPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  return (
    <div className="divide-y divide-slate-800/80">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'টেকনোলজি ও আর্কিটেকচার ডিসিশন' : 'Technology & Architecture Decisions'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl leading-tight">
            {bn
              ? 'কম ফুটপ্রিন্ট, উচ্চ নির্ভরযোগ্যতা এবং সম্পূর্ণ অন-প্রেমিস ইঞ্জিনিয়ারিং স্ট্যাক'
              : 'Low-Footprint, High-Reliability On-Premises Engineering Stack'}
          </h1>
          <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
            {bn
              ? 'GovShield AI-এর প্রতিটি প্রযুক্তি নির্বাচন নথিভুক্ত ADR (Architecture Decision Record)-এর মাধ্যমে নিয়ন্ত্রিত—যাতে এয়ার-গ্যাপড সার্ভার থেকে ৩-নোড হাই-অ্যাভেইলেবিলিটি ক্লাস্টার পর্যন্ত স্থিতিশীল পারফরম্যান্স নিশ্চিত করা যায়।'
              : 'Every technology selection in GovShield AI is governed by formal Architecture Decision Records (ADRs) engineered for low-footprint air-gapped VMs through 3-node HA Kubernetes clusters.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'অনুমোদিত এন্টারপ্রাইজ টেকনোলজি স্ট্যাক' : 'Approved Enterprise Technology Stack'}
          </h2>
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                    <th className="py-3 px-6 font-semibold w-56">{bn ? 'লেয়ার' : 'Layer'}</th>
                    <th className="py-3 px-6 font-semibold">{bn ? 'অনুমোদিত প্রযুক্তি' : 'Approved Technologies'}</th>
                    <th className="py-3 px-6 font-semibold">{bn ? 'ইঞ্জিনিয়ারিং ভূমিকা' : 'Engineering Role'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-sm">
                  {APPROVED_STACK_GROUPS.map((g, idx) => (
                    <tr key={idx} className="hover:bg-[#162033]/50">
                      <td className="py-4 px-6 font-semibold text-slate-100 whitespace-nowrap">
                        {g.layer[locale]}
                      </td>
                      <td className="py-4 px-6 font-mono text-xs text-cyan-300">{g.stack}</td>
                      <td className="py-4 px-6 text-slate-300">{g.note[locale]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-cyan-400">ADR-001 → ADR-005</div>
            <h2 className="text-2xl font-bold text-slate-100">
              {bn ? 'কোর আর্কিটেকচারাল ডিসিশন রেকর্ড' : 'Core Architecture Decision Records'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ADR_DECISIONS.map((adr) => (
              <article key={adr.id} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-cyan-400 font-semibold">{adr.id}</span>
                  <span className="text-emerald-400">{bn ? 'গৃহীত' : 'Approved'}</span>
                </div>
                <h3 className="text-base font-bold text-slate-100">{adr.title[locale]}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{adr.rationale[locale]}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-mono text-amber-400">
              {bn ? 'পরিমাপযোগ্য প্রকৌশল লক্ষ্যমাত্রা (Design Targets)' : 'Measurable Engineering Acceptance Targets'}
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              {bn ? 'পারফরম্যান্স ও রিকভারি বেঞ্চমার্ক লক্ষ্যমাত্রা' : 'Performance & Recovery Acceptance Targets'}
            </h2>
            <p className="text-sm text-slate-400">
              {bn
                ? 'নিচের মানগুলো আমাদের আনুষ্ঠানিক ইঞ্জিনিয়ারিং গ্রহণযোগ্যতা লক্ষ্যমাত্রা—যেগুলো ডকুমেন্টেড হার্ডওয়্যার ও সিন্থেটিক ডেটাসেটে বেঞ্চমার্ক করে প্রমাণিত হলেই কেবল অর্জিত হিসেবে প্রকাশিত হবে।'
                : 'The figures below represent formal engineering acceptance targets to be measured on documented hardware with synthetic datasets before release—never reported as achieved prior to verification.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PERFORMANCE_TARGETS.map((item, idx) => (
              <div key={idx} className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-1.5">
                <div className="text-xs text-slate-400">{item.metric[locale]}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-100">
                  {item.target}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {bn ? 'টার্গেট · ধাপ ৪ ও ৮-এ বেঞ্চমার্ক' : 'Target · Benchmarked in Phase 4 & 8'}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </div>
  );
}
