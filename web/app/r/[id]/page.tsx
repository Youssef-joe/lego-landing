import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getReport } from '@/lib/report/store';
import { hours, money, type Report } from '@/lib/report/schema';
import '../../console/console.css';
import '../../check/check.css';
import '../../duplicates/duplicates.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

/** Groups with build hours: features written again, not only copied. */
const rebuiltGroups = (r: Report) => r.groups.filter((g) => g.hoursRebuilt > 0).length;

const headline = (r: Report) => {
  if (r.totals.groups === 0) return 'No feature was built twice';
  const n = rebuiltGroups(r);
  if (n === 0) return `${r.totals.copies} feature cop${r.totals.copies === 1 ? 'y' : 'ies'} to keep in sync`;
  return `${hours(r.totals.hoursRebuilt)} spent rebuilding ${n} feature${n === 1 ? '' : 's'}`;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await getReport((await params).id);
  if (!s) return { title: 'Report not found', robots: { index: false } };
  const r = s.report;
  return {
    title: `Duplicate Feature Report: ${headline(r)}`,
    description: `${r.totals.projects} projects, ${r.totals.features} features. ${money(r.totals.costRebuilt, r.assumptions.currency)} of work done more than once.`,
    robots: { index: false, follow: false },
  };
}

export default async function SharedReport({ params }: Props) {
  const s = await getReport((await params).id);
  if (!s) notFound();
  const r = s.report;
  const a = r.assumptions;
  const date = new Date(r.generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const maxHours = Math.max(1, ...r.groups.map((g) => g.hoursRebuilt));

  return (
    <div className="cx ck dr">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Duplicate Feature Report</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/duplicates">Get your own</a>
            <a href="/pricing">Pricing</a>
          </nav>
        </div>
      </header>

      <main className="cx-main ck-main">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>
          {date} · {r.totals.projects} projects · {r.totals.features} features{r.anonymized ? ' · project names hidden' : ''}
        </p>
        <h1>{headline(r)}</h1>

        <section className="dr-stats" aria-label="Totals">
          <div className="cx-card dr-stat dr-stat-main">
            <span>Work done more than once</span>
            <b>{money(r.totals.costRebuilt, a.currency)}</b>
            <small>{hours(r.totals.hoursRebuilt)} at {money(a.hourlyRate, a.currency)}/hour</small>
          </div>
          <div className="cx-card dr-stat">
            <span>Features built twice or more</span>
            <b>{r.totals.groups}</b>
            <small>{r.totals.implementations} implementations in all</small>
          </div>
          <div className="cx-card dr-stat">
            <span>Built again</span>
            <b>{r.totals.redundant - r.totals.copies}</b>
            <small>
              {r.totals.copies > 0
                ? `and ${r.totals.copies} copied, to keep in sync`
                : 'keep one of each, reuse it'}
            </small>
          </div>
        </section>

        {r.groups.length > 0 && (
          <section aria-labelledby="groups" className="dr-groups">
            <h2 id="groups">What was built more than once</h2>
            {r.groups.map((g) => (
              <article key={g.keep} className="cx-card dr-group">
                <div className="dr-group-head">
                  <div>
                    <h3>{g.title}</h3>
                    {g.summary && <p className="cx-muted">{g.summary}</p>}
                  </div>
                  {g.hoursRebuilt > 0 ? (
                    <div className="dr-group-cost">
                      <b>{hours(g.hoursRebuilt)}</b>
                      <span>
                        {money(g.hoursRebuilt * a.hourlyRate, a.currency)}
                        {g.copies > 0 ? ` · ${g.copies} copied` : ''}
                      </span>
                    </div>
                  ) : (
                    <div className="dr-group-cost">
                      <b>{g.copies} copied</b>
                      <span>keep in sync</span>
                    </div>
                  )}
                </div>
                <div className="dr-bar" aria-hidden="true">
                  <span style={{ width: `${g.hoursRebuilt > 0 ? Math.max(3, (g.hoursRebuilt / maxHours) * 100) : 0}%` }} />
                </div>
                <table className="dr-table">
                  <caption className="sr-only">Implementations of {g.title}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Project</th>
                      <th scope="col">Feature</th>
                      <th scope="col" className="dr-num">Lines</th>
                      <th scope="col" className="dr-num">Files</th>
                      <th scope="col">Stack</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.implementations.map((im) => (
                      <tr key={im.id} className={im.id === g.keep ? 'dr-keep' : undefined}>
                        <td>{im.project}</td>
                        <td>
                          {im.name}
                          {im.id === g.keep && <span className="dr-keep-tag">keep this one</span>}
                          {im.id !== g.keep && im.copied && <span className="dr-copied-tag">copied</span>}
                        </td>
                        <td className="dr-num">{im.loc.toLocaleString('en-US')}</td>
                        <td className="dr-num">{im.files}</td>
                        <td className="cx-muted">{Object.values(im.stack).join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </article>
            ))}
          </section>
        )}

        <section className="cx-card dr-cta">
          <div>
            <h2>Build it once. Reuse it everywhere.</h2>
            <p className="cx-muted" style={{ margin: 0 }}>
              BricoWerx Team keeps the best version of each feature and ports it into the next project, checked against that project’s own build, with a
              receipt of what changed.
            </p>
          </div>
          <div className="dr-cta-btns">
            <a className="cx-btn pr-btn" href="/pricing">
              Try Team free for 14 days
            </a>
            <a className="cx-btn-ghost pr-btn" href="/duplicates">
              Get your own report
            </a>
          </div>
        </section>

        <section className="dr-how">
          <h2>How these numbers are worked out</h2>
          <ul>
            <li>
              brico read each project on the developer’s machine, described its features and compared them. Two features count as the same job at{' '}
              {Math.round(a.minSimilarity * 100)}% similarity or more, across different projects.
            </li>
            <li>
              In each group the largest implementation is the one to keep; the others are the rebuilt work. Only their lines that are not word for word
              in a larger implementation count, because copied lines took no time to build.
            </li>
            <li>An implementation that is mostly copied (60% or more of its lines) is marked copied: what it costs is keeping the copies in sync.</li>
            <li>
              Hours = lines written ÷ {a.locPerHour} lines per hour of finished, tested code; money = hours × {money(a.hourlyRate, a.currency)}. Both are
              set by whoever ran the report.
            </li>
            <li>This page holds feature names, summaries and line counts. No source code was uploaded.</li>
          </ul>
          <p className="cx-hint">
            Made with {r.tool}. Shared {new Date(s.sharedAt).toLocaleDateString('en-GB')}; this link stops working after 180 days.
          </p>
        </section>
      </main>
    </div>
  );
}
