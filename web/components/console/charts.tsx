'use client';

import { useEffect, useRef, useState } from 'react';

/** Single-series charts: one hue, thin marks, recessive grid, hover tooltip on every point. */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

const shortDate = (s: string) => {
  const d = new Date(s.length <= 10 ? s + 'T00:00:00Z' : s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: s.length <= 10 ? 'UTC' : undefined });
};
const shortTime = (s: string) => new Date(s).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

type Pt = { x: string; y: number | null };

const PAD = { l: 44, r: 12, t: 10, b: 24 };

export function LineChart({
  points,
  height = 160,
  format = (v: number) => String(Math.round(v)),
  xFormat = shortDate,
  yMax,
  label,
}: {
  points: Pt[];
  height?: number;
  format?: (v: number) => string;
  xFormat?: (x: string) => string;
  yMax?: number;
  label: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const vals = points.map((p) => p.y).filter((v): v is number => v !== null);
  if (vals.length === 0) return <p className="cx-muted">No data yet.</p>;
  const max = yMax ?? niceMax(Math.max(...vals) * 1.1);
  const iw = Math.max(0, w - PAD.l - PAD.r);
  const ih = height - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => PAD.t + ih - (v / max) * ih;
  // Break the line at gaps (null) rather than drawing through them.
  let d = '';
  let pen = false;
  points.forEach((p, i) => {
    if (p.y === null) {
      pen = false;
      return;
    }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`;
    pen = true;
  });
  const ticks = [0, max / 2, max];
  const xt = points.length > 1 ? [0, Math.floor((points.length - 1) / 2), points.length - 1] : [0];
  const h = hover !== null ? points[hover] : null;

  return (
    <div ref={ref} className="cx-chart-wrap" role="img" aria-label={label}>
      {w > 0 && (
        <svg
          className="cx-chart"
          width={w}
          height={height}
          onPointerMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const px = e.clientX - r.left - PAD.l;
            const i = points.length === 1 ? 0 : Math.round((px / iw) * (points.length - 1));
            setHover(Math.max(0, Math.min(points.length - 1, i)));
          }}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line className="cx-gridline" x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} />
              <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text>
            </g>
          ))}
          {xt.map((i) => (
            <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
              {xFormat(points[i].x)}
            </text>
          ))}
          <path d={d} fill="none" stroke="var(--cx-series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {/* Short series (a project's first few scans) get a marker on every point, so one scan is still visible. */}
          {points.length <= 12 &&
            points.map((p, i) =>
              p.y === null ? null : <circle key={i} cx={x(i)} cy={y(p.y)} r={4} fill="var(--cx-series)" stroke="#fff" strokeWidth={2} />,
            )}
          {h && h.y !== null && hover !== null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--hairline)" />
              <circle cx={x(hover)} cy={y(h.y)} r={4.5} fill="var(--cx-series)" stroke="#fff" strokeWidth={2} />
            </>
          )}
        </svg>
      )}
      {h && hover !== null && (
        <div className="cx-tip" style={{ left: x(hover), top: h.y !== null ? y(h.y) : PAD.t }}>
          {xFormat(h.x)} · <b>{h.y === null ? 'no data' : format(h.y)}</b>
        </div>
      )}
    </div>
  );
}

export function BarChart({
  points,
  height = 160,
  format = (v: number) => String(v),
  label,
}: {
  points: Pt[];
  height?: number;
  format?: (v: number) => string;
  label: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  if (points.length === 0) return <p className="cx-muted">No data yet.</p>;
  const max = niceMax(Math.max(...points.map((p) => p.y ?? 0)) * 1.1);
  const iw = Math.max(0, w - PAD.l - PAD.r);
  const ih = height - PAD.t - PAD.b;
  const slot = iw / points.length;
  const bw = Math.max(1, slot - 2); // 2px surface gap between bars
  const y = (v: number) => PAD.t + ih - (v / max) * ih;
  const r = Math.min(4, bw / 2);
  const bar = (i: number, v: number) => {
    const x0 = PAD.l + i * slot + 1;
    const top = y(v);
    const base = PAD.t + ih;
    if (base - top < r) return `M${x0},${base}V${top}H${x0 + bw}V${base}Z`;
    return `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${base}Z`;
  };
  const xt = points.length > 1 ? [0, points.length - 1] : [0];
  const h = hover !== null ? points[hover] : null;
  return (
    <div ref={ref} className="cx-chart-wrap" role="img" aria-label={label}>
      {w > 0 && (
        <svg className="cx-chart" width={w} height={height} onPointerLeave={() => setHover(null)}>
          {[0, max / 2, max].map((t) => (
            <g key={t}>
              <line className="cx-gridline" x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} />
              <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text>
            </g>
          ))}
          {points.map((p, i) => (
            <g key={i} onPointerEnter={() => setHover(i)}>
              {/* hit target is the whole column, not just the bar */}
              <rect x={PAD.l + i * slot} y={PAD.t} width={slot} height={ih} fill="transparent" />
              {(p.y ?? 0) > 0 && <path d={bar(i, p.y ?? 0)} fill="var(--cx-series)" opacity={hover === null || hover === i ? 1 : 0.55} />}
            </g>
          ))}
          <line className="cx-axis" x1={PAD.l} x2={w - PAD.r} y1={PAD.t + ih} y2={PAD.t + ih} />
          {xt.map((i) => (
            <text key={i} x={PAD.l + i * slot + slot / 2} y={height - 6} textAnchor={i === 0 ? 'start' : 'end'}>
              {shortDate(points[i].x)}
            </text>
          ))}
        </svg>
      )}
      {h && hover !== null && (
        <div className="cx-tip" style={{ left: PAD.l + hover * slot + slot / 2, top: y(h.y ?? 0) }}>
          {shortDate(h.x)} · <b>{format(h.y ?? 0)}</b>
        </div>
      )}
    </div>
  );
}

/** Ranked magnitudes with the value printed beside each bar. */
export function HBars({ rows, format }: { rows: { key: string; value: number; sub?: string }[]; format: (v: number) => string }) {
  if (rows.length === 0) return <p className="cx-muted">No data yet.</p>;
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return (
    <div>
      {rows.map((r) => (
        <div key={r.key} className="cx-hbar" title={r.sub ? `${r.key}: ${format(r.value)} · ${r.sub}` : `${r.key}: ${format(r.value)}`}>
          <span className="cx-hbar-name">{r.key}</span>
          <span className="cx-hbar-track">
            <span className="cx-hbar-fill" style={{ display: 'block', width: `${Math.max(1, (r.value / max) * 100)}%` }} />
          </span>
          <span className="cx-hbar-val">{format(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Last N monitoring runs, oldest left. Each tick names its time and result on hover. */
export function StatusStrip({ points, n = 48 }: { points: { t: string; s: string; ms?: number | null }[]; n?: number }) {
  const pts = points.slice(-n);
  const pad = Array.from({ length: Math.max(0, n - pts.length) });
  return (
    <div className="cx-strip" role="img" aria-label={`Last ${pts.length} checks: ${pts.filter((p) => p.s === 'down').length} down`}>
      {pad.map((_, i) => <span key={`p${i}`} />)}
      {pts.map((p, i) => (
        <span key={i} className={`s-${p.s}`} title={`${shortDate(p.t)} ${shortTime(p.t)} · ${p.s}${p.ms != null ? ` · ${p.ms} ms` : ''}`} />
      ))}
    </div>
  );
}

export { shortTime, shortDate };
