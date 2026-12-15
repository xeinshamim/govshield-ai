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
  const canonicalPath = isGlobalLegal ? `/${pageKey}` : `/${locale}${suffix}`;

  return {
    title,
    description,
    alternates: isGlobalLegal
      ? {
          canonical: `${siteUrl}${canonicalPath}`,
        }
      : {
          canonical: `${siteUrl}${canonicalPath}`,
          languages: {
            bn: `${siteUrl}/bn${suffix}`,
            en: `${siteUrl}/en${suffix}`,
            'x-default': `${siteUrl}/bn${suffix}`,
          },
        },
    openGraph: {
      type: 'website',
      siteName: SITE_BRAND.name,
      title,
      description,
      url: `${siteUrl}${canonicalPath}`,
      locale: locale === 'bn' ? 'bn_BD' : 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}
