'use client';

import { useState, type FormEvent } from 'react';
import { submitWaitlist } from '@/lib/waitlist/client';

/** Agency pilot requests land in the waitlist store with source "agency-pilot", listed in /admin. */
export default function PilotForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const company = String(data.get('company') ?? '').trim();
    if (!email) return;
    setState('sending');
    setError('');
    const result = await submitWaitlist({ email, company, source: 'agency-pilot' });
    if (result.ok) {
      setState('done');
    } else {
      setError(result.error);
      setState('idle');
    }
  };

  if (state === 'done') {
    return (
      <p className="ag-done" role="status">
        Thanks. We&apos;ll email you within two working days to set up the call.
      </p>
    );
  }

  return (
    <form className="ag-form" onSubmit={onSubmit}>
      <label className="cx-field">
        <span>Work email</span>
        <input type="email" name="email" autoComplete="email" required placeholder="you@agency.com" />
      </label>
      <label className="cx-field">
        <span>Agency</span>
        <input type="text" name="company" autoComplete="organization" placeholder="Agency name" />
      </label>
      <button type="submit" className="cx-btn pr-btn" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Request a pilot'}
      </button>
      {error && <p className="cx-error">{error}</p>}
    </form>
  );
}
