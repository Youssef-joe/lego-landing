import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { duration, type Receipt, type ReceiptCheck } from '@/lib/receipt/schema';
import { getReceipt } from '@/lib/receipt/store';
import { money } from '@/lib/report/schema';
import '../../console/console.css';
import '../../check/check.css';
import '../../duplicates/duplicates.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

/** One decimal, as the CLI prints it: "40.6 h". */
const hours = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 1 })} h`;

const headline = (r: Receipt) => `${r.feature.title}, reused in ${r.target}`;

function checkNote(c: ReceiptCheck): string {
  if (c.passed) return `passed in ${duration(c.seconds)}`;
  if (c.alsoFailsBefore) return 'fails on the untouched project too, so not because of this reuse';
  if (c.errors > 0) return `${c.errors} error${c.errors === 1 ? '' : 's'} (${c.errorsBefore} before the reuse)`;
  return 'failed';
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await getReceipt((await params).id);
  if (!s) return { title: 'Receipt not found', robots: { index: false } };
  const r = s.receipt;
  return {
    title: `Reuse receipt: ${headline(r)}`,
    description: `${r.applied.lines.toLocaleString('en-US')} lines reused from ${r.origin}, about ${hours(r.hoursSaved)} saved.`,
    robots: { index: false, follow: false },
  };
}

export default async function SharedReceipt({ params }: Props) {
  const s = await getReceipt((await params).id);
  if (!s) notFound();
  const r = s.receipt;
  const a = r.assumptions;
  const ap = r.applied;
  const date = new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const passed = r.checks.filter((c) => c.passed).length;

  return (
    <div className="cx ck dr">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Reuse receipt</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/duplicates">Duplicates</a>
            <a href="/pricing">Pricing</a>
          </nav>
        </div>
      </header>

      <main className="cx-main ck-main">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>
          {date} · from {r.origin} into {r.target}
          {r.anonymized ? ' · project names hidden' : ''}
        </p>
        <h1>{headline(r)}</h1>
        {r.feature.summary && <p className="cx-muted rc-summary">{r.feature.summary}</p>}

        <section className="dr-stats" aria-label="What this reuse saved">
          <div className="cx-card dr-stat dr-stat-main">
            <span>Work not written again</span>
            <b>{hours(r.hoursSaved)}</b>
            <small>
              about {money(r.costSaved, a.currency)} at {money(a.hourlyRate, a.currency)}/hour
            </small>
          </div>
          <div className="cx-card dr-stat">
            <span>Lines reused</span>
            <b>{ap.lines.toLocaleString('en-US')}</b>
            <small>
              {ap.files} files, {ap.unchanged} copied unchanged
            </small>
          </div>
          <div className="cx-card dr-stat">
            <span>Checks on {r.target}</span>
            <b className={r.verified ? 'rc-ok' : undefined}>{r.checks.length ? `${passed}/${r.checks.length}` : '—'}</b>
            <small>{r.checks.length ? (r.verified ? 'all passed' : 'see below') : 'none ran'} · BricoWerx took {duration(r.seconds)}</small>
          </div>
        </section>

        <section className="cx-card rc-block" aria-labelledby="checks">
          <h2 id="checks">The target project’s own checks</h2>
          <p className="cx-muted">
            BricoWerx copied the feature into a separate copy of {r.target} and ran that project’s own commands there, before anything touched the
            developer’s code.
          </p>
          {r.checks.length === 0 ? (
            <p className="cx-muted">No checks ran for this reuse.</p>
          ) : (
            <ul className="rc-checks">
              {r.checks.map((c, i) => (
                <li key={`${c.name}-${i}`} className={c.passed ? 'rc-pass' : c.alsoFailsBefore ? 'rc-before' : 'rc-fail'}>
                  <span aria-hidden="true">{c.passed ? '✓' : '✗'}</span>
                  <b>{c.name}</b>
                  <span className="cx-muted">{checkNote(c)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cx-card rc-block" aria-labelledby="what">
          <h2 id="what">What was done</h2>
          <table className="dr-table">
            <caption className="sr-only">What the reuse changed</caption>
            <tbody>
              <tr>
                <th scope="row">Files copied</th>
                <td className="dr-num">{ap.files}</td>
              </tr>
              <tr>
                <th scope="row">Lines reused</th>
                <td className="dr-num">{ap.lines.toLocaleString('en-US')}</td>
              </tr>
              <tr>
                <th scope="row">Import paths rewritten for {r.target}</th>
                <td className="dr-num">{ap.rewrites}</td>
              </tr>
              <tr>
                <th scope="row">Packages added</th>
                <td className="dr-num">{ap.packages}</td>
              </tr>
              <tr>
                <th scope="row">Settings to fill in (.env)</th>
                <td className="dr-num">{ap.env}</td>
              </tr>
              <tr>
                <th scope="row">Steps left for a developer</th>
                <td className="dr-num">{r.manual}</td>
              </tr>
              <tr>
                <th scope="row">Applied to {r.target}</th>
                <td className="dr-num">{r.landed ? 'yes' : 'not yet'}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="cx-card dr-cta">
          <div>
            <h2>Build it once. Reuse it everywhere.</h2>
            <p className="cx-muted" style={{ margin: 0 }}>
              BricoWerx Team remembers every feature you’ve built and ports it into the next project, checked against that project’s own build, with a
              receipt like this one.
            </p>
          </div>
          <div className="dr-cta-btns">
            <a className="cx-btn pr-btn" href="/pricing">
              Try Team free for 14 days
            </a>
            <a className="cx-btn-ghost pr-btn" href="/duplicates">
              Find what you rebuilt
            </a>
          </div>
        </section>

        <section className="dr-how">
          <h2>How these numbers are worked out</h2>
          <ul>
            <li>Lines and files are counted from what BricoWerx copied; checks are the target project’s own typecheck, tests and build.</li>
            <li>
              Hours = lines reused ÷ {a.locPerHour} lines per hour of finished, tested code; money = hours × {money(a.hourlyRate, a.currency)}. Both are
              set by whoever shared the receipt. The steps left for a developer are not subtracted.
            </li>
            <li>This page holds names and counts only. No source code or check output was uploaded.</li>
          </ul>
          <p className="cx-hint">
            Made with {r.tool}. Shared {new Date(s.sharedAt).toLocaleDateString('en-GB')}; this link stops working after 180 days.
          </p>
        </section>
      </main>
    </div>
  );
}
