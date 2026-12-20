import type { Metadata } from 'next';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { LegalDocumentView } from '@/components/sections/LegalDocumentView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata('en', 'privacy');

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-[#059669] focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>
      <SiteHeader locale="en" />
      <main id="main-content" className="flex-1">
        <LegalDocumentView locale="en" kind="privacy" />
      </main>
      <SiteFooter locale="en" />
    </div>
  );
}
