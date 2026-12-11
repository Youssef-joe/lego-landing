'use client';

import { useSession } from '@/components/console/Shell';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Findings from '@/components/console/Findings';
import { BarChart, HBars, LineChart, StatusStrip, shortDate, shortTime } from '@/components/console/charts';
import { Badge, Code, StatusIcon, ago, checkGrade, compact, isStale, pct, send, useApi, useToast, usd } from '@/components/console/ui';
import { A11Y_LIMITS } from '@/lib/check/limits';
import { grade, type Grade } from '@/lib/console/score';
import {
  PILLAR_LABEL,
  type ConsoleEvent,
  type HistoryPoint,
  type MonitorAlert,
  type MonitorCheck,
  type MonitorPoint,
  type Pillar,
  type Project,
  type Severity,
  type Slot,
  type Snapshot,
  type Triage,
} from '@/lib/console/types';

type PillarSum = { counts: Record<Severity, number>; score: number; scannedAt: string; open: number; total: number } | null;
type Detail = {
  project: Project;
  snapshots: Partial<Record<Slot, Snapshot>>;
  triage: Record<string, Triage>;
  history: Record<Slot, HistoryPoint[]>;
  pillars: { security: PillarSum; seo: PillarSum; aeo: PillarSum; accessibility: PillarSum; ai: PillarSum };
  checks: (MonitorCheck & { uptime24h: number | null; uptime7d: number | null; points: MonitorPoint[] })[];
  alerts: MonitorAlert[];
  events: ConsoleEvent[];
  runConfigured: boolean;
};

type Tab = 'overview' | Pillar | 'settings';
const TABS: Tab[] = ['overview', 'observability', 'security', 'seo', 'aeo', 'accessibility', 'ai', 'settings'];
const TAB_LABEL: Record<Tab, string> = { overview: 'Overview', ...PILLAR_LABEL, settings: 'Settings' };

const ABOUT: Record<'security' | 'seo' | 'aeo' | 'accessibility' | 'ai', string> = {
  security: 'Secrets, injection, weak crypto, risky config, supply-chain and suspicious code, from brico secure.',
  seo: 'Can search engines find, read and rank the site: robots, sitemap, metadata, titles, alt text, hreflang.',
  aeo: 'Can answer engines and AI agents use the site: llms.txt, structured data, and what robots.txt lets AI crawlers do.',
  accessibility: 'Can everyone use the live site, including people on screen readers, keyboards, zoom or voice control: WCAG 2.2 checks on the project’s address.',
  ai: 'How the code calls AI models and what it spends, from Oversight: cost, policy, security and compliance.',
};

const EMPTY: Record<'security' | 'seo' | 'aeo' | 'accessibility' | 'ai', string> = {
  security: 'The last security scan found no problems.',
  seo: 'The last scan found no SEO problems.',
  aeo: 'llms.txt, structured data and AI-crawler rules are all in place.',
  accessibility: 'The automated WCAG checks found nothing to fix.',
  ai: 'Oversight found no AI-usage problems.',
};

function obsGrade(checks: Detail['checks']): Grade {
  if (checks.length === 0) return 'none';
  if (checks.some((c) => c.reported === 'down')) return 'critical';
  if (checks.some((c) => c.reported === 'degraded')) return 'warning';
  return 'good';
}

