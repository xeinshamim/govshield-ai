import type { Metadata } from 'next';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { LegalDocumentView } from '@/components/sections/LegalDocumentView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata('en', 'privacy');

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <a href="#main-content" className="gs-skip-link">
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
