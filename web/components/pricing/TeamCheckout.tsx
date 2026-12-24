'use client';

import { useEffect, useState } from 'react';

type PlanState =
  | { signedIn: false }
  | { signedIn: true; workspace: string; plan: 'free' | 'team'; status: string; seats: number; trialEnd: string | null; periodEnd: string | null; cancelAtPeriodEnd: boolean };

const PRICE = 39;
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** Seats, the monthly total, and the button that opens Stripe Checkout (or the billing portal). */
export default function TeamCheckout() {
  const [state, setState] = useState<PlanState | null>(null);
  const [seats, setSeats] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/billing/plan', { cache: 'no-store' })
      .then((r) => r.json())
      .then(setState)
      .catch(() => setState({ signedIn: false }));
  }, []);

  async function go(path: '/api/billing/checkout' | '/api/billing/portal') {
    setBusy(true);
    setError('');
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ seats }) });
      const j = (await r.json()) as { url?: string; error?: string; signIn?: string };
      if (j.url) return void (window.location.href = j.url);
      if (r.status === 401) return void (window.location.href = j.signIn ?? '/console?next=/pricing');
      setError(j.error ?? 'That didn’t work. Try again.');
    } catch {
      setError('Couldn’t reach the server. Check your connection and try again.');
    }
    setBusy(false);
  }

  if (state?.signedIn && state.plan === 'team') {
    return (
      <div className="pr-cta">
        <p className="pr-now">
          <b>{state.workspace}</b> is on Team · {state.seats} developer{state.seats === 1 ? '' : 's'}
          {state.status === 'trialing' && state.trialEnd ? ` · trial until ${fmtDate(state.trialEnd)}` : ''}
          {state.cancelAtPeriodEnd && state.periodEnd ? ` · ends ${fmtDate(state.periodEnd)}` : ''}
        </p>
        <button className="cx-btn pr-btn" disabled={busy} onClick={() => go('/api/billing/portal')}>
          {busy ? 'Opening…' : 'Manage billing'}
        </button>
        {error && <p className="pr-err" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="pr-cta">
      <label className="pr-seats">
        <span>Developers</span>
        <span className="pr-stepper">
          <button type="button" aria-label="One fewer developer" onClick={() => setSeats((s) => Math.max(1, s - 1))}>−</button>
          <input
            type="number"
            min={1}
            max={200}
            value={seats}
            onChange={(e) => setSeats(Math.min(200, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
            aria-label="Number of developers"
          />
          <button type="button" aria-label="One more developer" onClick={() => setSeats((s) => Math.min(200, s + 1))}>+</button>
        </span>
      </label>
      <p className="pr-total" aria-live="polite">
        ${PRICE * seats}/month after the 14-day trial
      </p>
      <button className="cx-btn pr-btn" disabled={busy || state === null} onClick={() => go('/api/billing/checkout')}>
        {busy ? 'Opening checkout…' : 'Start 14-day free trial'}
      </button>
      <p className="cx-hint">
        {state && !state.signedIn ? (
          <>
            You’ll sign in to (or create) a free <a href="/console?next=/pricing">workspace</a> first. No card is charged until the trial ends.
          </>
        ) : (
          'No charge until the trial ends. Cancel any time from Manage billing.'
        )}
      </p>
      {error && <p className="pr-err" role="alert">{error}</p>}
    </div>
  );
}