export default function ProjectPage() {
  const { role } = useSession();
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { data, error, loading, reload } = useApi<Detail>(`/api/console/projects/${slug}`);
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('overview');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab;
    if (TABS.includes(h)) setTab(h);
  }, []);
  const pick = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, '', `#${t}`);
  };

  if (loading && !data) return <p className="cx-muted">Loading…</p>;
  if (error && !data) {
    return (
      <div>
        <p className="cx-error">{error}</p>
        <p style={{ marginTop: 12 }}><Link href="/console">Back to all projects</Link></p>
      </div>
    );
  }
  if (!data) return null;
  const { project: p, snapshots: snaps, pillars } = data;

  const runScan = async () => {
    setRunning(true);
    try {
      const r = await send(`/api/console/projects/${slug}/run`, 'POST');
      toast.show('Scan started on GitHub Actions. Results arrive here when it finishes.');
      if (r.actionsUrl) window.open(r.actionsUrl, '_blank', 'noopener');
      reload();
    } catch (e) {
      toast.show((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const tabGrade = (t: Tab): Grade | null => {
    if (t === 'observability') return obsGrade(data.checks);
    if (t === 'security' || t === 'seo' || t === 'aeo' || t === 'accessibility' || t === 'ai') return grade(pillars[t]?.counts ?? null);
    return null;
  };

  const aiFindings = [...(snaps['ai-code']?.findings ?? []), ...(snaps['ai-usage']?.findings ?? [])];

  return (
    <div>
      <p className="cx-muted"><Link href="/console">All projects</Link> /</p>
      <div className="cx-spread" style={{ marginTop: 4 }}>
        <div>
          <h1>{p.name}</h1>
          <p className="cx-muted" style={{ marginTop: 4 }}>
            {p.url && <a href={p.url} target="_blank" rel="noreferrer">{p.url.replace(/^https?:\/\//, '')} ↗</a>}
            {p.url && p.repo && ' · '}
            {p.repo && <a href={`https://github.com/${p.repo}`} target="_blank" rel="noreferrer">{p.repo} ↗</a>}
          </p>
        </div>
        <div className="cx-row">
          <button type="button" className="cx-btn-ghost" onClick={reload} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
          {role === 'owner' && <button
            type="button"
            className="cx-btn"
            onClick={runScan}
            disabled={running || !data.runConfigured || !p.repo}
            title={!data.runConfigured ? 'Set CONSOLE_GITHUB_TOKEN to start scans from here' : !p.repo ? 'Set the repository in Settings' : 'Run brico guard on GitHub Actions'}
          >
            {running ? 'Starting…' : 'Run scan'}
          </button>}
        </div>
      </div>

      <div className="cx-tabs" role="tablist">
        {TABS.map((t) => {
          const g = tabGrade(t);
          return (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => pick(t)}>
              {g && <StatusIcon grade={g} size={12} />}
              {TAB_LABEL[t]}
            </button>
          );
        })}
      </div>

      <div className="cx-tab-panel" role="tabpanel">
        {tab === 'overview' && <OverviewTab d={data} pick={pick} />}
        {tab === 'observability' && <ObservabilityTab d={data} />}
        {(tab === 'security' || tab === 'seo' || tab === 'aeo') && (
          <ScanTab
            d={data}
            pillar={tab}
            slot={tab}
            findings={snaps[tab]?.findings ?? []}
            onChange={reload}
            toast={toast.show}
          />
        )}
        {tab === 'accessibility' && <A11yTab d={data} onChange={reload} toast={toast.show} pick={pick} />}
        {tab === 'ai' && <AiTab d={data} findings={aiFindings} onChange={reload} toast={toast.show} />}
        {tab === 'settings' && (
          <SettingsTab
            project={p}
            onSaved={reload}
            onDeleted={() => router.push('/console')}
            toast={toast.show}
          />
        )}
      </div>
      {toast.node}
    </div>
  );
}

// ---------------- overview ----------------

function OverviewTab({ d, pick }: { d: Detail; pick: (t: Tab) => void }) {
  const cards: { t: Pillar; sum: PillarSum }[] = [
    { t: 'security', sum: d.pillars.security },
    { t: 'seo', sum: d.pillars.seo },
    { t: 'aeo', sum: d.pillars.aeo },
    { t: 'accessibility', sum: d.pillars.accessibility },
    { t: 'ai', sum: d.pillars.ai },
  ];
  const og = obsGrade(d.checks);
  const up = d.checks.map((c) => c.uptime24h).filter((v): v is number => v !== null);
  const usage = d.snapshots['ai-usage']?.usage;
  return (
    <div>
      <div className="cx-grid cx-grid-3">
        <button type="button" className="cx-card cx-kpi" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => pick('observability')}>
          <div className="cx-spread"><span className="cx-kpi-label">Observability</span><Badge grade={og} /></div>
          <div className="cx-kpi-value">{up.length ? pct(up.reduce((a, b) => a + b, 0) / up.length) : '—'}</div>
          <div className="cx-kpi-sub cx-muted">{d.checks.length ? `Uptime 24 h · ${d.checks.length} check${d.checks.length === 1 ? '' : 's'}` : 'No monitoring checks match this project'}</div>
        </button>
        {cards.map(({ t, sum }) => (
          <button key={t} type="button" className="cx-card cx-kpi" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => pick(t)}>
            <div className="cx-spread"><span className="cx-kpi-label">{PILLAR_LABEL[t]}</span><Badge grade={grade(sum?.counts ?? null)} /></div>
            <div className="cx-kpi-value">{sum ? sum.score : '—'}<span className="cx-muted" style={{ fontSize: 14 }}>{sum ? ' / 100' : ''}</span></div>
            <div className="cx-kpi-sub cx-muted">
              {sum
                ? `${sum.open} open${sum.total > sum.open ? ` · ${sum.total - sum.open} triaged` : ''} · ${ago(sum.scannedAt)}${isStale(sum.scannedAt) ? ' (stale)' : ''}`
                : 'Not scanned yet'}
            </div>
          </button>
        ))}
      </div>

      <div className="cx-grid cx-grid-21 cx-sec">
        <section className="cx-card">
          <h3 style={{ marginBottom: 12 }}>Security score over time</h3>
          <LineChart
            label="Security score by scan"
            yMax={100}
            points={(d.history.security ?? []).map((h) => ({ x: h.at, y: h.score }))}
          />
          {usage && (
            <>
              <h3 style={{ margin: '22px 0 12px' }}>AI spend per day</h3>
              <BarChart label="AI spend per day" points={usage.byDay.map((x) => ({ x: x.day, y: x.cost }))} format={(v) => usd(v, Number.isInteger(v) ? 0 : 2)} />
            </>
          )}
        </section>
        <section className="cx-card">
          <h3 style={{ marginBottom: 8 }}>Activity</h3>
          {d.events.length === 0 ? (
            <p className="cx-muted">Nothing yet.</p>
          ) : (
            <ul className="cx-feed">
              {d.events.slice(0, 15).map((e, i) => (
                <li key={i}>
                  <StatusIcon grade={e.level === 'bad' ? 'serious' : e.level === 'good' ? 'good' : 'none'} />
                  <div>
                    <div className="cx-feed-text">{e.text}</div>
                    <div className="cx-feed-meta">{ago(e.at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------- observability ----------------

function ObservabilityTab({ d }: { d: Detail }) {
  if (d.checks.length === 0) {
    return (
      <div className="cx-card cx-empty">
        <h3>No monitoring for this project</h3>
        <p className="cx-muted">
          Checks whose host matches the project URL show up here. Set the URL in Settings, or list check ids there.
          New checks go in the monitoring repo’s <code>checks.json</code>.
        </p>
      </div>
    );
  }
  return (
    <div className="cx-stack">
      {d.checks.map((c) => {
        const lat = c.points.filter((x) => Date.parse(x.t) >= Date.now() - 86_400_000);
        return (
          <section key={c.id} className="cx-card">
            <div className="cx-spread">
              <div>
                <h3>{c.name}</h3>
                <div className="cx-finding-where">{c.target}</div>
              </div>
              <div className="cx-row">
                <Badge grade={checkGrade(c.reported)} label={c.reported === 'up' ? 'Up' : c.reported === 'down' ? 'Down' : 'Degraded'} />
                <span className="cx-muted">since {ago(c.since)}</span>
              </div>
            </div>
            <div className="cx-grid cx-grid-4" style={{ marginTop: 14 }}>
              <div className="cx-kpi"><div className="cx-kpi-label">Uptime 24 h</div><div className="cx-kpi-value" style={{ fontSize: 22 }}>{pct(c.uptime24h)}</div></div>
              <div className="cx-kpi"><div className="cx-kpi-label">Uptime 7 d</div><div className="cx-kpi-value" style={{ fontSize: 22 }}>{pct(c.uptime7d)}</div></div>
              <div className="cx-kpi"><div className="cx-kpi-label">Last response</div><div className="cx-kpi-value" style={{ fontSize: 22 }}>{c.latencyMs != null ? `${c.latencyMs} ms` : '—'}</div></div>
              <div className="cx-kpi">
                <div className="cx-kpi-label">{c.certDaysLeft != null ? 'Certificate' : 'HTTP status'}</div>
                <div className="cx-kpi-value" style={{ fontSize: 22 }}>{c.certDaysLeft != null ? `${c.certDaysLeft} days` : c.httpStatus ?? '—'}</div>
              </div>
            </div>
            {c.reason && c.status !== 'up' && <p className="cx-error" style={{ marginTop: 10 }}>{c.reason}</p>}
            <div style={{ marginTop: 16 }}>
              <div className="cx-muted" style={{ marginBottom: 6 }}>Last 96 runs (oldest left)</div>
              <StatusStrip points={c.points} n={96} />
            </div>
            {lat.some((x) => x.ms != null) && (
              <div style={{ marginTop: 16 }}>
                <div className="cx-muted" style={{ marginBottom: 6 }}>Response time, last 24 h</div>
                <LineChart label={`${c.name} response time`} points={lat.map((x) => ({ x: x.t, y: x.ms ?? null }))} format={(v) => `${Math.round(v)} ms`} xFormat={shortTime} />
              </div>
            )}
          </section>
        );
      })}
      <section className="cx-card">
        <h3 style={{ marginBottom: 8 }}>Incidents</h3>
        {d.alerts.length === 0 ? (
          <p className="cx-muted">No alerts on record.</p>
        ) : (
          <ul className="cx-feed">
            {d.alerts.map((a, i) => (
              <li key={i}>
                <StatusIcon grade={a.kind === 'recovered' ? 'good' : a.kind === 'degraded' ? 'warning' : 'critical'} />
                <div>
                  <div className="cx-feed-text">
                    {a.name}: {a.kind.replace('-', ' ')}
                    {a.durationMinutes != null ? ` after ${a.durationMinutes} min` : ''}
                    {a.reason ? ` · ${a.reason}` : ''}
                  </div>
                  <div className="cx-feed-meta">
                    {shortDate(a.at)} {shortTime(a.at)}
                    {a.runUrl && <> · <a href={a.runUrl} target="_blank" rel="noreferrer">run ↗</a></>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------------- scan pillars ----------------

function ScanHeader({ snap, about }: { snap?: Snapshot; about: string }) {
  return (
    <div className="cx-spread" style={{ marginBottom: 16 }}>
      <p className="cx-muted" style={{ maxWidth: 640 }}>{about}</p>
      {snap && (
        <span className="cx-muted">
          {snap.tool}
          {snap.toolVersion ? ` ${snap.toolVersion}` : ''} · scanned {ago(snap.scannedAt)}
          {snap.filesScanned ? ` · ${compact(snap.filesScanned)} files` : ''}
        </span>
      )}
    </div>
  );
}

function NotScanned({ cmd }: { cmd: string }) {
  return (
    <div className="cx-card cx-empty">
      <h3>Not scanned yet</h3>
      <p className="cx-muted" style={{ marginBottom: 14 }}>Run this in the project and send the result (Setup has the CI workflow):</p>
      <div style={{ textAlign: 'left', maxWidth: 720, margin: '0 auto' }}><Code>{cmd}</Code></div>
    </div>
  );
}

function ScanTab({
  d,
  pillar,
  slot,
  findings,
  onChange,
  toast,
}: {
  d: Detail;
  pillar: 'security' | 'seo' | 'aeo';
  slot: Slot;
  findings: Snapshot['findings'];
  onChange: () => void;
  toast: (m: string) => void;
}) {
  const snap = d.snapshots[slot];
  const cmd = `brico ${pillar === 'security' ? 'guard' : 'seo'} --json > report.json\ncurl -fsS -X POST "$CONSOLE_URL/api/console/ingest?project=${d.project.slug}" \\\n  -H "Authorization: Bearer $CONSOLE_INGEST_TOKEN" -H "content-type: application/json" \\\n  --data-binary @report.json`;
  if (!snap) return <NotScanned cmd={cmd} />;
  const hist = d.history[slot] ?? [];
  return (
    <div>
      <ScanHeader snap={snap} about={ABOUT[pillar]} />
      {hist.length > 1 && (
        <section className="cx-card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 10 }}>{PILLAR_LABEL[pillar]} score by scan</h3>
          <LineChart label={`${PILLAR_LABEL[pillar]} score by scan`} yMax={100} height={130} points={hist.map((h) => ({ x: h.at, y: h.score }))} />
        </section>
      )}
      {snap.notes && snap.notes.length > 0 && (
        <ul className="cx-muted" style={{ margin: '0 0 14px 18px' }}>
          {snap.notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      )}
      <Findings slug={d.project.slug} findings={findings} triage={d.triage} onChange={onChange} toast={toast} empty={EMPTY[pillar]} />
    </div>
  );
}

// ---------------- accessibility ----------------

function A11yTab({ d, onChange, toast, pick }: { d: Detail; onChange: () => void; toast: (m: string) => void; pick: (t: Tab) => void }) {
  const [busy, setBusy] = useState(false);
  const snap = d.snapshots.accessibility;
  const hist = d.history.accessibility ?? [];
  const url = d.project.url;
  const check = async () => {
    setBusy(true);
    try {
      const r = await send(`/api/console/projects/${d.project.slug}/check`, 'POST');
      toast(`Checked ${new URL(r.url).host}: ${r.score}/100, ${r.findings} finding${r.findings === 1 ? '' : 's'}.`);
      onChange();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const button = (
    <button type="button" className="cx-btn" onClick={check} disabled={busy || !url} title={url ? `Run the WCAG 2.2 check on ${url}` : 'Set the production URL in Settings first'}>
      {busy ? 'Checking…' : 'Check now'}
    </button>
  );
  const ciCmd = `curl -fsS -X POST https://www.bricowerx.com/api/check -H "content-type: application/json" \\\n  -d '{"url":"${url ?? 'https://your-site.com'}"}' | jq .report > a11y.json\ncurl -fsS -X POST "$CONSOLE_URL/api/console/ingest?project=${d.project.slug}" \\\n  -H "Authorization: Bearer $CONSOLE_INGEST_TOKEN" -H "content-type: application/json" --data-binary @a11y.json`;
  if (!snap) {
    return (
      <div className="cx-card cx-empty">
        <h3>Not checked yet</h3>
        <p className="cx-muted" style={{ margin: '0 auto 14px', maxWidth: 560 }}>
          {url ? `Check ${url.replace(/^https?:\/\//, '')} against WCAG 2.2: alt text, form labels, button and link names, zoom, ARIA, landmarks.` : 'Add the project’s production URL in Settings, then check it here.'}
        </p>
        <div className="cx-row" style={{ justifyContent: 'center' }}>
          {button}
          {!url && <button type="button" className="cx-btn-ghost" onClick={() => pick('settings')}>Open Settings</button>}
        </div>
        <p className="cx-muted" style={{ marginTop: 18 }}>Or after each deploy, from CI:</p>
        <div style={{ textAlign: 'left', maxWidth: 720, margin: '8px auto 0' }}><Code>{ciCmd}</Code></div>
      </div>
    );
  }
  return (
    <div>
      <div className="cx-spread" style={{ marginBottom: 16 }}>
        <p className="cx-muted" style={{ maxWidth: 640 }}>{ABOUT.accessibility}</p>
        <div className="cx-row">
          <span className="cx-muted">checked {ago(snap.scannedAt)}</span>
          {button}
        </div>
      </div>
      {hist.length > 1 && (
        <section className="cx-card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 10 }}>Accessibility score by check</h3>
          <LineChart label="Accessibility score by check" yMax={100} height={130} points={hist.map((h) => ({ x: h.at, y: h.score }))} />
        </section>
      )}
      {snap.notes && snap.notes.length > 0 && (
        <ul className="cx-muted" style={{ margin: '0 0 14px 18px' }}>
          {snap.notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      )}
      <Findings slug={d.project.slug} findings={snap.findings} triage={d.triage} onChange={onChange} toast={toast} empty={EMPTY.accessibility} />
      <p className="cx-muted" style={{ marginTop: 12 }}>
        {A11Y_LIMITS} <a href="/accessibility#contrast" target="_blank" rel="noreferrer">Contrast checker ↗</a> · <a href="/accessibility#statement" target="_blank" rel="noreferrer">Accessibility statement ↗</a>
      </p>
    </div>
  );
}

// ---------------- AI usage ----------------

function AiTab({ d, findings, onChange, toast }: { d: Detail; findings: Snapshot['findings']; onChange: () => void; toast: (m: string) => void }) {
  const code = d.snapshots['ai-code'];
  const logs = d.snapshots['ai-usage'];
  const u = logs?.usage;
  if (!code && !logs) {
    return (
      <NotScanned
        cmd={`oversight scan . -f json -o ai-code.json          # how the code uses AI\noversight logs usage.csv -f json -o ai-usage.json  # what it spends\nfor f in ai-code.json ai-usage.json; do\n  curl -fsS -X POST "$CONSOLE_URL/api/console/ingest?project=${d.project.slug}" \\\n    -H "Authorization: Bearer $CONSOLE_INGEST_TOKEN" -H "content-type: application/json" --data-binary @$f\ndone`}
      />
    );
  }
  const overBudget = u?.budgetUsd != null && u.projectedMonthlyUsd != null && u.projectedMonthlyUsd > u.budgetUsd;
  return (
    <div>
      <ScanHeader snap={code ?? logs} about={ABOUT.ai} />
      {u ? (
        <>
          <div className="cx-grid cx-grid-4">
            <div className="cx-card cx-kpi">
              <div className="cx-kpi-label">Spend{u.period ? `, ${u.period.days} days` : ''}</div>
              <div className="cx-kpi-value">{usd(u.totalCostUsd)}</div>
              <div className="cx-kpi-sub cx-muted">{u.costSource === 'estimated' ? 'Estimated from list prices' : u.costSource === 'reported' ? 'As billed' : u.costSource ?? ''}</div>
            </div>
            <div className="cx-card cx-kpi">
              <div className="cx-kpi-label">Projected / month</div>
              <div className="cx-kpi-value">{usd(u.projectedMonthlyUsd ?? null, 0)}</div>
              <div className="cx-kpi-sub">
                {u.budgetUsd != null ? <Badge grade={overBudget ? 'serious' : 'good'} label={`Budget ${usd(u.budgetUsd, 0)}`} /> : <span className="cx-muted">No budget set</span>}
              </div>
            </div>
            <div className="cx-card cx-kpi">
              <div className="cx-kpi-label">Requests</div>
              <div className="cx-kpi-value">{compact(u.requests)}</div>
              <div className="cx-kpi-sub cx-muted">{u.period ? `${shortDate(u.period.from)} – ${shortDate(u.period.to)}` : ''}</div>
            </div>
            <div className="cx-card cx-kpi">
              <div className="cx-kpi-label">Tokens in / out</div>
              <div className="cx-kpi-value" style={{ fontSize: 24 }}>{compact(u.inputTokens)} / {compact(u.outputTokens)}</div>
              <div className="cx-kpi-sub cx-muted">
                {u.inputTokens ? `${pct((u.cacheReadTokens ?? 0) / u.inputTokens, 0)} read from cache` : ''}
              </div>
            </div>
          </div>
          <div className="cx-grid cx-grid-2 cx-sec" style={{ marginTop: 16 }}>
            <section className="cx-card">
              <h3 style={{ marginBottom: 10 }}>Spend per day</h3>
              <BarChart label="AI spend per day" points={u.byDay.map((x) => ({ x: x.day, y: x.cost }))} format={(v) => usd(v, Number.isInteger(v) ? 0 : 2)} />
            </section>
            <section className="cx-card">
              <h3 style={{ marginBottom: 10 }}>Spend by model</h3>
              <HBars rows={u.byModel.slice(0, 8).map((m) => ({ key: m.key, value: m.cost, sub: `${compact(m.requests)} requests` }))} format={(v) => usd(v)} />
            </section>
            {u.byFeature.length > 0 && (
              <section className="cx-card">
                <h3 style={{ marginBottom: 10 }}>Spend by feature</h3>
                <HBars rows={u.byFeature.slice(0, 8).map((m) => ({ key: m.key, value: m.cost, sub: `${compact(m.requests)} requests` }))} format={(v) => usd(v)} />
              </section>
            )}
            {u.byUser.length > 0 && (
              <section className="cx-card">
                <h3 style={{ marginBottom: 10 }}>Spend by user or key</h3>
                <HBars rows={u.byUser.slice(0, 8).map((m) => ({ key: m.key, value: m.cost, sub: `${compact(m.requests)} requests` }))} format={(v) => usd(v)} />
              </section>
            )}
          </div>
        </>
      ) : (
        <div className="cx-card" style={{ marginBottom: 16 }}>
          <p className="cx-muted">
            No spend data yet. Export usage from your provider and send <code>oversight logs usage.csv -f json</code> to see cost by day, model and feature.
          </p>
        </div>
      )}
      <h3 style={{ margin: '24px 0 12px' }}>Findings</h3>
      <Findings slug={d.project.slug} findings={findings} triage={d.triage} onChange={onChange} toast={toast} empty={EMPTY.ai} />
    </div>
  );
}

// ---------------- settings ----------------

function SettingsTab({ project, onSaved, onDeleted, toast }: { project: Project; onSaved: () => void; onDeleted: () => void; toast: (m: string) => void }) {
  const [f, setF] = useState({
    name: project.name,
    url: project.url ?? '',
    repo: project.repo ?? '',
    workflow: project.workflow ?? '',
    ref: project.ref ?? '',
    checks: (project.checks ?? []).join(', '),
  });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setSaving(true);
    try {
      await send(`/api/console/projects/${project.slug}`, 'PATCH', {
        ...f,
        checks: f.checks.split(',').map((s) => s.trim()).filter(Boolean),
      });
      toast('Saved.');
      onSaved();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Remove ${project.name} and all its stored reports, history and triage? This can’t be undone.`)) return;
    try {
      await send(`/api/console/projects/${project.slug}`, 'DELETE');
      onDeleted();
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const field = (k: keyof typeof f, label: string, hint: string, placeholder = '') => (
    <div className="cx-field">
      <label htmlFor={`s-${k}`}>{label}</label>
      <input id={`s-${k}`} value={f[k]} placeholder={placeholder} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      <p className="cx-hint">{hint}</p>
    </div>
  );

  return (
    <div className="cx-grid cx-grid-21">
      <form className="cx-card" onSubmit={save}>
        <h3 style={{ marginBottom: 14 }}>Project</h3>
        <div className="cx-field">
          <label>Slug</label>
          <input value={project.slug} disabled />
          <p className="cx-hint">Reports for this project are sent with <code>?project={project.slug}</code>.</p>
        </div>
        {field('name', 'Name', 'Shown across the console.')}
        {field('url', 'Production URL', 'Monitoring checks on this host appear under Observability.', 'https://example.com')}
        {field('checks', 'Extra monitoring check ids', 'Comma-separated ids from checks.json, for checks on other hosts (an API, a status page).', 'founderfit-api, founderfit-cert')}
        {field('repo', 'GitHub repository', 'owner/name. Used by Run scan.', 'influstudio/60-Arabia')}
        {field('workflow', 'Scan workflow', 'Workflow file in that repo. Default brico-console.yml.', 'brico-console.yml')}
        {field('ref', 'Branch', 'Branch the scan runs on. Default main.', 'main')}
        {err && <p className="cx-error" style={{ marginTop: 10 }}>{err}</p>}
        <button className="cx-btn" type="submit" disabled={saving} style={{ marginTop: 16 }}>{saving ? 'Saving…' : 'Save'}</button>
      </form>
      <section className="cx-card" style={{ alignSelf: 'start' }}>
        <h3 style={{ marginBottom: 8 }}>Remove project</h3>
        <p className="cx-muted" style={{ marginBottom: 14 }}>
          Deletes its reports, score history and triage notes. A new report with the same name creates it again.
        </p>
        <button type="button" className="cx-btn-ghost" onClick={remove} style={{ color: 'var(--cx-critical)' }}>Remove {project.name}</button>
      </section>
    </div>
  );
}
