import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DEPLOYMENT_PROFILES, ENGAGEMENT_MODELS } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'solutions');
}

export default async function SolutionsPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  const comparisonRows = [
    {
      feature: { bn: 'অবকাঠামো ও ডেটাবেস', en: 'Infrastructure & Databases' },
      connected: { bn: 'গ্রাহক-নিয়ন্ত্রিত অন-প্রেমিস', en: 'Customer-controlled on-premises' },
      airgapped: { bn: 'ভৌতভাবে বিচ্ছিন্ন অন-প্রেমিস ভল্ট', en: 'Physically isolated on-premises vault' },
    },
    {
      feature: { bn: 'AI ইনফারেন্স (vLLM / Ollama)', en: 'AI Inference (vLLM / Ollama)' },
      connected: { bn: 'লোকাল ইনফারেন্স + ডিটারমিনিস্টিক ফলব্যাক', en: 'Local inference + deterministic fallback' },
      airgapped: { bn: 'সম্পূর্ণ অফলাইন লোকাল ইনফারেন্স', en: 'Offline local inference (no external API)' },
    },
    {
      feature: { bn: 'সফটওয়্যার আপডেট ও বান্ডল', en: 'Updates & Release Packaging' },
      connected: { bn: 'অনুমোদিত আউটবাউন্ড প্রক্সি পথে নিয়ন্ত্রিত আপডেট', en: 'Controlled updates via approved outbound egress' },
      airgapped: { bn: 'cosign সাইনড অফলাইন বান্ডল ও Syft SBOM', en: 'cosign-signed offline bundles + Syft SBOM' },
    },
    {
      feature: { bn: 'লাইসেন্স ভেরিফিকেশন', en: 'License Verification' },
      connected: { bn: 'কনফিগারেবল অন-প্রেমিস যাচাই', en: 'Configurable on-premises verification' },
      airgapped: { bn: 'ক্রিপ্টোগ্রাফিক অফলাইন লাইসেন্স যাচাই', en: 'Cryptographic offline license verification' },
    },
    {
      feature: { bn: 'ইগ্রেস ও টেলিমেট্রি নীতি', en: 'Outbound Egress & Telemetry' },
      connected: { bn: 'অপশনাল থ্রেট ফিড · অপ্ট-ইন টেলিমেট্রি', en: 'Optional threat feeds · strictly opt-in telemetry' },
      airgapped: { bn: 'শূন্য আউটবাউন্ড সংযোগ (স্বয়ংক্রিয় টেস্টে যাচাই)', en: 'Zero outbound connections (automated egress test)' },
    },
  ];

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'সলিউশন ও ডুয়াল ডিপ্লয়মেন্ট' : 'Solutions & Dual Deployment Architecture'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text-primary)] max-w-3xl leading-[1.15] text-balance">
            {bn
              ? 'একই প্রোডাক্ট কোডবেসে কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড প্রোফাইল'
              : 'Connected On-Premises & Air-Gapped Profiles from a Single Codebase'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'কঠোরভাবে নিয়ন্ত্রিত ব্যাংকিং ও জাতীয় নিরাপত্তা নেটওয়ার্কের জন্য আমরা দুটি আনুষ্ঠানিক ডিপ্লয়মেন্ট প্রোফাইল, অনুমোদিত পাইলট কাঠামো এবং স্বচ্ছ বাণিজ্যিক এনগেজমেন্ট মডেল ডিজাইন করেছি।'
              : 'Built for highly regulated financial and sovereign environments, GovShield AI delivers two formal deployment profiles, structured authorized pilots, and transparent enterprise engagement.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[DEPLOYMENT_PROFILES.connected, DEPLOYMENT_PROFILES.airgapped].map((profile, idx) => (
              <article
                key={idx}
                className={`bg-[var(--surface)] gs-card-elevated border rounded-xl p-6 sm:p-8 space-y-5 ${
                  idx === 1
                    ? 'border-[var(--accent-primary)]/45'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                  {profile.tag[locale]}
                </div>
                <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                  {profile.title[locale]}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {profile.subtitle[locale]}
                </p>
                <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-sm text-[var(--text-primary)]/90">
                  {profile.points.map((pt, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{pt[locale]}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {bn ? 'প্রোফাইল A বনাম প্রোফাইল B তুলনা' : 'Profile A vs. Profile B Comparison'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)] bg-[var(--surface-secondary)]">
                    <th scope="col" className="py-3 px-6 font-semibold">
                      {bn ? 'বৈশিষ্ট্য' : 'Capability'}
                    </th>
                    <th scope="col" className="py-3 px-6 font-semibold">
                      {bn ? 'কানেক্টেড অন-প্রেমিস' : 'Connected On-Premises'}
                    </th>
                    <th scope="col" className="py-3 px-6 font-semibold">
                      {bn ? 'এয়ার-গ্যাপড অন-প্রেমিস' : 'Air-Gapped On-Premises'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {comparisonRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[var(--nav-active-bg)]/50 transition-colors">
                      <td className="py-3.5 px-6 font-semibold text-[var(--text-primary)]">
                        {row.feature[locale]}
                      </td>
                      <td className="py-3.5 px-6 text-[var(--text-secondary)]">
                        {row.connected[locale]}
                      </td>
                      <td className="py-3.5 px-6 text-[var(--accent-primary)] font-medium">
                        {row.airgapped[locale]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <SectionHeader
            kicker={bn ? 'অনুমোদিত পাইলট কাঠামো' : 'Authorized Pilot Methodology'}
            title={bn ? 'ঝুঁকিমুক্ত ল্যাব-টু-প্রোডাকশন ভ্যালিডেশন' : 'Controlled Lab-to-Production Validation'}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-3">
              <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                {bn ? 'ব্যাংক পাইলট ট্র্যাক · ৩০–৬০ দিন' : 'Bank Pilot Track · 30–60 Days'}
              </div>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {bn ? 'ল্যাব → নন-ক্রিটিক্যাল প্রোডাকশন সাবসেট PoC' : 'Lab → Non-Critical Production Subset PoC'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                {bn
                  ? 'NDA ও ডেটা প্রসেসিং চুক্তির আওতায় প্রথমে আইসোলেটেড ল্যাব এবং পরে নন-ক্রিটিক্যাল সাবসেটে MTTD, MTTR, ফলস-পজিটিভ রেট ও এজেন্ট ওভারহেড পরিমাপ করা হয়।'
                  : 'Executed under NDA and DPA starting in an isolated lab before advancing to a non-critical production subset, measuring MTTD, MTTR, false-positive rates, and agent overhead.'}
              </p>
            </div>

            <div className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-3">
              <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                {bn ? 'সরকারি পাইলট ট্র্যাক · লিখিত অনুমোদন' : 'Government Pilot Track · Written Authorization'}
              </div>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {bn ? 'লিখিত অনুমোদন ও নিয়ন্ত্রিত অন-সাইট ইনস্টলেশন' : 'Written Authorization & Controlled On-Site Installation'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                {bn
                  ? 'অনুমোদিত পরিধি ও সিকিউরিটি ক্লিয়ারেন্সের ভিত্তিতে অন-সাইট ইনস্টলেশন, এজেন্সি-হোস্টেড স্যান্ডবক্সে বাস্তব এন্ডপয়েন্ট টেলিমেট্রি ভ্যালিডেশন এবং যৌথ ইনসিডেন্ট-রেসপন্স মূল্যায়ন সম্পন্ন হয়।'
                  : 'Conducted strictly under written authorization and approved deployment scope with on-site installation, agency-hosted sandbox validation using real endpoint telemetry, and joint IR assessment.'}
              </p>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'বাণিজ্যিক এনগেজমেন্ট ও সাপোর্ট টিয়ার' : 'Commercial Engagement & Support Tiers'}
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {ENGAGEMENT_MODELS.map((m) => (
              <div
                key={m.id}
                className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    {m.audience[locale]}
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    {m.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                    {m.description[locale]}
                  </p>
                </div>
                <Link
                  href={`${prefix}/contact`}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
                >
                  {bn ? 'কোটেশন আলোচনা শুরু করুন' : 'Discuss Custom Quote'}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </div>
  );
}
