import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

const LOCALIZED_SLUGS = [
  '',
  '/platform',
  '/solutions',
  '/technology',
  '/industries',
  '/security',
  '/company',
  '/contact',
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date('2026-12-12T00:00:00Z');

  const localizedEntries: MetadataRoute.Sitemap = LOCALIZED_SLUGS.flatMap((slug) => [
    {
      url: `${siteUrl}/bn${slug}`,
      lastModified,
      changeFrequency: slug === '' ? 'weekly' : 'monthly',
      priority: slug === '' ? 1.0 : 0.8,
      alternates: {
        languages: {
          bn: `${siteUrl}/bn${slug}`,
          en: `${siteUrl}/en${slug}`,
        },
      },
    },
    {
      url: `${siteUrl}/en${slug}`,
      lastModified,
      changeFrequency: slug === '' ? 'weekly' : 'monthly',
      priority: slug === '' ? 0.95 : 0.8,
      alternates: {
        languages: {
          bn: `${siteUrl}/bn${slug}`,
          en: `${siteUrl}/en${slug}`,
        },
      },
    },
  ]);

  const legalEntries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/privacy`,
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
  ];

  return [...localizedEntries, ...legalEntries];
}
