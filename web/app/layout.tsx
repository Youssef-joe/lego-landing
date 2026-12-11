import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/react';
import './globals.css';

const SITE = 'https://www.bricowerx.com';
const NAME = 'BricoWerx';
const DESCRIPTION =
  "BricoWerx keeps your team's proven code as versioned, searchable pieces — so engineers and AI assistants reuse them instead of rebuilding them.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "BricoWerx — Developers don't have to start from scratch", template: `%s · ${NAME}` },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: NAME, url: SITE, title: "BricoWerx — Developers don't have to start from scratch", description: DESCRIPTION },
  twitter: { card: 'summary_large_image', title: "BricoWerx — Developers don't have to start from scratch", description: DESCRIPTION },
};

/** Who we are and what the product is, for search and answer engines. */
const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE}/#org`, name: NAME, url: SITE, logo: `${SITE}/icon.svg`, parentOrganization: { '@type': 'Organization', name: 'ScienceWerx', url: 'https://sciencewerx.org' } },
    { '@type': 'WebSite', '@id': `${SITE}/#site`, name: NAME, url: SITE, publisher: { '@id': `${SITE}/#org` } },
    {
      '@type': 'SoftwareApplication',
      name: 'brico',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'macOS, Linux, Windows',
      description: 'Feature memory and guard for codebases: reuse features you built before, and check security, SEO and AEO. CLI and MCP server.',
      url: `${SITE}/download`,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@id': `${SITE}/#org` },
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap"
        />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }} />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
