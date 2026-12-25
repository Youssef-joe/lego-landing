import type { Metadata } from 'next';
import { Code } from '@/components/console/ui';
import PilotForm from '@/components/agencies/PilotForm';
import '../console/console.css';
import '../check/check.css';
import '../duplicates/duplicates.css';
import '../pricing/pricing.css';
import './agencies.css';

export const metadata: Metadata = {
  title: 'For agencies: stop rebuilding login, invites and billing for every client',
  description:
    'BricoWerx finds the features your agency built more than once across client projects, reuses the best version in the next one, checked against its own build, and gives you a receipt to show the client.',
  alternates: { canonical: '/agencies' },
};

type Use = { title: string; plan: 'Free' | 'Team'; body: string; code: string };

const USES: Use[] = [
  {
    title: 'See what you rebuilt',
    plan: 'Free',
    body: 'One command reads every client project and shows the features you built more than once, with the hours. Share it without client names.',
    code: 'brico scan ~/clients\nbrico dupes --share --anonymize',
  },
  {
    title: 'Reuse the best version',
    plan: 'Team',
    body: 'Find the version you keep and port it into the next client’s project. It is applied in a worktree and checked with that project’s own typecheck, tests and build before anything changes.',
    code: 'brico find "team invitations"\nbrico reuse acme/team-invites',
  },
  {
    title: 'Show the client what it saved',
    plan: 'Team',
    body: 'Every reuse leaves a receipt: lines copied, checks run, steps left by hand, and the hours saved. Send it as a private link, with project names hidden if you like.',
    code: 'brico receipt --share --anonymize',
  },
  {
    title: 'Fix once, ship to every client',
    plan: 'Team',
    body: 'Port a feature or a fix into several client projects at once, one branch or pull request each. Later, bring fixes from the original in, merged three ways.',
    code: 'brico fleet reuse acme/team-invites \\\n  --to ../northwind ../globex \\\n  --branch brico/team-invites --pr\nbrico sync',
  },
  {
    title: 'One memory per client',
    plan: 'Team',
    body: 'Keep each client’s features apart in its own workspace, and share team memory through a git repository you control.',
    code: 'brico workspace northwind\nbrico team init git@github.com:you/brico-memory.git',
  },
  {
    title: 'Keep every client site healthy',
    plan: 'Free',
    body: 'Guard checks each project for security holes, SEO and AI-agent readiness and risky AI use, and fixes what is mechanical. The Console tracks the scores per client.',
    code: 'brico guard',
  },
];

export default function AgenciesPage() {
  return (
    <div className="cx ck dr ag">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>For agencies</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/duplicates">Duplicate report</a>
            <a href="/pricing">Pricing</a>
            <a href="/download">Download</a>
            <a href="#pilot">Pilot</a>
          </nav>
        </div>
      </header>

      <main className="cx-main ck-main">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>
          For agencies and studios
        </p>
        <h1>Every client gets login, invites and billing. You shouldn’t write them every time.</h1>
        <p className="ck-lead">
          Agencies build the same features for client after client, from scratch, because last year’s version is buried in another repo. BricoWerx
          remembers every feature across your client projects, shows what you built again and what it cost, and ports the best version into the next
          project, checked against that project’s own build.
        </p>

        <section aria-label="Our own numbers">
          <div className="dr-stats">
            <div className="cx-card dr-stat dr-stat-main">
              <span>Work in features we built again</span>
              <b>669 hours</b>
              <small>30 features, from scratch, more than once</small>
            </div>
            <div className="cx-card dr-stat">
              <span>Projects scanned</span>
              <b>27</b>
              <small>one command</small>
            </div>
            <div className="cx-card dr-stat">
              <span>Modules copied between projects</span>
              <b>71</b>
              <small>now flagged to keep in sync</small>
            </div>
          </div>
          <p className="ag-proof-note">
            We ran <code>brico scan</code> on ScienceWerx’s own client and product projects before we asked anyone else to. Hours are lines written ÷ 20
            per hour; copied code isn’t counted as rebuilt.
          </p>
        </section>

        <h2>How agencies use it</h2>
        <section className="ag-uses">
          {USES.map((u) => (
            <div key={u.title} className="cx-card ag-use">
              <h3>
                {u.title}
                <span className={`ag-tag ${u.plan === 'Free' ? 'ag-free' : 'ag-team'}`}>{u.plan}</span>
              </h3>
              <p>{u.body}</p>
              <Code>{u.code}</Code>
            </div>
          ))}
        </section>

        <section className="cx-card ag-math">
          <h2>What it costs, against what it saves</h2>
          <p className="cx-muted" style={{ fontSize: 15 }}>
            Team is $39 per developer per month: $195 a month for a five-developer agency. One feature you don’t rebuild, say 40 hours at $75 an hour, is
            $3,000. Your client projects’ code stays on your machines; a shared report or receipt holds names, summaries and counts, never source.{' '}
            <a href="/pricing">See pricing</a>.
          </p>
        </section>

        <section id="pilot" className="cx-card ag-pilot">
          <div>
            <h2>Run a free pilot with us</h2>
            <p className="cx-muted" style={{ fontSize: 15, margin: 0 }}>
              A 30-minute call with the people who build BricoWerx:
            </p>
            <ol>
              <li>We run the first scan with you, on your machine.</li>
              <li>We read the report together: what you rebuilt, what it cost.</li>
              <li>We pick one feature and reuse it into a live client project.</li>
            </ol>
          </div>
          <PilotForm />
        </section>
      </main>
    </div>
  );
}
