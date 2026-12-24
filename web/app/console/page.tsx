'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { LineChart, StatusStrip, shortTime } from '@/components/console/charts';
import PlanStrip from '@/components/console/PlanStrip';
import { useSession } from '@/components/console/Shell';
import { Badge, StatusIcon, ago, checkGrade, isStale, pct, send, useApi, useToast, usd } from '@/components/console/ui';
import { grade, type Grade } from '@/lib/console/score';
import type { ConsoleEvent, MonitorAlert, MonitorCheck, Project, Severity } from '@/lib/console/types';

type PillarSum = { counts: Record<Severity, number>; score: number; scannedAt: string; open: number; total: number } | null;
type Row = {
  project: Project;
  pillars: { security: PillarSum; seo: PillarSum; aeo: PillarSum; accessibility?: PillarSum; ai: PillarSum };
  observability: { checks: number; down: number; degraded: number; uptime24h: number | null } | null;
  spend: { totalUsd: number; projectedMonthlyUsd: number | null; budgetUsd: number | null; period: { days: number } | null } | null;
};
type CheckRow = MonitorCheck & {
  uptime24h: number | null;
  uptime7d: number | null;
  latency24h: { t: string; ms: number | null; s: string }[];
};
type Overview = {
  projects: Row[];
  checks: CheckRow[];
  events: ConsoleEvent[];
  alerts: MonitorAlert[];
  lastRun: { runId: string; runUrl?: string; generatedAt: string } | null;
  ingestConfigured: boolean;
  runConfigured: boolean;
};

const obsGrade = (o: Row['observability']): Grade => (!o ? 'none' : o.down ? 'critical' : o.degraded ? 'warning' : 'good');

function PillarCell({ p }: { p: PillarSum }) {
  if (!p) return <span className="cx-badge"><StatusIcon grade="none" /> <span className="cx-muted">Not scanned</span></span>;
  const g = grade(p.counts);
  const top = (['critical', 'high', 'medium'] as const).find((k) => p.counts[k] > 0);
  return (
    <div className="cx-cell-score">
      <span className="cx-badge">
        <StatusIcon grade={g} /> {p.score}
      </span>
      <span className="cx-muted">
        {top ? `${p.counts[top]} ${top}` : p.open ? `${p.open} minor` : 'clean'}
        {isStale(p.scannedAt) ? ' · stale' : ''}
      </span>
    </div>
  );
}

