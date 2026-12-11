import type { Metadata } from 'next';
import SiteCheck from '@/components/check/SiteCheck';
import '../console/console.css';
import './check.css';

export const metadata: Metadata = {
  title: 'Free website check: SEO, AEO, accessibility, security and TLS',
  alternates: { canonical: '/check' },
  description:
    'Check any website in seconds: search readiness, AI-agent readiness (llms.txt, structured data, AI crawler rules), WCAG 2.2 accessibility, security headers, HTTPS and certificate expiry. Free, no sign-up.',
};

export default async function CheckPage({ searchParams }: { searchParams: Promise<{ url?: string }> }) {
  const { url } = await searchParams;
  return (
    <div className="cx ck">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Site check</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/#guard">Guard</a>
            <a href="/accessibility">Accessibility</a>
            <a href="/docs/guard">Docs</a>
          </nav>
        </div>
      </header>
      <main className="cx-main ck-main">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>Free tool</p>
        <h1>How ready is your site for search, AI agents, every visitor and attackers?</h1>
        <p className="ck-lead">
          One address, five answers: SEO, AEO (answer engines and AI assistants), accessibility (WCAG 2.2), security headers, and uptime &amp; TLS. The same rules <code>brico guard</code> runs on your source code.
        </p>
        <SiteCheck initial={typeof url === 'string' ? url.slice(0, 500) : undefined} />
      </main>
    </div>
  );
}
