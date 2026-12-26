import type { Metadata } from 'next';
import TeamCheckout from '@/components/pricing/TeamCheckout';
import '../console/console.css';
import '../check/check.css';
import './pricing.css';

export const metadata: Metadata = {
  title: 'Pricing: free checks, Team at $39 per developer',
  description:
    'Site checks, Guard, the Console, feature indexing and the Duplicate Feature Report are free. Team adds find, reuse across client projects, team memory and the Builder: $39 per developer per month, 14-day free trial.',
  alternates: { canonical: '/pricing' },
};

const FREE = [
  'Site check: SEO, AEO, security, accessibility, uptime',
  'brico guard in the CLI, your editor and CI',
  'Console workspace with scores and trends',
  'Hosted MCP tools for your AI assistant',
  'Feature memory: index your projects and list what each one does',
  'Duplicate Feature Report for your projects',
];

const TEAM = [
  'Find: search every project for a feature, ranked by fit',
  'Reuse a feature into another project, checked in a worktree, with a receipt',
  'Fleet: port one feature into many client projects at once',
  'PR check: a comment on the pull request when someone rebuilds a feature you already have',
  'Team memory your whole team shares, one workspace per client',
  'The Builder: describe a missing feature, get it tested',
  'Support from the people who build it',
];

const FAQ: Array<[string, string]> = [
  [
    'What counts as a developer?',
    'Anyone who signs in with your workspace to index, find or reuse features. Add or remove developers any time from Manage billing; Stripe prorates the change.',
  ],
  ['Do I need a card for the trial?', 'Yes, so Team keeps working after day 14. Nothing is charged during the trial, and cancelling before it ends costs nothing.'],
  [
    'Does my code leave my machine?',
    'No. Indexing reads your code locally and sends only short excerpts to describe each feature; reuse runs in a local worktree. The Duplicate Feature Report you share holds feature names, summaries and line counts, never source.',
  ],
  ['Who bills me?', 'ScienceWerx, Inc., the company behind BricoWerx, through Stripe. Invoices and receipts are in Manage billing.'],
  ['Can I cancel?', 'Any time, from Manage billing. Team stays on until the end of the period you paid for, then the workspace goes back to Free. Nothing is deleted.'],
];

export default function PricingPage() {
  return (
    <div className="cx ck pr">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Pricing</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/check">Site check</a>
            <a href="/duplicates">Duplicate report</a>
            <a href="/console">Console</a>
            <a href="/download">Download</a>
          </nav>
        </div>
      </header>

      <main className="cx-main ck-main">
        <h1>Stop rebuilding what your team already built</h1>
        <p className="ck-lead">
          Checking your sites is free, for good. Team is for agencies and product teams that build the same features again and again: login, invites,
          billing, booking. Pay per developer; it pays for itself the first time you don’t rebuild one.
        </p>

        <section className="pr-grid" aria-label="Plans">
          <div className="cx-card pr-plan">
            <h2>Free</h2>
            <p className="pr-price">
              $0 <small>forever</small>
            </p>
            <ul className="pr-list">
              {FREE.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <div className="pr-cta">
              <a className="cx-btn-ghost pr-btn" href="/check">
                Check a site now
              </a>
              <p className="cx-hint">No account, no card.</p>
            </div>
          </div>

          <div className="cx-card pr-plan pr-team">
            <span className="pr-badge">For agencies and teams</span>
            <h2>Team</h2>
            <p className="pr-price">
              $39 <small>per developer / month</small>
            </p>
            <ul className="pr-list">
              <li className="pr-plus">Everything in Free, plus:</li>
              {TEAM.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <TeamCheckout />
          </div>
        </section>

        <section className="cx-card pr-roi">
          <div>
            <h2>Not sure it’s worth it? Count what you rebuilt.</h2>
            <p className="cx-muted" style={{ margin: 0 }}>
              The free Duplicate Feature Report reads your projects and shows every feature your team built more than once, with the hours it cost. Run it on
              your client projects and see the number for yourself.
            </p>
          </div>
          <a className="cx-btn pr-btn" href="/duplicates">
            Get your free report
          </a>
        </section>

        <section className="cx-card pr-faq" aria-labelledby="faq">
          <h2 id="faq">Questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>

        <p className="cx-hint" style={{ marginTop: 24 }}>
          Prices in US dollars, before any sales tax. Need more than 200 developers or an invoice instead of a card? <a href="https://sciencewerx.org">Contact ScienceWerx</a>.
        </p>
      </main>
    </div>
  );
}
