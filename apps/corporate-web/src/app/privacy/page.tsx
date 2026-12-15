import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Container } from '@/components/ui/Container';
import { SITE_BRAND } from '@/content/siteContent';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata('en', 'privacy');

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0A0F1E] text-slate-100">
      <SiteHeader locale="bn" />
      <main id="main-content" className="flex-1 py-16">
        <Container className="max-w-3xl space-y-8">
          <div className="space-y-3 border-b border-slate-800 pb-6">
            <div className="text-xs font-mono text-cyan-400">
              Privacy Policy · প্রাইভেসি পলিসি
            </div>
            <h1 className="text-3xl font-bold text-slate-100">
              GovShield AI Technologies — Privacy & Data Minimization Policy
            </h1>
            <p className="text-xs font-mono text-slate-400">Effective Date: 12 December 2026</p>
          </div>

          <div className="space-y-6 text-sm text-slate-300 leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-100">
                1. Zero Third-Party Tracking / কোনো তৃতীয় পক্ষের ট্র্যাকিং নেই
              </h2>
              <p>
                GovShield AI Technologies operates this corporate website with self-hosted fonts and
                assets. We do not load external advertising trackers, third-party font CDNs, or
                behavioral analytics beacons.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-100">
                2. Contact Form Data / যোগাযোগ ফর্মের তথ্য
              </h2>
              <p>
                Information voluntarily submitted through our contact form (name, organization,
                corporate email, subject, and message) is used exclusively to respond to your
                enterprise inquiry or security disclosure. Server logs retain only non-PII delivery
                references and timestamps.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-100">
                3. Data Inquiries / ডেটা সংক্রান্ত যোগাযোগ
              </h2>
              <p>
                For privacy or data deletion inquiries, contact{' '}
                <span className="font-mono text-cyan-300">{SITE_BRAND.email}</span>.
              </p>
            </section>
          </div>

          <div className="pt-4 border-t border-slate-800">
            <Link href="/bn" className="text-sm font-semibold text-cyan-400 hover:text-cyan-300">
              ← মূল হোমপেজে ফিরুন / Back to Home
            </Link>
          </div>
        </Container>
      </main>
      <SiteFooter locale="bn" />
    </div>
  );
}
