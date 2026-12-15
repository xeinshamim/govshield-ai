import React from 'react';
import type { Metadata } from 'next';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './globals.css';
import { SITE_BRAND } from '@/content/siteContent';
import { getSiteUrl } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: 'GovShield AI Technologies — Defending Digital Sovereignty',
  description:
    'Sovereign on-premises and air-gapped autonomous cyber defense platform engineered for banks, government institutions, and critical infrastructure.',
  openGraph: {
    type: 'website',
    siteName: SITE_BRAND.name,
    title: 'GovShield AI Technologies — Defending Digital Sovereignty',
    description:
      'Sovereign on-premises and air-gapped autonomous cyber defense platform engineered for banks, government institutions, and critical infrastructure.',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const siteUrl = getSiteUrl();
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_BRAND.name,
    url: siteUrl,
    email: SITE_BRAND.email,
    description:
      'Sovereign autonomous cyber defense platform engineered for on-premises and air-gapped critical infrastructure.',
    areaServed: ['BD', 'South Asia', 'Gulf'],
  };

  return (
    <html lang="bn" className="dark">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
      </head>
      <body className="min-h-screen bg-[#0A0F1E] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}
