'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { CopyButton } from './ui';

export type Session = {
  role: 'owner' | 'workspace';
  workspace: { id: string; name: string; createdAt: string } | null;
};

const SessionContext = createContext<Session>({ role: 'owner', workspace: null });
/** Who is signed in. Pages use it to show the owner-only parts (Run scan, env setup). */
export const useSession = () => useContext(SessionContext);

type Mode = 'create' | 'key' | 'owner';

/** Where to go after signing in: ?next=/pricing. Only paths on this site. */
function nextPath(): string | null {
  if (typeof window === 'undefined') return null;
  const n = new URLSearchParams(window.location.search).get('next') ?? '';
  return /^\/(?!\/)[\w\-/?=&.]*$/.test(n) ? n : null;
}

/** Signed in: continue to ?next= if there is one, else show the console. */
const afterSignIn = (load: () => Promise<void>) => {
  const n = nextPath();
  if (n) window.location.href = n;
  else return load();
};

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await res.json().catch(() => null);
  if (!res.ok) throw new Error(d?.error || 'That didn’t work. Try again.');
  return d;
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState<Mode>('create');
  const [value, setValue] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);

  const load = () =>
    fetch('/api/console/session', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setEnabled(d?.workspacesEnabled !== false);
        setSession(d?.authed ? { role: d.role, workspace: d.workspace } : null);
      })
      .catch(() => setSession(null));

  useEffect(() => {
    load();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'create') {
        const d = await post('/api/console/workspace', { name: value });
        setNewKey(d.key);
      } else if (mode === 'key') {
        await post('/api/console/session', { key: value });
        await afterSignIn(load);
      } else {
        await post('/api/admin/login', { token: value });
        await afterSignIn(load);
      }
      setValue('');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await fetch('/api/console/session', { method: 'DELETE' });
    setSession(null);
    setNewKey(null);
  };

  const pick = (m: Mode) => {
    setMode(m);
    setErr('');
    setValue('');
  };

  const nav = [
    { href: '/console', label: 'Overview', on: path === '/console' || (path.startsWith('/console/') && !path.startsWith('/console/setup')) },
    { href: '/console/setup', label: 'Setup', on: path.startsWith('/console/setup') },
  ];
  const authed = !!session && !newKey;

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
            {authed && session.workspace && <span className="cx-muted cx-ws-name">{session.workspace.name}</span>}
            {authed && (
              <button type="button" className="cx-btn-ghost cx-btn-sm" onClick={logout}>
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      {session === undefined && (
        <main className="cx-main">
          <p className="cx-muted">Checking your session…</p>
        </main>
      )}

      {newKey && (
        <main className="cx-main">
          <div className="cx-login cx-login-wide">
            <div className="cx-card cx-keycard">
              <h1 style={{ fontSize: 24, marginBottom: 6 }}>Your workspace is ready</h1>
              <p className="cx-muted" style={{ marginBottom: 14 }}>
                This is your workspace key. It signs you in here, sends reports from CI, and connects your AI assistant. <b>It is shown only this once</b>: save it in
                your password manager and as a CI secret named <code>BRICOWERX_KEY</code>.
              </p>
              <div className="cx-keybox">
                <code>{newKey}</code>
                <CopyButton text={newKey} />
              </div>
              <button type="button" className="cx-btn" style={{ marginTop: 16, width: '100%' }} onClick={() => { setNewKey(null); void afterSignIn(load); }}>
                {nextPath() === '/pricing' ? 'I saved it, continue to checkout' : 'I saved it, open the console'}
              </button>
            </div>
          </div>
        </main>
      )}

      {session === null && !newKey && (
        <main className="cx-main">
          <div className="cx-login">
            <form className="cx-card" onSubmit={submit}>
              <h1 style={{ fontSize: 24, marginBottom: 6 }}>{mode === 'owner' ? 'Owner sign-in' : 'BricoWerx Console'}</h1>
              <p className="cx-muted" style={{ marginBottom: 16 }}>
                Security, SEO and AEO scores for every project, fed by <code>brico guard</code> in your CI. Free.
              </p>

              {mode !== 'owner' && (
                <div className="cx-switch" role="tablist">
                  <button type="button" role="tab" aria-selected={mode === 'create'} onClick={() => pick('create')}>
                    New workspace
                  </button>
                  <button type="button" role="tab" aria-selected={mode === 'key'} onClick={() => pick('key')}>
                    I have a key
                  </button>
                </div>
              )}

              {mode === 'create' && !enabled ? (
                <p className="cx-muted">New workspaces are not open yet.</p>
              ) : (
                <div className="cx-field">
                  <label htmlFor="cx-in">{mode === 'create' ? 'Workspace name' : mode === 'key' ? 'Workspace key' : 'Admin token'}</label>
                  <input
                    id="cx-in"
                    type={mode === 'create' ? 'text' : 'password'}
                    autoComplete={mode === 'create' ? 'organization' : 'current-password'}
                    placeholder={mode === 'create' ? 'Your team or company' : mode === 'key' ? 'bwx_…' : ''}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    maxLength={mode === 'create' ? 60 : 200}
                    required
                  />
                  {mode === 'create' && <p className="cx-hint">No email or password. You get one key that does everything; keep it safe.</p>}
                </div>
              )}
              {err && <p className="cx-error" style={{ marginTop: 10 }}>{err}</p>}
              {!(mode === 'create' && !enabled) && (
                <button className="cx-btn" type="submit" disabled={busy || !value.trim()} style={{ marginTop: 16, width: '100%' }}>
                  {busy ? 'One moment…' : mode === 'create' ? 'Create free workspace' : 'Sign in'}
                </button>
              )}
              <p className="cx-hint" style={{ marginTop: 14, textAlign: 'center' }}>
                {mode === 'owner' ? (
                  <button type="button" className="cx-link" onClick={() => pick('create')}>Back to workspaces</button>
                ) : (
                  <>
                    Just want a quick look? <Link href="/check">Check a website</Link> without an account ·{' '}
                    <button type="button" className="cx-link" onClick={() => pick('owner')}>Site owner</button>
                  </>
                )}
              </p>
            </form>
          </div>
        </main>
      )}

      {authed && (
        <SessionContext.Provider value={session}>
          <main className="cx-main">{children}</main>
        </SessionContext.Provider>
      )}
    </div>
  );
}
