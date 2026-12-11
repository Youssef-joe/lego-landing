import type { Metadata } from 'next';
import Link from 'next/link';
import ContrastChecker from '@/components/a11y/ContrastChecker';
import StatementGenerator from '@/components/a11y/StatementGenerator';
import { Code } from '@/components/console/ui';
import '../console/console.css';
import '../check/check.css';
import './a11y.css';

export const metadata: Metadata = {
  title: 'Free accessibility tools: WCAG 2.2 site check, contrast checker, statement generator · BricoWerx',
  description:
    'Check any site against WCAG 2.2, test colour contrast with the closest passing colour, write an accessibility statement, and track it all in the Console or from your AI assistant. Free, no sign-up.',
  alternates: { canonical: '/accessibility' },
};

export default function AccessibilityPage() {
  return (
    <div className="cx ck">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Accessibility</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/check">Site check</a>
            <a href="/console">Console</a>
            <a href="/docs/mcp">MCP</a>
          </nav>
        </div>
      </header>
      <main className="cx-main ck-main">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>Free tools</p>
        <h1>Make your site work for everyone</h1>
        <p className="ck-lead">
          Find what blocks people using screen readers, keyboards, zoom or voice control, then fix it in the page itself. Four tools, all free, no sign-up.
        </p>

        <nav aria-label="Tools on this page" className="cx-grid cx-grid-4 a11y-cards">
          <a className="cx-card" href="/check"><b>WCAG 2.2 site check</b><span className="cx-muted">20 rules on any public page: alt text, labels, names, zoom, ARIA, landmarks.</span></a>
          <a className="cx-card" href="#contrast"><b>Contrast checker</b><span className="cx-muted">AA and AAA for text, icons and focus rings, with the closest colour that passes.</span></a>
          <a className="cx-card" href="#statement"><b>Statement generator</b><span className="cx-muted">An accessibility statement in the W3C format, from your own facts.</span></a>
          <a className="cx-card" href="#track"><b>Track and ask your AI</b><span className="cx-muted">Accessibility in the Console, and MCP tools for Claude, Cursor and others.</span></a>
        </nav>

        <section id="contrast" className="cx-sec">
          <h2>Contrast checker</h2>
          <p className="cx-muted a11y-sub">Text needs 4.5:1 against its background (3:1 when large). Icons, input borders and focus rings need 3:1. Semi-transparent text is blended the way browsers do.</p>
          <ContrastChecker />
        </section>

        <section id="statement" className="cx-sec">
          <h2>Accessibility statement</h2>
          <p className="cx-muted a11y-sub">
            Say honestly where the site stands, what doesn’t work yet and how people can reach you. Built from the{' '}
            <a href="https://www.w3.org/WAI/planning/statements/" rel="noopener">W3C WAI guidance</a>; only what you fill in goes into it. Publish it at /accessibility on your site and link it from the footer.
          </p>
          <StatementGenerator />
        </section>

        <section id="track" className="cx-sec">
          <h2>Track it, and fix it with your AI assistant</h2>
          <div className="cx-grid cx-grid-2">
            <div className="cx-card">
              <h3>In the Console</h3>
              <p className="cx-muted" style={{ margin: '6px 0 12px' }}>
                Every project has an Accessibility tab. <b>Check now</b> runs the WCAG check on the project’s address and keeps the score history, so you see when a release breaks something. Free workspaces
                included.
              </p>
              <Link className="cx-btn" href="/console">Open the Console</Link>
            </div>
            <div className="cx-card">
              <h3>From Claude, Cursor or any MCP client</h3>
              <p className="cx-muted" style={{ margin: '6px 0 12px' }}>
                <code>check_accessibility</code> checks a page and <code>check_contrast</code> tests a colour pair. Your assistant can then fix the markup in your code.
              </p>
              <Code>{'claude mcp add --transport http bricowerx https://www.bricowerx.com/api/mcp'}</Code>
            </div>
          </div>
        </section>

        <section className="cx-sec">
          <div className="cx-card">
            <h3>Why fixes and not an overlay</h3>
            <p className="cx-muted" style={{ marginTop: 6 }}>
              Overlay widgets restyle a page in the visitor’s browser after it loads. The HTML that screen readers, search engines and auditors read stays the same, so missing labels and alt text are still
              missing. These tools point at the exact element to change, so the fix lives in the site.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
