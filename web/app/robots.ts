import type { MetadataRoute } from 'next';

const SITE = 'https://www.bricowerx.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/console', '/admin'] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
