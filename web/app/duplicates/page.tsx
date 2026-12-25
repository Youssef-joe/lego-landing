import type { Metadata } from 'next';
import { Code } from '@/components/console/ui';
import '../console/console.css';
import '../check/check.css';
import './duplicates.css';

export const metadata: Metadata = {
  title: 'Duplicate Feature Report: see what your team built twice',
  description:
    'A free report for agencies and product teams: every feature built more than once across your projects, and the hours and money it cost. Your code never leaves your machine.',
  alternates: { canonical: '/duplicates' },
};

export default function DuplicatesPage() {
  return (
    <div className="cx ck dp">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Duplicate Feature Report</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/pricing">Pricing</a>
            <a href="/download">Download</a>
            <a href="/console">Console</a>
          </nav>
        </div>
      </header>

      <main className="cx-main ck-main">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>
          Free · for agencies and product teams
        </p>
        <h1>How many times have you built login?</h1>
        <p className="ck-lead">
          Every client gets sign-in, team invites, billing, a booking flow. Each one is written again from scratch. The Duplicate Feature Report reads your
          projects, finds every feature you built more than once, and shows what it cost you in hours and money.
        </p>

        <section className="dp-steps" aria-label="How to get your report">
          <div className="cx-card dp-step">
            <div>
              <h2>Install brico and sign in</h2>
              <p className="cx-muted">
                Get the CLI from <a href="/download">Download</a>, make a free <a href="/console">workspace</a> (no email needed), and sign in with its key.
              </p>
              <Code>{`curl -fsSL https://github.com/ScienceWerx-Inc/brico_release/releases/latest/download/install.sh | sh
brico login bwx_…`}</Code>
            </div>
          </div>
          <div className="cx-card dp-step">
            <div>
              <h2>Scan the folder that holds your projects</h2>
              <p className="cx-muted">
                brico finds every project under it, remembers each one&apos;s features, and opens the report when it is done. Your code stays on your
                machine; only feature names and short excerpts are sent to describe each feature. Run it again later and it only reads what changed.
              </p>
              <Code>{`brico scan ~/clients --dry-run   # just list the projects it found
brico scan ~/clients             # remember them all, then open the report`}</Code>
            </div>
          </div>
          <div className="cx-card dp-step">
            <div>
              <h2>Share what you rebuilt</h2>
              <p className="cx-muted">
                The report counts features built again from scratch apart from code copied between projects, which only needs keeping in sync. Share a link
                with your team or your boss; <code>--anonymize</code> hides client names.
              </p>
              <Code>{`brico dupes --report --open        # open the report again
brico dupes --share --anonymize    # a link to share`}</Code>
            </div>
          </div>
        </section>

        <section className="cx-card dp-sample">
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>What you get</h2>
          <ul className="pr-list" style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 8 }}>
            <li>✓ The hours and money spent building the same features again, with the assumptions written out (you set the hourly rate)</li>
            <li>✓ Every duplicated feature, the projects it lives in, its size and stack</li>
            <li>✓ Which version to keep, so the next project reuses it instead</li>
            <li>✓ A shared page holds names, summaries and line counts only, never source code</li>
          </ul>
          <p className="cx-muted" style={{ marginBottom: 0 }}>
            Then stop paying for it twice: <a href="/pricing">BricoWerx Team</a> reuses the version you keep in the next project, checked against its own build.
          </p>
        </section>
      </main>
    </div>
  );
}
