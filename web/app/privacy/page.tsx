import type { Metadata } from 'next';
import '../console/console.css';
import '../check/check.css';
import './privacy.css';

export const metadata: Metadata = {
  title: 'Privacy policy: Brico Scanner browser extension',
  description: 'What the Brico Scanner browser extension reads, when, where it goes, and how to delete it. Nothing is collected until you grant a site and click Scan.',
  alternates: { canonical: '/privacy' },
};

// Source of truth: extension/PRIVACY.md in the BricoWerx repository. Keep the two in step.
const UPDATED = '2026-12-12';

export default function PrivacyPage() {
  return (
    <div className="cx ck">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Privacy</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/download">Download</a>
            <a href="/docs">Docs</a>
          </nav>
        </div>
      </header>
      <main className="cx-main ck-main pv">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>Privacy policy</p>
        <h1>Brico Scanner browser extension</h1>
        <p className="cx-muted">Last updated {UPDATED}. This policy covers the Brico Scanner extension for Chrome and other Chromium browsers.</p>

        <h2>What Brico Scanner does</h2>
        <p>
          Brico Scanner looks at web applications you choose to scan and reconstructs their observable engineering architecture (routes, forms, network calls, feature inventory), so the Brico
          worker can generate a reusable module from it.
        </p>

        <h2>What is collected, and when</h2>
        <ul>
          <li>
            <b>Nothing is collected until you act.</b> The extension starts with access to no pages. It reads a page only after you grant access to that site and click Scan.
          </li>
          <li>
            <b>Page-derived data:</b> DOM structure, visible text, the inventory of forms and routes, and observed network metadata (method, path, status and the shape of requests and responses, not
            credentials). Values that look like secrets or tokens are discarded in the page, before anything is sent.
          </li>
          <li>
            <b>Where it goes:</b> to the Brico worker you configured: <code>http://127.0.0.1:7717</code> on your own machine by default, or the hosted worker URL you set. The worker sends
            implementation prompts to Mistral to generate the module.
          </li>
          <li>
            <b>Never collected:</b> browsing history, data from tabs you did not grant access to, passwords, cookies and <code>Authorization</code> headers.
          </li>
        </ul>

        <h2>Permissions, and why</h2>
        <ul>
          <li><code>activeTab</code>, <code>scripting</code>, <code>sidePanel</code>: to run a scan on the tab where you open the extension.</li>
          <li>Per-site access (optional): requested when you scan a site, never at install.</li>
          <li><code>webRequest</code> (optional): richer evidence about a site’s endpoints, only if you turn it on.</li>
        </ul>

        <h2>Retention and control</h2>
        <ul>
          <li>
            Scans are stored in your own Postgres database (the <code>captures</code>, <code>capture_features</code> and <code>capture_endpoints</code> tables) under your user id, protected by
            row-level security. Delete them there (for example <code>DELETE FROM captures WHERE …</code>); there is no other copy.
          </li>
          <li>The extension has no analytics and no third-party trackers, and we never sell data.</li>
        </ul>

        <h2>Contact</h2>
        <p>
          Questions about privacy or security: <a href="mailto:security@sciencewerx.org">security@sciencewerx.org</a>.
        </p>
      </main>
    </div>
  );
}
