import type { MetadataRoute } from 'next';
import { DOCS, docHref } from '@/lib/docs';

const SITE = 'https://www.bricowerx.com';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE}/download`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE}/check`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE}/accessibility`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE}/builder`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE}/pricing`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE}/duplicates`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE}/agencies`, changeFrequency: 'monthly', priority: 0.9 },
  ];
  for (const section of DOCS) {
    for (const p of section.pages) pages.push({ url: `${SITE}${docHref(p.slug)}`, changeFrequency: 'monthly', priority: 0.7 });
  }
  return pages;
}
