import React from 'react';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './globals.css';
import { SITE_BRAND } from '@/content/siteContent';
import { getSiteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const siteOrigin = getSiteUrl();
const ogImageUrl = `${siteOrigin}${SITE_BRAND.ogImage}`;

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#080C14' },
    { media: '(prefers-color-scheme: light)', color: '#F8FAFC' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: 'GovShield AI Technologies — Defending Digital Sovereignty',
  description:
    'Sovereign on-premises and air-gapped human-authorized cyber defense platform engineered for banks, government institutions, and critical infrastructure.',
  openGraph: {
    type: 'website',
    siteName: SITE_BRAND.name,
    title: 'GovShield AI Technologies — Defending Digital Sovereignty',
    description:
      'Sovereign on-premises and air-gapped human-authorized cyber defense platform engineered for banks, government institutions, and critical infrastructure.',
    images: [
      {
        url: ogImageUrl,
        width: 1200,
        height: 630,
        alt: 'GovShield AI — Sovereign Enterprise Cyber Defense Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GovShield AI Technologies — Defending Digital Sovereignty',
    description:
      'Sovereign on-premises and air-gapped human-authorized cyber defense platform engineered for banks, government institutions, and critical infrastructure.',
    images: [ogImageUrl],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const reqHeaders = await headers();
  const nonce = reqHeaders.get('x-nonce') || undefined;
  const siteUrl = getSiteUrl();
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_BRAND.name,
    url: siteUrl,
    email: SITE_BRAND.email,
    description:
      'Sovereign human-authorized cyber defense platform engineered for on-premises and air-gapped critical infrastructure.',
    areaServed: ['BD', 'South Asia', 'Gulf'],
  };
  const safeJsonLd = JSON.stringify(orgJsonLd).replace(/</g, '\\u003c');

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd }}
        />
        <script nonce={nonce} src="/theme-init.js" />
      </head>
      <body className="min-h-dvh bg-[var(--background)] text-[var(--text-primary)] antialiased selection:bg-[var(--accent-subtle)] selection:text-[var(--text-primary)]">
        {children}
      </body>
    </html>
  );
}
