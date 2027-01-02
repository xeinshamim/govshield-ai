import type { MetadataRoute } from 'next';
import { PUBLIC_DOCS_CATALOG } from '@/lib/docsReader';
import { getSiteUrl } from '@/lib/seo';

const BASE_LOCALIZED_SLUGS = [
  '',
  '/platform',
  '/products',
  '/products/soc-analyst-console',
  '/products/ai-forensic-studio',
  '/products/ai-rule-builder',
  '/products/executive-ciso',
  '/capabilities',
  '/solutions',
  '/technology',
  '/industries',
  '/security',
  '/docs',
  '/resources',
  '/company',
  '/contact',
  '/demo',
  '/privacy',
  '/terms',
  '/responsible-disclosure',
  '/sign-in',
] as const;

const LOCALIZED_SLUGS: string[] = [
  ...BASE_LOCALIZED_SLUGS,
  ...PUBLIC_DOCS_CATALOG.map((doc) => `/docs/${doc.id}`),
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date('2026-12-20T00:00:00Z');

  return LOCALIZED_SLUGS.flatMap((slug) => {
    const isLegal = slug === '/privacy' || slug === '/terms';
    const changeFrequency = slug === '' ? 'weekly' : isLegal ? 'yearly' : 'monthly';
    const languages = {
      bn: `${siteUrl}/bn${slug}`,
      en: `${siteUrl}/en${slug}`,
      'x-default': `${siteUrl}/en${slug}`,
    };

    return [
      {
        url: `${siteUrl}/bn${slug}`,
        lastModified,
        changeFrequency,
        priority: slug === '' ? 1.0 : isLegal ? 0.4 : 0.8,
        alternates: { languages },
      },
      {
        url: `${siteUrl}/en${slug}`,
        lastModified,
        changeFrequency,
        priority: slug === '' ? 0.95 : isLegal ? 0.4 : 0.8,
        alternates: { languages },
      },
    ];
  });
}
