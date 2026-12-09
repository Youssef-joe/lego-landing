'use client';

import { useMemo, useState } from 'react';
import { Sev, send } from './ui';
import { SEVERITIES, type Finding, type Triage, type TriageState } from '@/lib/console/types';

const STATE_LABEL: Record<TriageState, string> = {
  acknowledged: 'Acknowledged',
  accepted: 'Risk accepted',
  'false-positive': 'False positive',
};

type Show = 'open' | 'triaged' | 'all';

export default function Findings({
  slug,
  findings,
  triage,
  onChange,
  toast,
  empty,
}: {
  slug: string;
  findings: Finding[];
  triage: Record<string, Triage>;
  onChange: () => void;
  toast: (m: string) => void;
  empty: string;
}) {
  const [q, setQ] = useState('');
  const [sev, setSev] = useState<string>('');
  const [show, setShow] = useState<Show>('open');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');

  const closed = (f: Finding) => {
    const t = triage[f.key];
    return !!t && t.state !== 'acknowledged';
  };

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return findings.filter((f) => {
      if (sev && f.severity !== sev) return false;
      if (show === 'open' && closed(f)) return false;
      if (show === 'triaged' && !triage[f.key]) return false;
      if (!needle) return true;
      return [f.rule, f.title, f.file, f.message, f.category].some((s) => s?.toLowerCase().includes(needle));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findings, triage, q, sev, show]);

  const bySev = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of findings) if (!closed(f)) c[f.severity] = (c[f.severity] ?? 0) + 1;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findings, triage]);

  const mark = async (f: Finding, state: TriageState | null) => {
    setBusy(f.key);
    try {
      await send(`/api/console/projects/${slug}/triage`, 'POST', { key: f.key, state, note: notes[f.key] ?? '', title: f.title });
      toast(state ? `${f.title}: ${STATE_LABEL[state].toLowerCase()}` : `${f.title} reopened`);
      onChange();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  if (findings.length === 0) return <div className="cx-card cx-empty"><h3>Nothing found</h3><p className="cx-muted">{empty}</p></div>;

  return (
    <div>
      <div className="cx-filters">
        <input type="search" placeholder="Search rule, title, file…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search findings" />
        <select value={sev} onChange={(e) => setSev(e.target.value)} aria-label="Severity">
          <option value="">All severities</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s} {bySev[s] ? `(${bySev[s]})` : ''}
            </option>
          ))}
        </select>
        <select value={show} onChange={(e) => setShow(e.target.value as Show)} aria-label="Status">
          <option value="open">Open</option>
          <option value="triaged">Triaged</option>
          <option value="all">All</option>
        </select>
        <span className="cx-muted">{rows.length} shown</span>
      </div>
      <div className="cx-card cx-card-flush">
        {rows.length === 0 && <p className="cx-muted" style={{ padding: 16 }}>No findings match.</p>}
        {rows.map((f) => {
          const t = triage[f.key];
          return (
            <details key={f.key + (f.line ?? '')} className={`cx-finding ${closed(f) ? 'cx-finding-done' : ''}`}>
              <summary>
                <Sev s={f.severity} />
                <div style={{ minWidth: 0 }}>
                  <div className="cx-finding-title">{f.title}</div>
                  <div className="cx-finding-where">
                    {f.rule} · {f.file ? `${f.file}${f.line ? `:${f.line}` : ''}` : 'project'}
                  </div>
                </div>
                <div className="cx-row" style={{ gap: 6 }}>
                  {f.autofix && <span className="cx-tag cx-tag-auto" title={`brico fix can repair this (${f.autofix})`}>auto-fixable</span>}
                  {t && <span className="cx-tag">{STATE_LABEL[t.state]}</span>}
                </div>
              </summary>
              <div className="cx-finding-body">
                <dl>
                  {f.message && (<><dt>What was found</dt><dd>{f.message}</dd></>)}
                  {f.snippet && (<><dt>Code</dt><dd><pre>{f.snippet}</pre></dd></>)}
                  {f.why && (<><dt>Why it matters</dt><dd>{f.why}</dd></>)}
                  {f.fix && (<><dt>How to fix</dt><dd>{f.fix}</dd></>)}
                  {f.seen && (<><dt>Seen before</dt><dd>{f.seen}</dd></>)}
                  {t && (<><dt>Triage</dt><dd>{STATE_LABEL[t.state]}{t.note ? `: ${t.note}` : ''} <span className="cx-muted">({new Date(t.at).toLocaleDateString()})</span></dd></>)}
                </dl>
                {f.autofix && (
                  <p className="cx-muted" style={{ marginTop: 10 }}>
                    Repair locally with <code>brico fix</code> (or <code>brico guard --fix</code>), then re-scan.
                  </p>
                )}
                <div className="cx-triage">
                  {t ? (
                    <button type="button" className="cx-btn-ghost cx-btn-sm" disabled={busy === f.key} onClick={() => mark(f, null)}>
                      Reopen
                    </button>
                  ) : (
                    <>
                      <input
                        placeholder="Note (required to accept or dismiss)"
                        value={notes[f.key] ?? ''}
                        onChange={(e) => setNotes({ ...notes, [f.key]: e.target.value })}
                        aria-label="Triage note"
                      />
                      <button type="button" className="cx-btn-ghost cx-btn-sm" disabled={busy === f.key} onClick={() => mark(f, 'acknowledged')}>
                        Acknowledge
                      </button>
                      <button type="button" className="cx-btn-ghost cx-btn-sm" disabled={busy === f.key || !notes[f.key]?.trim()} onClick={() => mark(f, 'accepted')}>
                        Accept risk
                      </button>
                      <button type="button" className="cx-btn-ghost cx-btn-sm" disabled={busy === f.key || !notes[f.key]?.trim()} onClick={() => mark(f, 'false-positive')}>
                        False positive
                      </button>
                    </>
                  )}
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
