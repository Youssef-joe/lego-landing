'use client';

import { useEffect, useState } from 'react';
import { Badge, Code, Sev, StatusIcon, ago } from '@/components/console/ui';
import { grade } from '@/lib/console/score';
import { A11Y_LIMITS } from '@/lib/check/limits';
import type { SiteReport, Area } from '@/lib/check/site';

const AREAS: { id: Area; label: string; about: string }[] = [
  { id: 'seo', label: 'SEO', about: 'Can search engines find, read and rank it?' },
  { id: 'aeo', label: 'AEO', about: 'Can AI assistants and answer engines use it?' },
  { id: 'security', label: 'Security', about: 'HTTPS, security headers and cookies.' },
  { id: 'accessibility', label: 'Accessibility', about: 'WCAG 2.2: alt text, labels, names, zoom, ARIA.' },
  { id: 'observability', label: 'Uptime & TLS', about: 'Response time, redirects, certificate expiry.' },
];

export default function SiteCheck({ initial }: { initial?: string }) {
  const [url, setUrl] = useState(initial ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [report, setReport] = useState<SiteReport | null>(null);
  const [cached, setCached] = useState(false);

  const run = async (target: string) => {
    if (!target.trim()) return;
    setBusy(true);
    setErr('');
    setReport(null);
    try {
      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) throw new Error(d?.error || 'The check failed. Try again.');
      setReport(d.report);
      setCached(Boolean(d.cached));
      const q = new URL(window.location.href);
      q.searchParams.set('url', target.trim());
      window.history.replaceState(null, '', q.toString());
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initial) run(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A result cached before an area existed simply doesn't show it.
  const areas = report ? AREAS.filter((a) => report.areas[a.id]) : [];
  const total = report ? areas.reduce((n, a) => n + report.areas[a.id].findings.filter((f) => f.severity !== 'info').length, 0) : 0;

  return (
    <div>
      <form
        className="ck-form"
        onSubmit={(e) => {
          e.preventDefault();
          run(url);
        }}
      >
        <label htmlFor="ck-url" className="ck-sr">Website address</label>
        <input id="ck-url" type="text" inputMode="url" autoComplete="url" placeholder="yourcompany.com" value={url} onChange={(e) => setUrl(e.target.value)} required />
        <button className="cx-btn" type="submit" disabled={busy || !url.trim()}>
          {busy ? 'Checking…' : 'Check site'}
        </button>
      </form>
      <p className="cx-muted ck-note">Free, no sign-up. We fetch the public page, robots.txt, sitemap and llms.txt, read headers and the certificate, and check the HTML against WCAG 2.2. Nothing is stored except the result for 10 minutes.</p>

      {busy && (
        <div className="cx-card" style={{ marginTop: 24 }} aria-live="polite">
          <p className="cx-muted">Fetching the page, robots.txt, sitemap, llms.txt and the certificate, and checking accessibility… this takes a few seconds.</p>
        </div>
      )}
      {err && (
        <div className="cx-card" style={{ marginTop: 24 }} role="alert">
          <Badge grade="serious" label="Couldn’t check that site" />
          <p style={{ marginTop: 6 }}>{err}</p>
        </div>
      )}

      {report && (
        <div style={{ marginTop: 28 }}>
          <div className="cx-spread">
            <div>
              <h2 style={{ fontSize: 22 }}>{new URL(report.finalUrl).host}</h2>
              <p className="cx-muted" style={{ marginTop: 2 }}>
                HTTP {report.status} in {report.responseMs} ms · checked {cached ? ago(report.checkedAt) : 'just now'}
                {report.redirects.length > 0 && ` · ${report.redirects.length} redirect${report.redirects.length === 1 ? '' : 's'}`}
              </p>
            </div>
            <Badge grade={total === 0 ? 'good' : 'warning'} label={total === 0 ? 'Nothing to fix' : `${total} thing${total === 1 ? '' : 's'} to fix`} />
          </div>

          <div className="cx-grid cx-grid-5" style={{ marginTop: 16 }}>
            {areas.map((a) => {
              const r = report.areas[a.id];
              return (
                <a key={a.id} href={`#ck-${a.id}`} className="cx-card cx-kpi" style={{ color: 'inherit', textDecoration: 'none' }}>
                  <div className="cx-spread">
                    <span className="cx-kpi-label">{a.label}</span>
                    <Badge grade={grade(r.counts)} />
                  </div>
                  <div className="cx-kpi-value">
                    {r.score}
                    <span className="cx-muted" style={{ fontSize: 14 }}> / 100</span>
                  </div>
                  <div className="cx-kpi-sub cx-muted">{a.about}</div>
                </a>
              );
            })}
          </div>

          {areas.map((a) => {
            const r = report.areas[a.id];
            const passed = report.passed[a.id] ?? [];
            return (
              <section key={a.id} id={`ck-${a.id}`} className="cx-sec">
                <h3 style={{ fontSize: 18, marginBottom: 10 }}>{a.label}</h3>
                <div className="cx-card cx-card-flush">
                  {r.findings.map((f) => (
                    <details key={f.key + f.title} className="cx-finding">
                      <summary>
                        <Sev s={f.severity} />
                        <div style={{ minWidth: 0 }}>
                          <div className="cx-finding-title">{f.title}</div>
                          <div className="cx-finding-where">{f.rule}{f.message ? ` · ${f.message}` : ''}</div>
                        </div>
                        <span />
                      </summary>
                      <div className="cx-finding-body">
                        <dl>
                          {f.why && (<><dt>Why it matters</dt><dd>{f.why}</dd></>)}
                          {f.fix && (<><dt>How to fix</dt><dd>{f.fix}</dd></>)}
                          {f.snippet && (<><dt>Where</dt><dd><pre className="ck-snippet">{f.snippet}</pre></dd></>)}
                        </dl>
                      </div>
                    </details>
                  ))}
                  {passed.map((p) => (
                    <div key={p} className="ck-pass">
                      <StatusIcon grade="good" /> <span>{p}</span>
                    </div>
                  ))}
                  {r.findings.length === 0 && passed.length === 0 && <p className="cx-muted" style={{ padding: 16 }}>Nothing to report.</p>}
                </div>
                {a.id === 'accessibility' && (
                  <p className="cx-muted" style={{ marginTop: 8 }}>
                    {A11Y_LIMITS} <a href="/accessibility#contrast">Contrast checker</a> · <a href="/accessibility#statement">Accessibility statement</a>
                  </p>
                )}
              </section>
            );
          })}

          <section className="cx-card cx-sec">
            <h3 style={{ marginBottom: 6 }}>Fix it from the code, then keep watching</h3>
            <p className="cx-muted" style={{ marginBottom: 12 }}>
              This checks the live site from outside. <b>brico</b> checks the source: it finds the same SEO and AEO problems plus secrets, injection and risky AI usage, and fixes the mechanical
              ones on a separate copy you review first.
            </p>
            <Code>{'curl -fsSL https://github.com/ScienceWerx-Inc/brico_release/releases/latest/download/install.sh | sh\nbrico guard            # security, SEO and AEO\nbrico guard --fix      # repair what is mechanical, show the rest'}</Code>
            <p style={{ marginTop: 12 }}>
              <a href="/docs/guard">How Guard works</a> · <a href="/docs/console">Monitor every project in the Console</a> · <a href="/docs/mcp">Use it from your AI assistant (MCP)</a>
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
