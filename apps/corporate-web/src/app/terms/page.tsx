import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Container } from '@/components/ui/Container';
import { SITE_BRAND } from '@/content/siteContent';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata('en', 'terms');

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0A0F1E] text-slate-100">
      <SiteHeader locale="bn" />
      <main id="main-content" className="flex-1 py-16">
        <Container className="max-w-3xl space-y-8">
          <div className="space-y-3 border-b border-slate-800 pb-6">
            <div className="text-xs font-mono text-cyan-400">
              Terms of Service · ব্যবহারের শর্তাবলি
            </div>
            <h1 className="text-3xl font-bold text-slate-100">
              GovShield AI Technologies — Terms of Service
            </h1>
            <p className="text-xs font-mono text-slate-400">Effective Date: 12 December 2026</p>
          </div>

          <div className="space-y-6 text-sm text-slate-300 leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-100">
                1. Informational Scope & Honest Roadmap Notice
              </h2>
              <p>
                This website presents the corporate overview, approved technical architecture, and
                development roadmap of GovShield AI Technologies. Modules labeled as planned or in
                architecture/build phases represent engineering specifications governed by our
                internal acceptance gates, and performance figures labeled as design targets will be
                verified through independent testing prior to production deployment.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-100">
                2. Authorized Enterprise Engagements
              </h2>
              <p>
                All Proof-of-Concept pilots, software licenses, and Managed SOC services are
                governed strictly by separately executed written agreements including NDA, DPA, and
                Statement of Work documents.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-100">
                3. Security Disclosure & Contact
              </h2>
              <p>
                Responsible security disclosures may be directed to{' '}
                <span className="font-mono text-emerald-400">{SITE_BRAND.securityEmail}</span>.
                General notices may be sent to{' '}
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
