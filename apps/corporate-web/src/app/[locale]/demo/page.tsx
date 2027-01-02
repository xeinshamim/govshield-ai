import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { ContactForm } from '@/components/sections/ContactForm';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'demo');
}

export default async function DemoPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  const agendaItems = [
    {
      index: '01',
      label: { bn: 'পোর্টাল ওয়াকথ্রু', en: 'Portal Walkthrough' },
      title: { bn: 'চারটি সমন্বিত পোর্টাল ওয়াকথ্রু', en: 'Four-Portal Operational Walkthrough' },
      detail: {
        bn: 'SOC Analyst Console, AI Forensic Studio, AI Rule Builder এবং Executive CISO & Governance-এর বাস্তব ওয়ার্কফ্লো পর্যালোচনা।',
        en: 'Guided walkthrough across SOC Analyst Console, AI Forensic Studio, AI Rule Builder, and Executive CISO & Governance.',
      },
    },
    {
      index: '02',
      label: { bn: 'আর্কিটেকচার রিভিউ', en: 'Architecture Review' },
      title: { bn: 'অন-প্রেমিস ও এয়ার-গ্যাপড আর্কিটেকচার রিভিউ', en: 'On-Premises & Air-Gapped Architecture Review' },
      detail: {
        bn: 'আপনার ডেটা রেসিডেন্সি, আইডেন্টিটি (OIDC/MFA), WORM অডিট এবং নেটওয়ার্ক সেগমেন্টেশন চাহিদা যাচাই।',
        en: 'Review of data residency, OIDC/MFA identity integration, WORM audit storage, and network segmentation requirements.',
      },
    },
    {
      index: '03',
      label: { bn: 'পাইলট স্কোপিং', en: 'Pilot Scoping' },
      title: { bn: 'নিয়ন্ত্রিত ল্যাব / পাইলট স্কোপিং', en: 'Controlled Lab & Pilot Scoping' },
      detail: {
        bn: 'স্বচ্ছ সাফল্যের মানদণ্ড, নিরাপত্তা বাউন্ডারি এবং ৩০–৬০ দিনের পাইলট মূল্যায়ন পরিকল্পনা নির্ধারণ।',
        en: 'Define measurable evaluation criteria, authorization boundaries, and a controlled 30–60 day pilot plan.',
      },
    },
  ];

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'টেকনিক্যাল ডেমো ও মূল্যায়ন' : 'Technical Demo & Evaluation'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'আপনার সিকিউরিটি টিমের জন্য GovShield AI ডেমো নির্ধারণ করুন'
              : 'Request a tailored GovShield AI platform demonstration.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'কোনো বিক্রয় চমক নয়—আমাদের প্রকৌশলীদের সঙ্গে সরাসরি প্ল্যাটফর্মের যাচাইকৃত সক্ষমতা, আর্কিটেকচার ও ডিপ্লয়মেন্ট প্রোফাইল পর্যালোচনা করুন।'
              : 'Walk through verified platform capabilities, architecture boundaries, and on-premises or air-gapped deployment options directly with our engineering team.'}
          </p>
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-8">
              <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                <div className="py-5">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    {bn ? 'ডেমো সেশনে যা অন্তর্ভুক্ত থাকবে' : 'What the Technical Walkthrough Covers'}
                  </h2>
                </div>
                {agendaItems.map((item) => (
                  <div key={item.index} className="py-5 space-y-1.5">
                    <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                      {item.index} · {item.label[locale]}
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.title[locale]}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                      {item.detail[locale]}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-2">
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  {bn ? 'ডেটা ও প্রাইভেসি অঙ্গীকার' : 'Evaluation Privacy Assurance'}
                </div>
                <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-[1.6]">
                  <li className="flex items-start gap-2.5">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                    <span>
                      {bn
                        ? 'প্রাথমিক ডেমো সেশনে কোনো গ্রাহক টেলিমেট্রি বা প্রোডাকশন ডেটা প্রয়োজন হয় না।'
                        : 'No customer telemetry or production credentials are required for an initial demonstration.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                    <span>
                      {bn
                        ? 'প্রতিটি পাইলট মূল্যায়ন লিখিত NDA ও অনুমোদিত স্কোপের অধীনে পরিচালিত হয়।'
                        : 'Pilot evaluations proceed strictly under mutual NDA and written scope authorization.'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-7">
              <ContactForm locale={locale} initialTrack="pilot_poc" />
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
