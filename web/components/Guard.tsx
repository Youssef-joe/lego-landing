'use client';

import { useState } from 'react';

const TOOLS = [
  {
    tag: 'Security',
    cmd: 'brico secure',
    title: 'Secrets, injection and suspicious code',
    body: 'Leaked keys, SQL and shell injection, weak crypto, open Firestore rules, risky install scripts and hidden Unicode tricks, with the file and line.',
    color: 'var(--terracotta)',
  },
  {
    tag: 'SEO',
    cmd: 'brico seo',
    title: 'Found, read and ranked',
    body: 'robots.txt, sitemap, metadata, titles, canonical URLs, alt text and hreflang, worked out from your routes. Most fixes are written for you.',
    color: 'var(--sage)',
  },
  {
    tag: 'AEO',
    cmd: 'brico seo',
    title: 'Ready for AI assistants',
    body: 'llms.txt, JSON-LD structured data and explicit rules for AI crawlers, so answer engines can cite you correctly.',
    color: 'var(--ochre)',
  },
  {
    tag: 'AI usage',
    cmd: 'oversight',
    title: 'Oversight: AI risk and spend',
    body: 'Browser-exposed keys, unauthenticated AI endpoints, uncapped generations, legacy models, and where the money goes, by model, feature and key.',
    color: 'var(--terracotta)',
  },
  {
    tag: 'Observability',
    cmd: 'monitor',
    title: 'Up, fast and certified',
    body: 'Uptime, response time and TLS expiry every 10 minutes, with alerts after two failed runs and recovery notices when it’s back.',
    color: 'var(--sage)',
  },
  {
    tag: 'Console',
    cmd: '/console',
    title: 'Every project on one screen',
    body: 'Scores per area, trends and findings for all your projects, sent by your CI. Triage with a note. Free workspace, no email needed.',
    color: 'var(--ochre)',
  },
];

export default function Guard() {
  const [url, setUrl] = useState('');
  return (
    <section id="guard" className="section-gap guard">
      <div className="container">
        <div className="reveal" style={{ textAlign: 'center' }}>
          <span className="chip chip-launch">New in 0.3 · Guard</span>
          <h2 style={{ maxWidth: '22ch', margin: '20px auto 0' }}>Safe, findable, affordable. And it stays that way.</h2>
          <p style={{ margin: '20px auto 0', fontSize: 20, maxWidth: '62ch' }}>
            Guard checks your code for security holes, search and AI-agent readiness, and risky or costly AI use, fixes what is mechanical, and keeps
            watching every project after launch.
          </p>
          <form
            className="guard-check"
            action="/check"
            onSubmit={(e) => {
              if (!url.trim()) e.preventDefault();
            }}
          >
            <label htmlFor="guard-url" className="ck-sr">Website to check</label>
            <input id="guard-url" name="url" type="text" inputMode="url" placeholder="Check your site: yourcompany.com" value={url} onChange={(e) => setUrl(e.target.value)} />
            <button className="btn-fill" type="submit">Check it free</button>
          </form>
          <p style={{ margin: '10px auto 0', fontSize: 14, color: 'var(--body)' }}>SEO, AEO, security headers and TLS in a few seconds. No sign-up.</p>
        </div>

        <div className="guard-grid reveal">
          {TOOLS.map((t) => (
            <div key={t.tag} className="card guard-card">
              <div className="guard-card-top">
                <span className="guard-tag" style={{ '--gc': t.color } as React.CSSProperties}>{t.tag}</span>
                <code>{t.cmd}</code>
              </div>
              <h3>{t.title}</h3>
              <p>{t.body}</p>
            </div>
          ))}
        </div>

        <h3 className="reveal guard-how-title">How it works</h3>
        <div className="guard-steps reveal">
          <div className="card guard-step">
            <span className="guard-num">1</span>
            <h3>Check</h3>
            <p>One command reads the project: security, SEO, AEO, AI usage, and the lessons your team taught it.</p>
            <div className="term">
              <div className="term-bar"><div className="term-dot"></div><div className="term-dot"></div><div className="term-dot"></div></div>
              <div className="term-body">
                <div className="prompt">$ brico guard</div>
                <div>  security  2 high · 3 medium</div>
                <div>  seo       1 high · 4 low</div>
                <div>  ai usage  1 critical</div>
              </div>
            </div>
          </div>
          <div className="card guard-step">
            <span className="guard-num">2</span>
            <h3>Fix</h3>
            <p>Mechanical fixes are made on a separate copy, re-scanned and tested, then shown as a patch you approve. Everything else comes with clear steps.</p>
            <div className="term">
              <div className="term-bar"><div className="term-dot"></div><div className="term-dot"></div><div className="term-dot"></div></div>
              <div className="term-body">
                <div className="prompt">$ brico guard --fix</div>
                <div>  fixed 7 · tests pass</div>
                <div>  receipt: .brico/receipts/…</div>
                <div className="ok">  apply this patch? [y/N]</div>
              </div>
            </div>
          </div>
          <div className="card guard-step">
            <span className="guard-num">3</span>
            <h3>Watch</h3>
            <p>CI sends every scan to the Console, and the monitor sends uptime. Scores, incidents and AI spend for all projects, in one place.</p>
            <div className="term">
              <div className="term-bar"><div className="term-dot"></div><div className="term-dot"></div><div className="term-dot"></div></div>
              <div className="term-body">
                <div className="prompt">bricowerx.com/console</div>
                <div>  60 Arabia     up · security 88</div>
                <div>  ScienceWerx   up · SEO 69</div>
                <div>  AI spend      $218 / month</div>
              </div>
            </div>
          </div>
        </div>

        <div className="guard-mcp reveal">
          <div>
            <span className="section-eyebrow" style={{ textAlign: 'left', display: 'block' }}>For your AI assistant</span>
            <h3>Three MCP servers</h3>
            <p>Your coding agent can check, fix and track, in the same chat where it writes the code.</p>
          </div>
          <ul>
            <li>
              <code>brico mcp</code>
              <span><b>guard_project</b>, <b>fix_project</b>, lessons: check and repair the project you’re in.</span>
            </li>
            <li>
              <code>oversight mcp</code>
              <span><b>scan_ai_usage</b>, <b>analyze_ai_spend</b>: audit AI calls and spend.</span>
            </li>
            <li>
              <code>www.bricowerx.com/api/mcp</code>
              <span><b>check_site</b>, <b>check_accessibility</b> and <b>check_contrast</b> for anyone; with your workspace key, your projects, findings and triage.</span>
            </li>
          </ul>
        </div>

        <p className="reveal" style={{ textAlign: 'center', marginTop: 40, display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a className="btn-fill" href="/download">Download for free</a>
          <a className="btn-text" href="/console">Start a free workspace →</a>
          <a className="btn-text" href="/docs/guard">Read how Guard works →</a>
        </p>
      </div>
    </section>
  );
}
