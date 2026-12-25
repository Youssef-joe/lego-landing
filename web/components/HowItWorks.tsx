'use client';

import { useRef } from 'react';
import { useTabs } from '@/lib/useTabs';

// Module-level so the effect does not re-bind on every render.
const findPanel = (value: string) => value;

export default function HowItWorks() {
  const tabsRef = useRef<HTMLDivElement>(null);
  useTabs(tabsRef, 'tab', findPanel);

  return (
    <>
      <section id="how" className="section-gap has-bricks" style={{ background: "var(--wash-sage)" } as React.CSSProperties}>
        <div className="bg-bricks" aria-hidden="true">
          <span className="bg-brick" style={{ left: "31.9%", top: "89.2%", "--w": "4", "--r": "-2.3deg", "--z": "0.94", "--bc": "var(--terracotta)", "--d": "28.6s", "--dl": "-20.6s", "--fx": "-10px", "--fy": "-17px", "--rw": "3.1deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "52.8%", top: "91.7%", "--w": "4", "--r": "-4.8deg", "--z": "1.11", "--bc": "var(--ochre)", "--d": "26.6s", "--dl": "-12.0s", "--fx": "3px", "--fy": "-15px", "--rw": "-5.1deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "87.8%", top: "80.2%", "--w": "2", "--r": "8.6deg", "--z": "0.96", "--bc": "var(--terracotta)", "--d": "20.7s", "--dl": "-15.6s", "--fx": "3px", "--fy": "-11px", "--rw": "-4.6deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "92.1%", top: "63.7%", "--w": "2", "--r": "11.8deg", "--z": "1.08", "--bc": "var(--sage)", "--d": "24.3s", "--dl": "-19.9s", "--fx": "8px", "--fy": "-17px", "--rw": "4.3deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "83.7%", top: "11.1%", "--w": "4", "--r": "3.4deg", "--z": "0.80", "--bc": "var(--ochre)", "--d": "17.2s", "--dl": "-3.0s", "--fx": "3px", "--fy": "-12px", "--rw": "1.2deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "85.8%", top: "35.0%", "--w": "3", "--r": "-20.7deg", "--z": "0.86", "--bc": "var(--ochre)", "--d": "19.3s", "--dl": "-16.3s", "--fx": "-10px", "--fy": "-14px", "--rw": "1.0deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "76.0%", top: "76.4%", "--w": "3", "--r": "-22.1deg", "--z": "0.89", "--bc": "var(--sage)", "--d": "21.0s", "--dl": "-3.2s", "--fx": "3px", "--fy": "-20px", "--rw": "-4.9deg" } as React.CSSProperties}></span>
          <span className="bg-brick" style={{ left: "6.5%", top: "66.0%", "--w": "4", "--r": "-9.5deg", "--z": "1.17", "--bc": "var(--ochre)", "--d": "17.6s", "--dl": "-4.7s", "--fx": "9px", "--fy": "-19px", "--rw": "2.6deg" } as React.CSSProperties}></span>
        </div>
        <div className="container">
          <div style={{ textAlign: "center", marginBottom: "48px" } as React.CSSProperties} className="reveal">
            <span className="chip">For engineers</span>
          </div>
          <h2 className="reveal" style={{ textAlign: "center", maxWidth: "22ch", margin: "0 auto" } as React.CSSProperties}>Scan what you have. Find it. Reuse it, checked.</h2>
          <p className="reveal" style={{ textAlign: "center", margin: "24px auto 0", fontSize: "20px", lineHeight: "1.5", maxWidth: "60ch", color: "var(--body)" } as React.CSSProperties}>One binary for macOS, Linux and Windows. Your code stays on your machine; only feature names and short excerpts are sent to describe them.</p>

          {/* Step 1: Scan */}
          <div className="card reveal how-card" style={{ marginTop: "64px" } as React.CSSProperties}>
            <div>
              <h3>Scan</h3>
              <p style={{ marginTop: "12px" } as React.CSSProperties}>Point it at the folder that holds your projects. It finds each one, remembers its features, and opens a report of everything you built more than once, with the hours it took.</p>
              <span className="how-plan">Free</span>
            </div>
            <div className="term">
              <div className="term-bar"><div className="term-dot"></div><div className="term-dot"></div><div className="term-dot"></div></div>
              <div className="term-body">
                <div className="prompt">$ brico scan ~/code</div>
                <div>  14 projects · 212 features remembered</div>
                <div>  built more than once:</div>
                <div>    Team invitations     4 projects   61 h</div>
                <div>    Stripe billing       3 projects   48 h</div>
                <div className="ok">  report → ~/.brico/dupes-report.html</div>
              </div>
            </div>
          </div>

          {/* Step 2: Find */}
          <div className="card reveal how-card" style={{ marginTop: "24px" } as React.CSSProperties}>
            <div>
              <h3>Find</h3>
              <p style={{ marginTop: "12px" } as React.CSSProperties}>Ask in plain words. Every result is ranked by how well it fits the project you are in: what is the same, what needs a swap, what is missing. The same search answers you at the terminal and your coding agent over MCP.</p>
              <div role="tablist" aria-label="Find mode" className="find-tabs" id="find-tabs" ref={tabsRef}>
                <button role="tab" aria-selected="true" className="chip" style={{ cursor: "pointer", background: "var(--terracotta)", color: "var(--on-dark)", borderColor: "var(--terracotta)" } as React.CSSProperties} data-tab="find-human">Terminal</button>
                <button role="tab" aria-selected="false" className="chip" style={{ cursor: "pointer" } as React.CSSProperties} data-tab="find-ai">Coding agent</button>
              </div>
              <span className="how-plan">Team</span>
            </div>
            <div>
              <div className="term" id="find-human">
                <div className="term-bar"><div className="term-dot"></div><div className="term-dot"></div><div className="term-dot"></div></div>
                <div className="term-body">
                  <div className="prompt">$ brico find "team invitations"</div>
                  <div>  acme-crm/team-invites   78% fit</div>
                  <div>    ✓ styling: tailwind</div>
                  <div>    ⚠ orm: prisma → drizzle</div>
                  <div>    ⚠ email: resend → postmark</div>
                </div>
              </div>
              <div className="term" id="find-ai" style={{ display: "none" } as React.CSSProperties}>
                <div className="term-bar"><div className="term-dot"></div><div className="term-dot"></div><div className="term-dot"></div></div>
                <div className="term-body">
                  <div className="prompt">search_features("team invitations")</div>
                  <div>  → acme-crm/team-invites   78% fit</div>
                  <div>    same: tailwind · swap: prisma → drizzle</div>
                  <div>  → northwind/org-members   64% fit</div>
                </div>
              </div>
            </div>
          </div>

          {/* Step 3: Reuse */}
          <div className="card reveal how-card" style={{ marginTop: "24px" } as React.CSSProperties}>
            <div>
              <h3>Reuse</h3>
              <p style={{ marginTop: "12px" } as React.CSSProperties}>BricoWerx ports the feature file by file in a temporary git worktree, then runs this project&apos;s own install, typecheck, tests and build. Nothing in your tree changes until you read the receipt and say yes.</p>
              <p style={{ marginTop: "12px", fontSize: "15px", color: "var(--body)", fontStyle: "italic" } as React.CSSProperties}>The code is copied in and yours to change. Not a dependency.</p>
              <span className="how-plan">Team</span>
            </div>
            <div className="term">
              <div className="term-bar"><div className="term-dot"></div><div className="term-dot"></div><div className="term-dot"></div></div>
              <div className="term-body">
                <div className="prompt">$ brico reuse acme-crm/team-invites</div>
                <div>  14 files · 3 import rewrites · resend → postmark</div>
                <div>  install ✓  typecheck ✓  tests ✓  build ✓</div>
                <div>  1,240 lines reused · about 62 h saved</div>
                <div className="ok">  apply to this project? [y/N]</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
