'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [token, setToken] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/console/session', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setAuthed(Boolean(d?.authed)))
      .catch(() => setAuthed(false));
  }, []);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) throw new Error(d?.error || 'Sign-in failed.');
      setToken('');
      setAuthed(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthed(false);
  };

  const nav = [
    { href: '/console', label: 'Overview', on: path === '/console' || (path.startsWith('/console/') && !path.startsWith('/console/setup')) },
    { href: '/console/setup', label: 'Setup', on: path.startsWith('/console/setup') },
  ];

  return (
    <div className="cx">
      <header className="cx-top">
        <div className="cx-top-in">
          <Link href="/console" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Console</small>
          </Link>
          {authed && (
            <nav className="cx-nav" aria-label="Console">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} aria-current={n.on ? 'page' : undefined}>
                  {n.label}
                </Link>
              ))}
            </nav>
          )}
          <div className="cx-top-right">
            {authed && (
              <button type="button" className="cx-btn-ghost cx-btn-sm" onClick={logout}>
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      {authed === null && <main className="cx-main"><p className="cx-muted">Checking your session…</p></main>}

      {authed === false && (
        <main className="cx-main">
          <div className="cx-login">
            <form className="cx-card" onSubmit={login}>
              <h1 style={{ fontSize: 24, marginBottom: 6 }}>Sign in</h1>
              <p className="cx-muted" style={{ marginBottom: 18 }}>
                Security, SEO, AEO, AI usage and uptime for every project. Use the admin token.
              </p>
              <div className="cx-field">
                <label htmlFor="cx-token">Admin token</label>
                <input id="cx-token" type="password" autoComplete="current-password" value={token} onChange={(e) => setToken(e.target.value)} required />
              </div>
              {err && <p className="cx-error" style={{ marginTop: 10 }}>{err}</p>}
              <button className="cx-btn" type="submit" disabled={busy || !token} style={{ marginTop: 16, width: '100%' }}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
        </main>
      )}

      {authed === true && <main className="cx-main">{children}</main>}
    </div>
  );
}
