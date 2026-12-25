'use client';

import { useState } from 'react';

const FAQ: Array<[string, string]> = [
  [
    'So what is BricoWerx, in one breath?',
    'A command-line tool that remembers every feature your team has built, shows what you built more than once, and reuses the version you keep in your next project, checked against that project’s own build.',
  ],
  [
    'Does my code leave my machine?',
    'No. Scanning and indexing read your code locally and send only feature names and short excerpts to describe each feature. Reuse runs in a local git worktree. A report or receipt you share holds names, summaries and counts, never source code.',
  ],
  [
    'Is it a code generator?',
    'No. It reuses code your team already shipped and tested. The code is copied into your project and is yours to change; it is not a dependency. When a feature truly is missing, the Builder can write one, tested before you get it.',
  ],
  [
    'Which stacks does it work with?',
    'Scan and the Duplicate Feature Report work on any JavaScript or TypeScript project. Reuse ports features between TypeScript projects today, best with Next.js and NestJS. Guard checks any project.',
  ],
  [
    'What is free, and what is Team?',
    'Scan, the Duplicate Feature Report, Guard, site checks and the Console are free. Find, reuse, sync, fleet and shared team memory are on Team: $39 per developer per month, with a 14-day trial.',
  ],
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(null);

  const toggle = (i: number) => setOpen(open === i ? null : i);

  return (
    <>
      <section className="section-gap has-bricks">
        <div className="bg-bricks" aria-hidden="true">
          <span className="bg-brick" style={{ left: "42.8%", top: "0.1%", "--w": "4", "--r": "-12.6deg", "--z": "0.80", "--bc": "var(--ochre)", "--d": "22.1s", "--dl": "-12.8s", "--fx": "-11px", "--fy": "-20px", "--rw": "-5.2deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "1.4%", top: "36.3%", "--w": "4", "--r": "-17.0deg", "--z": "1.20", "--bc": "var(--sage)", "--d": "16.8s", "--dl": "-11.8s", "--fx": "9px", "--fy": "-17px", "--rw": "-2.4deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "74.6%", top: "6.2%", "--w": "2", "--r": "13.1deg", "--z": "0.97", "--bc": "var(--sage)", "--d": "19.4s", "--dl": "-14.7s", "--fx": "5px", "--fy": "-14px", "--rw": "-1.8deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "9.8%", top: "31.6%", "--w": "2", "--r": "19.6deg", "--z": "1.13", "--bc": "var(--terracotta)", "--d": "17.8s", "--dl": "-16.9s", "--fx": "2px", "--fy": "-10px", "--rw": "0.3deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "88.1%", top: "80.3%", "--w": "4", "--r": "-9.4deg", "--z": "0.85", "--bc": "var(--ochre)", "--d": "25.1s", "--dl": "-3.7s", "--fx": "2px", "--fy": "-13px", "--rw": "-1.6deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "96.8%", top: "35.7%", "--w": "3", "--r": "-20.5deg", "--z": "1.16", "--bc": "var(--ochre)", "--d": "17.1s", "--dl": "-1.7s", "--fx": "-4px", "--fy": "-18px", "--rw": "2.7deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "10.8%", top: "14.4%", "--w": "4", "--r": "2.4deg", "--z": "1.07", "--bc": "var(--ochre)", "--d": "17.7s", "--dl": "-14.3s", "--fx": "-8px", "--fy": "-18px", "--rw": "4.7deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "92.4%", top: "44.8%", "--w": "2", "--r": "-13.1deg", "--z": "1.00", "--bc": "var(--terracotta)", "--d": "19.7s", "--dl": "-5.3s", "--fx": "-3px", "--fy": "-19px", "--rw": "1.8deg" } as React.CSSProperties}></span>
        </div>
        <div className="container">
          <div className="reveal">
            <p className="section-eyebrow">FAQ</p>
            <h2 style={{ textAlign: "center", marginBottom: "64px" } as React.CSSProperties}>Questions worth asking.</h2>
          </div>
          <div className="faq-list reveal">
            {FAQ.map(([q, a], i) => (
              <div className="faq-item" key={q}>
                <button className="faq-btn" aria-expanded={open === i} onClick={() => toggle(i)}>{q}</button>
                <div className={`faq-answer-wrap ${open === i ? 'open' : ''}`}><div className="faq-answer">
                  <p>{a}</p>
                </div></div>
              </div>
            ))}

            <div style={{ textAlign: "center", marginTop: "32px", fontSize: "16px", color: "var(--body)" }}>
              Still have a question? <a href="/docs" style={{ textDecoration: "underline" }}>Read the docs</a> or <a href="/agencies#pilot" style={{ textDecoration: "underline" }}>talk to us</a>.
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
