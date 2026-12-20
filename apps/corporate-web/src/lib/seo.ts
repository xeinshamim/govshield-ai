import type { Metadata } from 'next';
import { ROUTE_SEO, SITE_BRAND, type SitePageKey } from '../content/siteContent';
import type { SiteLocale } from './i18n';

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, '');
  }
  return 'https://govshield.ai';
}

export function buildPageMetadata(locale: SiteLocale, pageKey: SitePageKey): Metadata {
  const siteUrl = getSiteUrl();
  const seo = ROUTE_SEO[pageKey];
  const title = seo.title[locale];
  const description = seo.description[locale];

  const isGlobalLegal = pageKey === 'privacy' || pageKey === 'terms';
  const suffix = pageKey === 'home' ? '' : `/${pageKey}`;
  const canonicalPath = isGlobalLegal ? `/${locale}${suffix}` : `/${locale}${suffix}`;
  const ogImageUrl = `${siteUrl}${SITE_BRAND.ogImage}`;

  return {
    title,
    description,
    alternates: {
      canonical: `${siteUrl}${canonicalPath}`,
      languages: {
        bn: `${siteUrl}/bn${suffix}`,
        en: `${siteUrl}/en${suffix}`,
        'x-default': `${siteUrl}/en${suffix}`,
      },
    },
    openGraph: {
      type: 'website',
      siteName: SITE_BRAND.name,
      title,
      description,
      url: `${siteUrl}${canonicalPath}`,
      locale: locale === 'bn' ? 'bn_BD' : 'en_US',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${SITE_BRAND.name} — Sovereign Enterprise Cyber Defense Platform`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}
