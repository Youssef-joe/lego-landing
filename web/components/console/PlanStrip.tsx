'use client';

import { useEffect, useState } from 'react';

type Plan = { signedIn: boolean; plan?: 'free' | 'team'; status?: string; seats?: number; trialEnd?: string | null; periodEnd?: string | null; cancelAtPeriodEnd?: boolean };

const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '');

/** The workspace's plan at the top of the Console, with the one action that fits it. */
export default function PlanStrip() {
  const [p, setP] = useState<Plan | null>(null);
  const [justPaid, setJustPaid] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const paid = new URLSearchParams(window.location.search).get('billing') === 'success';
    setJustPaid(paid);
    const load = () => fetch('/api/billing/plan', { cache: 'no-store' }).then((r) => r.json()).then(setP).catch(() => undefined);
    void load();
    // Stripe's webhook can land a few seconds after the redirect back.
    if (paid) {
      const t = setInterval(load, 3000);
      setTimeout(() => clearInterval(t), 30000);
      return () => clearInterval(t);
    }
  }, []);

  if (!p?.signedIn) return null;

  const manage = async () => {
    setBusy(true);
    const r = await fetch('/api/billing/portal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then((x) => x.json()).catch(() => ({}));
    if (r.url) window.location.href = r.url;
    else setBusy(false);
  };

  if (p.plan === 'team') {
    return (
      <div className="cx-card cx-plan" role="status">
        <span>
          <b>Team</b> · {p.seats} developer{p.seats === 1 ? '' : 's'}
          {p.status === 'trialing' && p.trialEnd ? ` · free trial until ${day(p.trialEnd)}` : ''}
          {p.status === 'past_due' ? ' · the last payment failed; update your card' : ''}
          {p.cancelAtPeriodEnd && p.periodEnd ? ` · ends ${day(p.periodEnd)}` : ''}
          {justPaid ? ' · welcome aboard' : ''}
        </span>
        <button className="cx-btn-ghost cx-btn-sm" onClick={manage} disabled={busy}>
          {busy ? 'Opening…' : 'Manage billing'}
        </button>
      </div>
    );
  }
  return (
    <div className="cx-card cx-plan" role="status">
      <span>
        {justPaid ? (
          'Payment received. Your Team plan is switching on; this takes a few seconds.'
        ) : (
          <>
            <b>Free</b> plan. Team adds feature memory, reuse across projects and the Builder.
          </>
        )}
      </span>
      {!justPaid && (
        <a className="cx-btn cx-btn-sm" href="/pricing">
          Try Team free for 14 days
        </a>
      )}
    </div>
  );
}
