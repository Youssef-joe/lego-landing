'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Grade } from '@/lib/console/score';

// ---------- data loading ----------

export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    try {
      const res = await fetch(url, { cache: 'no-store' });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      if (!res.ok) throw new Error(body?.error || `Could not load (${res.status}).`);
      setData(body as T);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, reload: load };
}

export async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status}).`);
  return data;
}

export function useToast() {
  const [msg, setMsg] = useState('');
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(''), 4500);
  }, []);
  const node = msg ? <div className="cx-toast" role="status">{msg}</div> : null;
  return { show, node };
}

// ---------- formatting ----------

export function ago(iso?: string | null) {
  if (!iso) return 'never';
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export const usd = (n: number | null | undefined, digits = 2) =>
  n == null ? '—' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });

export const pct = (n: number | null | undefined, digits = 2) => (n == null ? '—' : `${(n * 100).toFixed(digits)}%`);

export const compact = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/** Older than this, a scan is called stale. */
export const STALE_MS = 7 * 24 * 60 * 60 * 1000;
export const isStale = (iso?: string | null) => !!iso && Date.now() - Date.parse(iso) > STALE_MS;

// ---------- status ----------

const GRADE_LABEL: Record<Grade, string> = {
  good: 'Healthy',
  warning: 'Needs work',
  serious: 'At risk',
  critical: 'Critical',
  none: 'No data',
};

/** Status always carries an icon and a word, never color alone. */
export function StatusIcon({ grade, size = 14 }: { grade: Grade; size?: number }) {
  const c = `var(--cx-${grade})`;
  const common = { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': true } as const;
  switch (grade) {
    case 'good':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="7" fill={c} />
          <path d="M4.8 8.2l2.1 2.1 4.3-4.6" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'warning':
      return (
        <svg {...common}>
          <path d="M8 1.5l6.8 12.2H1.2z" fill={c} strokeLinejoin="round" />
          <path d="M8 6v3.6" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="8" cy="11.6" r="0.95" fill="#fff" />
        </svg>
      );
    case 'serious':
      return (
        <svg {...common}>
          <rect x="1.5" y="1.5" width="13" height="13" rx="3" fill={c} />
          <path d="M8 4.6v4.2" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="8" cy="11.3" r="1" fill="#fff" />
        </svg>
      );
    case 'critical':
      return (
        <svg {...common}>
          <path d="M5.1 1.2h5.8l4.1 4.1v5.8l-4.1 4.1H5.1L1 11.1V5.3z" fill={c} />
          <path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.3" fill="none" stroke={c} strokeWidth="1.5" strokeDasharray="2.5 2" />
        </svg>
      );
  }
}

export function Badge({ grade, label }: { grade: Grade; label?: string }) {
  return (
    <span className="cx-badge">
      <StatusIcon grade={grade} />
      {label ?? GRADE_LABEL[grade]}
    </span>
  );
}

export const checkGrade = (s?: string | null): Grade =>
  s === 'up' ? 'good' : s === 'degraded' ? 'warning' : s === 'down' ? 'critical' : 'none';

export function Sev({ s }: { s: string }) {
  return <span className={`cx-sev cx-sev-${s}`}>{s}</span>;
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="cx-btn-ghost cx-btn-sm cx-code-copy"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => undefined);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? 'Copied' : label}
    </button>
  );
}

export function Code({ children }: { children: string }) {
  return (
    <div className="cx-code">
      <CopyButton text={children} />
      {children}
    </div>
  );
}
