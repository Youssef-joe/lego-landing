import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/react';
import './globals.css';

const SITE = 'https://www.bricowerx.com';
const NAME = 'BricoWerx';
const DESCRIPTION =
  'BricoWerx remembers every feature your team has built, shows what you built more than once and what it cost, and reuses the version you keep in the next project, checked against its own build.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "BricoWerx — Stop building the same feature twice", template: `%s · ${NAME}` },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: NAME, url: SITE, title: "BricoWerx — Stop building the same feature twice", description: DESCRIPTION },
  twitter: { card: 'summary_large_image', title: "BricoWerx — Stop building the same feature twice", description: DESCRIPTION },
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