export default function ConsoleOverview() {
  const { role } = useSession();
  const { data, error, loading, reload } = useApi<Overview>('/api/console/overview');
  const toast = useToast();
  const dialog = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState({ name: '', url: '', repo: '' });
  const [formErr, setFormErr] = useState('');

  if (loading && !data) return <p className="cx-muted">Loading your projects…</p>;
  if (error && !data) return <p className="cx-error">{error}</p>;
  if (!data) return null;

  const rows = data.projects;
  const openSevere = rows.reduce((n, r) => {
    for (const p of Object.values(r.pillars)) if (p) n += p.counts.critical + p.counts.high;
    return n;
  }, 0);
  const openCritical = rows.reduce((n, r) => n + Object.values(r.pillars).reduce((m, p) => m + (p?.counts.critical ?? 0), 0), 0);
  const checksDown = data.checks.filter((c) => c.reported === 'down').length;
  const checksDegraded = data.checks.filter((c) => c.reported === 'degraded').length;
  const up24 = data.checks.map((c) => c.uptime24h).filter((v): v is number => v !== null);
  const fleetUptime = up24.length ? up24.reduce((a, b) => a + b, 0) / up24.length : null;
  const spend = rows.reduce((n, r) => n + (r.spend?.totalUsd ?? 0), 0);
  const projected = rows.reduce((n, r) => n + (r.spend?.projectedMonthlyUsd ?? 0), 0);
  const withSpend = rows.filter((r) => r.spend).length;

  const addProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    try {
      const { project } = await send('/api/console/projects', 'POST', form);
      dialog.current?.close();
      setForm({ name: '', url: '', repo: '' });
      toast.show(`${project.name} added. Send it a report from the Setup page.`);
      reload();
    } catch (err) {
      setFormErr((err as Error).message);
    }
  };

  return (
    <div>
      <PlanStrip />
      <div className="cx-spread">
        <div>
          <h1>All projects</h1>
          <p className="cx-muted" style={{ marginTop: 4 }}>
            Observability, security, SEO, AEO and AI usage in one place.
            {data.lastRun ? ` Monitoring last reported ${ago(data.lastRun.generatedAt)}.` : ''}
          </p>
        </div>
        <div className="cx-row">
          <button type="button" className="cx-btn-ghost" onClick={reload} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button type="button" className="cx-btn" onClick={() => dialog.current?.showModal()}>
            Add project
          </button>
        </div>
      </div>

      {!data.ingestConfigured && (
        <div className="cx-card" style={{ marginTop: 20, borderColor: 'var(--wash-ochre)', background: '#FFFBF3' }}>
          <Badge grade="warning" label="Reports can’t be received yet" />
          <p style={{ marginTop: 6 }}>
            Set <code>CONSOLE_INGEST_TOKEN</code> on this deployment, then follow <Link href="/console/setup">Setup</Link>.
          </p>
        </div>
      )}

      <div className="cx-grid cx-grid-4" style={{ marginTop: 24 }}>
        <div className="cx-card cx-kpi">
          <div className="cx-kpi-label">Open critical &amp; high</div>
          <div className="cx-kpi-value">{openSevere}</div>
          <div className="cx-kpi-sub">
            <Badge grade={openCritical ? 'critical' : openSevere ? 'serious' : 'good'} label={openCritical ? `${openCritical} critical` : openSevere ? 'No critical' : 'All clear'} />
          </div>
        </div>
        <div className="cx-card cx-kpi">
          <div className="cx-kpi-label">Services up</div>
          <div className="cx-kpi-value">
            {data.checks.length ? `${data.checks.length - checksDown}/${data.checks.length}` : '—'}
          </div>
          <div className="cx-kpi-sub">
            {data.checks.length ? (
              <Badge
                grade={checksDown ? 'critical' : checksDegraded ? 'warning' : 'good'}
                label={checksDown ? `${checksDown} down` : checksDegraded ? `${checksDegraded} degraded` : 'All operational'}
              />
            ) : (
              <span className="cx-muted">No monitoring yet</span>
            )}
          </div>
        </div>
        <div className="cx-card cx-kpi">
          <div className="cx-kpi-label">Uptime, last 24 h</div>
          <div className="cx-kpi-value">{pct(fleetUptime)}</div>
          <div className="cx-kpi-sub cx-muted">Average across {up24.length} check{up24.length === 1 ? '' : 's'}</div>
        </div>
        <div className="cx-card cx-kpi">
          <div className="cx-kpi-label">AI spend (latest reports)</div>
          <div className="cx-kpi-value">{withSpend ? usd(spend) : '—'}</div>
          <div className="cx-kpi-sub cx-muted">
            {withSpend ? `≈ ${usd(projected, 0)} / month projected · ${withSpend} project${withSpend === 1 ? '' : 's'}` : 'No usage logs yet'}
          </div>
        </div>
      </div>

      <section className="cx-sec">
        <div className="cx-spread">
          <h2>Projects</h2>
          <span className="cx-muted">Score weighs open findings: critical 25, high 10, medium 4, low 1. One critical ≈ 73.</span>
        </div>
        {rows.length === 0 ? (
          <div className="cx-card cx-empty">
            <h3>No projects yet</h3>
            <p className="cx-muted">Add one, or send a first report from CI and it will appear here.</p>
            <p style={{ marginTop: 14 }}>
              <Link className="cx-btn" href="/console/setup">Connect a project</Link>
            </p>
          </div>
        ) : (
          <div className="cx-card cx-card-flush cx-table-wrap">
            <table className="cx-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Observability</th>
                  <th>Security</th>
                  <th>SEO</th>
                  <th>AEO</th>
                  <th>Accessibility</th>
                  <th>AI usage</th>
                  <th className="cx-num">AI spend</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const last = Object.values(r.pillars).map((p) => p?.scannedAt).filter(Boolean).sort().at(-1);
                  return (
                    <tr key={r.project.slug}>
                      <td>
                        <Link href={`/console/${r.project.slug}`} className="cx-proj-name">{r.project.name}</Link>
                        <div className="cx-muted">{last ? `Scanned ${ago(last)}` : 'Never scanned'}</div>
                      </td>
                      <td>
                        {r.observability ? (
                          <div className="cx-cell-score">
                            <Badge
                              grade={obsGrade(r.observability)}
                              label={r.observability.down ? `${r.observability.down} down` : r.observability.degraded ? 'Degraded' : 'Up'}
                            />
                            <span className="cx-muted">{pct(r.observability.uptime24h)} · 24 h</span>
                          </div>
                        ) : (
                          <span className="cx-badge"><StatusIcon grade="none" /> <span className="cx-muted">No checks</span></span>
                        )}
                      </td>
                      <td><PillarCell p={r.pillars.security} /></td>
                      <td><PillarCell p={r.pillars.seo} /></td>
                      <td><PillarCell p={r.pillars.aeo} /></td>
                      <td><PillarCell p={r.pillars.accessibility ?? null} /></td>
                      <td><PillarCell p={r.pillars.ai} /></td>
                      <td className="cx-num">
                        {r.spend ? usd(r.spend.totalUsd) : <span className="cx-muted">—</span>}
                        {r.spend?.period && <div className="cx-muted">{r.spend.period.days} days</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="cx-grid cx-grid-21 cx-sec">
        <section>
          <div className="cx-spread" style={{ marginBottom: 12 }}>
            <h2>Services</h2>
            {data.lastRun?.runUrl && <a href={data.lastRun.runUrl} target="_blank" rel="noreferrer" className="cx-muted">Last monitoring run ↗</a>}
          </div>
          {data.checks.length === 0 ? (
            <div className="cx-card cx-empty">
              <h3>No uptime data yet</h3>
              <p className="cx-muted">
                {role === 'owner' ? 'Point the monitoring workflow at this console (Setup, step 4).' : 'Send a monitoring run report to see uptime and TLS here. Hosted uptime checks for workspaces are coming soon.'}
              </p>
            </div>
          ) : (
            <div className="cx-stack">
              {data.checks.map((c) => (
                <div key={c.id} className="cx-card">
                  <div className="cx-spread">
                    <div>
                      <div className="cx-proj-name">{c.name}</div>
                      <div className="cx-finding-where">{c.target}</div>
                    </div>
                    <div className="cx-row">
                      <Badge grade={checkGrade(c.reported)} label={c.reported === 'up' ? 'Up' : c.reported === 'down' ? 'Down' : 'Degraded'} />
                      <span className="cx-muted">since {ago(c.since)}</span>
                    </div>
                  </div>
                  {c.reason && c.status !== 'up' && <p className="cx-muted" style={{ marginTop: 6 }}>{c.reason}</p>}
                  <div className="cx-grid cx-grid-2" style={{ marginTop: 12, alignItems: 'end' }}>
                    <div>
                      <div className="cx-muted" style={{ marginBottom: 6 }}>Last {Math.min(48, c.latency24h.length)} runs</div>
                      <StatusStrip points={c.latency24h} />
                      <div className="cx-muted" style={{ marginTop: 6 }}>
                        Uptime {pct(c.uptime24h)} (24 h) · {pct(c.uptime7d)} (7 d)
                        {c.certDaysLeft != null ? ` · certificate ${c.certDaysLeft} days left` : ''}
                      </div>
                    </div>
                    {c.latency24h.some((p) => p.ms != null) && (
                      <LineChart
                        label={`${c.name} response time, last 24 hours`}
                        height={90}
                        points={c.latency24h.map((p) => ({ x: p.t, y: p.ms }))}
                        format={(v) => `${Math.round(v)} ms`}
                        xFormat={shortTime}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 style={{ marginBottom: 12 }}>Activity</h2>
          <div className="cx-card">
            {data.events.length === 0 ? (
              <p className="cx-muted">Nothing yet. Reports, triage and incidents show up here.</p>
            ) : (
              <ul className="cx-feed">
                {data.events.map((e, i) => (
                  <li key={i}>
                    <StatusIcon grade={e.level === 'bad' ? 'serious' : e.level === 'good' ? 'good' : 'none'} />
                    <div>
                      <div className="cx-feed-text">{e.text}</div>
                      <div className="cx-feed-meta">
                        {e.project ? (
                          <Link href={`/console/${e.project}`}>{rows.find((r) => r.project.slug === e.project)?.project.name ?? e.project}</Link>
                        ) : (
                          'Monitoring'
                        )}{' '}
                        · {ago(e.at)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <dialog ref={dialog} className="cx-dialog cx" style={{ minHeight: 0 }}>
        <form onSubmit={addProject}>
          <h2 style={{ marginBottom: 14 }}>Add a project</h2>
          <div className="cx-field">
            <label htmlFor="np-name">Name</label>
            <input id="np-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="60 Arabia" />
            <p className="cx-hint">Reports find it by this name, or by <code>?project=</code> on the upload.</p>
          </div>
          <div className="cx-field">
            <label htmlFor="np-url">Production URL</label>
            <input id="np-url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://60arabia.com" />
            <p className="cx-hint">Monitoring checks on this host are shown under the project.</p>
          </div>
          <div className="cx-field">
            <label htmlFor="np-repo">GitHub repository</label>
            <input id="np-repo" value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} placeholder="influstudio/60-Arabia" />
            <p className="cx-hint">Optional. Links the project to its code.</p>
          </div>
          {formErr && <p className="cx-error" style={{ marginTop: 10 }}>{formErr}</p>}
          <div className="cx-row" style={{ marginTop: 18, justifyContent: 'flex-end' }}>
            <button type="button" className="cx-btn-ghost" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" className="cx-btn">Add project</button>
          </div>
        </form>
      </dialog>
      {toast.node}
    </div>
  );
}
