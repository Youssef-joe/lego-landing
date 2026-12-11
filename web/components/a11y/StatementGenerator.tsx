'use client';

import { useMemo, useState } from 'react';

type Status = 'full' | 'partial' | 'none';
const STATUS_TEXT: Record<Status, string> = {
  full: 'fully conforms to',
  partial: 'partially conforms to',
  none: 'does not yet conform to',
};

/**
 * An accessibility statement in the shape the W3C WAI statement guidance
 * recommends: commitment, conformance status, known limitations, how it was
 * assessed, and how to report a problem. Only what the user fills in is
 * written; nothing is invented.
 */
export function statement(v: {
  org: string;
  site: string;
  level: string;
  status: Status;
  limits: string;
  email: string;
  phone: string;
  response: string;
  method: string;
  date: string;
}) {
  const org = v.org.trim() || 'We';
  const site = v.site.trim();
  const out: string[] = [];
  out.push(`Accessibility statement${site ? ` for ${site}` : ''}`);
  out.push('');
  out.push(`${org} ${org === 'We' ? 'are' : 'is'} committed to making ${site || 'this website'} usable by everyone, including people who use screen readers, keyboard navigation, magnification or voice control.`);
  out.push('');
  out.push('Conformance status');
  out.push(`${site || 'This website'} ${STATUS_TEXT[v.status]} the Web Content Accessibility Guidelines (WCAG) 2.2 level ${v.level}.${v.status === 'partial' ? ' Some parts of the content do not fully conform yet; they are listed below.' : ''}`);
  const limits = v.limits.split('\n').map((l) => l.trim()).filter(Boolean);
  if (limits.length) {
    out.push('');
    out.push('Known limitations');
    for (const l of limits) out.push(`- ${l}`);
  }
  out.push('');
  out.push('How we assessed it');
  out.push(`${v.method}${v.date ? ` Last reviewed on ${v.date}.` : ''}`);
  const contact = [v.email.trim() && `Email: ${v.email.trim()}`, v.phone.trim() && `Phone: ${v.phone.trim()}`].filter(Boolean);
  out.push('');
  out.push('Feedback and contact');
  out.push(`If you find a barrier on ${site || 'this website'}, tell us and we will help you get the information another way and fix the page.${v.response.trim() ? ` We reply within ${v.response.trim()}.` : ''}`);
  for (const c of contact) out.push(c as string);
  return out.join('\n');
}

const METHODS = [
  'We assessed the site ourselves with automated checks (BricoWerx site check) and manual testing with a keyboard and a screen reader.',
  'An independent accessibility specialist evaluated the site.',
  'We assessed the site ourselves with automated checks only; a manual review is planned.',
];

export default function StatementGenerator() {
  const today = new Date().toISOString().slice(0, 10);
  const [v, setV] = useState({ org: '', site: '', level: 'AA', status: 'partial' as Status, limits: '', email: '', phone: '', response: '5 business days', method: METHODS[0], date: today });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const text = useMemo(() => statement(v), [v]);
  const [copied, setCopied] = useState(false);
  const ready = v.org.trim() && v.site.trim() && (v.email.trim() || v.phone.trim());

  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = 'accessibility-statement.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="cx-card a11y-tool a11y-statement">
      <form className="a11y-form" onSubmit={(e) => e.preventDefault()}>
        <div className="a11y-field"><label htmlFor="st-org">Organisation</label><input id="st-org" value={v.org} onChange={set('org')} placeholder="Acme Inc." /></div>
        <div className="a11y-field"><label htmlFor="st-site">Website</label><input id="st-site" value={v.site} onChange={set('site')} placeholder="acme.com" /></div>
        <div className="a11y-field">
          <label htmlFor="st-status">Conformance</label>
          <select id="st-status" value={v.status} onChange={set('status')}>
            <option value="full">Fully conforms</option>
            <option value="partial">Partially conforms</option>
            <option value="none">Does not conform yet</option>
          </select>
        </div>
        <div className="a11y-field">
          <label htmlFor="st-level">WCAG 2.2 level</label>
          <select id="st-level" value={v.level} onChange={set('level')}>
            <option>A</option><option>AA</option><option>AAA</option>
          </select>
        </div>
        <div className="a11y-field a11y-wide">
          <label htmlFor="st-limits">Known limitations <span className="cx-muted">(one per line)</span></label>
          <textarea id="st-limits" rows={3} value={v.limits} onChange={set('limits')} placeholder="Older PDF reports have no tags; HTML versions are on request." />
        </div>
        <div className="a11y-field a11y-wide">
          <label htmlFor="st-method">How it was assessed</label>
          <select id="st-method" value={v.method} onChange={set('method')}>
            {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="a11y-field"><label htmlFor="st-date">Reviewed on</label><input id="st-date" type="date" value={v.date} onChange={set('date')} /></div>
        <div className="a11y-field"><label htmlFor="st-response">Reply time</label><input id="st-response" value={v.response} onChange={set('response')} /></div>
        <div className="a11y-field"><label htmlFor="st-email">Contact email</label><input id="st-email" type="email" value={v.email} onChange={set('email')} placeholder="accessibility@acme.com" /></div>
        <div className="a11y-field"><label htmlFor="st-phone">Contact phone <span className="cx-muted">(optional)</span></label><input id="st-phone" type="tel" value={v.phone} onChange={set('phone')} /></div>
      </form>
      <div>
        <label htmlFor="st-out" className="a11y-label">Your statement</label>
        <textarea id="st-out" className="a11y-out" readOnly value={text} rows={16} />
        <div className="cx-row" style={{ gap: 8, marginTop: 8 }}>
          <button type="button" className="cx-btn" disabled={!ready} onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" className="cx-btn cx-btn-ghost" disabled={!ready} onClick={download}>Download .txt</button>
          {!ready && <span className="cx-muted" role="status">Fill in the organisation, website and a contact to copy it.</span>}
        </div>
      </div>
    </div>
  );
}
