'use client';

import { useMemo, useState } from 'react';
import { contrast, parseColor, suggest, toHex } from '@/lib/a11y/contrast';

const Row = ({ ok, label, need }: { ok: boolean; label: string; need: string }) => (
  <li className={`a11y-row ${ok ? 'is-pass' : 'is-fail'}`}>
    <span className="a11y-pill">{ok ? 'Pass' : 'Fail'}</span>
    <span>{label}</span>
    <span className="cx-muted">{need}</span>
  </li>
);

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const parsed = parseColor(value);
  return (
    <div className="a11y-field">
      <label htmlFor={id}>{label}</label>
      <div className="a11y-color">
        <input type="color" aria-label={`${label} picker`} value={parsed ? toHex(parsed) : '#000000'} onChange={(e) => onChange(e.target.value)} />
        <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} aria-invalid={!parsed} aria-describedby={`${id}-hint`} />
      </div>
      <small id={`${id}-hint`} className="cx-muted">{parsed ? 'Hex, rgb() or rgba()' : 'Not a colour I can read: try #1a2b3c or rgb(26, 43, 60)'}</small>
    </div>
  );
}

export default function ContrastChecker() {
  const [fg, setFg] = useState('#6b7280');
  const [bg, setBg] = useState('#ffffff');
  const f = parseColor(fg);
  const b = parseColor(bg);
  const res = useMemo(() => (f && b ? contrast(f, b) : null), [f, b]);
  const fix = f && b && res && !res.aaNormal ? suggest(f, b, 4.5) : null;
  const bgSolid = b ? { ...b, a: 1 } : null;

  return (
    <div className="cx-card a11y-tool">
      <div className="a11y-inputs">
        <ColorField id="cc-fg" label="Text colour" value={fg} onChange={setFg} />
        <button type="button" className="cx-btn cx-btn-ghost" onClick={() => { setFg(bg); setBg(fg); }} aria-label="Swap text and background colours">⇄</button>
        <ColorField id="cc-bg" label="Background colour" value={bg} onChange={setBg} />
      </div>

      {res && f && bgSolid && (
        <div className="a11y-result" aria-live="polite">
          <div className="a11y-preview" style={{ color: fg, background: toHex(bgSolid) }}>
            <p style={{ fontSize: 16 }}>Normal text at 16px reads like this.</p>
            <p style={{ fontSize: 24, fontWeight: 600 }}>Large text at 24px</p>
          </div>
          <div>
            <div className="a11y-ratio">
              {res.ratio.toFixed(2)}<span className="cx-muted">:1</span>
            </div>
            <ul className="a11y-rows">
              <Row ok={res.aaNormal} label="AA, normal text" need="4.5:1 · WCAG 1.4.3" />
              <Row ok={res.aaLarge} label="AA, large text (24px, or 19px bold)" need="3:1 · WCAG 1.4.3" />
              <Row ok={res.uiComponents} label="AA, icons, input borders, focus rings" need="3:1 · WCAG 1.4.11" />
              <Row ok={res.aaaNormal} label="AAA, normal text" need="7:1 · WCAG 1.4.6" />
              <Row ok={res.aaaLarge} label="AAA, large text" need="4.5:1 · WCAG 1.4.6" />
            </ul>
            {fix && (
              <p style={{ marginTop: 12 }}>
                Closest text colour that passes AA:{' '}
                <button type="button" className="a11y-swatch" onClick={() => setFg(toHex(fix))}>
                  <span style={{ background: toHex(fix) }} aria-hidden="true" /> <code>{toHex(fix)}</code>
                </button>{' '}
                <span className="cx-muted">(click to use it)</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
