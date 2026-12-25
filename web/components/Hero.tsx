import BrickText from '@/components/BrickText';

// An example report: the shape of what `brico scan` shows, with made-up features.
const ROWS = [
  { name: 'Team invitations', projects: 4, hours: 61 },
  { name: 'Stripe billing', projects: 3, hours: 48 },
  { name: 'Magic-link sign-in', projects: 5, hours: 37 },
  { name: 'File uploads to S3', projects: 3, hours: 22 },
  { name: 'Booking calendar', projects: 2, hours: 19 },
];
const TOTAL = ROWS.reduce((n, r) => n + r.hours, 0);
const RATE = 75;

export default function Hero() {
  return (
    <>
      <section id="hero" style={{ paddingBottom: '64px' }}>
        {/* decorative triangles, logo palette */}
        <div className="tri-layer" aria-hidden="true">
          <span className="tri" style={{ left: '5%', top: '12%', '--t-w': '52px', '--t-r': '-8deg', '--t-c': 'var(--terracotta)', '--t-o': '0.18', '--t-d': '18.0s', '--t-dl': '-0.0s', '--t-fx': '-9px', '--t-fy': '-10px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '89%', top: '8%', '--t-w': '40px', '--t-r': '14deg', '--t-c': 'var(--sage)', '--t-o': '0.16', '--t-d': '19.7s', '--t-dl': '-2.3s', '--t-fx': '8px', '--t-fy': '-11px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '12%', top: '47%', '--t-w': '34px', '--t-r': '22deg', '--t-c': 'var(--ochre)', '--t-o': '0.15', '--t-d': '21.4s', '--t-dl': '-4.6s', '--t-fx': '-9px', '--t-fy': '-12px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '93%', top: '38%', '--t-w': '58px', '--t-r': '-12deg', '--t-c': 'var(--terracotta)', '--t-o': '0.14', '--t-d': '23.1s', '--t-dl': '-6.9s', '--t-fx': '8px', '--t-fy': '-13px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '3%', top: '74%', '--t-w': '44px', '--t-r': '9deg', '--t-c': 'var(--sage)', '--t-o': '0.17', '--t-d': '24.8s', '--t-dl': '-9.2s', '--t-fx': '-9px', '--t-fy': '-14px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '86%', top: '68%', '--t-w': '38px', '--t-r': '-18deg', '--t-c': 'var(--ochre)', '--t-o': '0.16', '--t-d': '26.5s', '--t-dl': '-11.5s', '--t-fx': '8px', '--t-fy': '-15px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '19%', top: '88%', '--t-w': '50px', '--t-r': '15deg', '--t-c': 'var(--terracotta)', '--t-o': '0.13', '--t-d': '28.2s', '--t-dl': '-13.8s', '--t-fx': '-9px', '--t-fy': '-16px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '77%', top: '90%', '--t-w': '36px', '--t-r': '-6deg', '--t-c': 'var(--sage)', '--t-o': '0.15', '--t-d': '29.9s', '--t-dl': '-16.1s', '--t-fx': '8px', '--t-fy': '-17px' } as React.CSSProperties} />
          <span className="tri" style={{ left: '96%', top: '56%', '--t-w': '30px', '--t-r': '25deg', '--t-c': 'var(--ochre)', '--t-o': '0.14', '--t-d': '31.6s', '--t-dl': '-18.4s', '--t-fx': '-9px', '--t-fy': '-18px' } as React.CSSProperties} />
        </div>
        <div className="container">
          <div className="hero-text" style={{ paddingBottom: '48px' }}>
            <span className="chip chip-launch">New in 0.4 · brico scan</span>
            <BrickText text="Stop building the same feature twice." />
            <p className="hero-sub reveal" data-delay="1">
              BricoWerx remembers every feature your team has built, shows what you built more than once and what it cost, and reuses the version you
              keep in the next project, checked against that project&apos;s own build.
            </p>

            <div className="reveal hero-start" data-delay="2">
              <code className="hero-cmd">
                <span aria-hidden="true">$ </span>brico scan ~/code
              </code>
              <div className="hero-ctas">
                <a href="/duplicates" className="btn-fill">Get your free report</a>
                <a href="/agencies" className="btn-ghost">For agencies</a>
              </div>
              <p className="hero-note">Free. Your code stays on your machine.</p>
            </div>
          </div>
        </div>

        <div className="hero-vault">
          <div className="library reveal" data-delay="3" style={{ position: 'relative', left: 'auto', top: 'auto', transform: 'none', zIndex: 10, width: '420px', maxWidth: '100%' }}>
            <div className="library-head">
              <span>Built more than once</span>
              <code>example report</code>
            </div>
            <ul className="stagger-in hero-report">
              {ROWS.map((r) => (
                <li key={r.name}>
                  <span className="hr-name">{r.name}</span>
                  <span className="hr-proj">{r.projects} projects</span>
                  <span className="hr-hours">{r.hours} h</span>
                </li>
              ))}
            </ul>
            <p className="hero-report-total">
              <b>{TOTAL} hours</b> built again · ${(TOTAL * RATE).toLocaleString('en-US')} at ${RATE}/h
            </p>
          </div>

          <style dangerouslySetInnerHTML={{__html: `
            .static-chips-layer { position: absolute; inset: 0; pointer-events: none; z-index: 5; }
            @media (max-width: 1200px) { .static-chips-layer { display: none; } }
          `}} />

          <div className="static-chips-layer reveal" data-delay="3">
            {/* 6 fragments */}
            <div className="fragment frag-code" style={{ top: "30px", left: "10%", "--dx": "0", "--dy": "0", "--rot": "-7" } as React.CSSProperties}>
              <code>export function</code>
              <code>InviteMember()</code>
            </div>
            <div className="fragment frag-component" style={{ top: "60px", right: "12%", "--dx": "0", "--dy": "0", "--rot": "6" } as React.CSSProperties}>
              <span style={{ fontSize: "13px", color: "var(--body)" } as React.CSSProperties}>Button / primary</span>
              <div className="mini-btn">Continue</div>
            </div>
            <div className="fragment frag-list" style={{ top: "240px", left: "6%", "--dx": "0", "--dy": "0", "--rot": "-5" } as React.CSSProperties}>
              <div><span className="avatar"></span><span style={{ fontSize: "13px" } as React.CSSProperties}>Team members row</span></div>
              <div className="frag-meta">built in 4 projects</div>
            </div>
            <div className="fragment frag-tokens" style={{ top: "220px", right: "8%", "--dx": "0", "--dy": "0", "--rot": "8" } as React.CSSProperties}>
              <span style={{ fontSize: "13px", color: "var(--body)" } as React.CSSProperties}>Tokens</span>
              <div className="swatches">
                <div className="sw" style={{ background: "var(--terracotta)" } as React.CSSProperties}></div>
                <div className="sw" style={{ background: "var(--sage)" } as React.CSSProperties}></div>
                <div className="sw" style={{ background: "var(--ochre)" } as React.CSSProperties}></div>
                <div className="sw" style={{ background: "var(--page)", border: "1px solid var(--hairline)" } as React.CSSProperties}></div>
              </div>
            </div>
            <div className="fragment frag-input" style={{ bottom: "20px", left: "14%", "--dx": "0", "--dy": "0", "--rot": "-6" } as React.CSSProperties}>
              <span style={{ fontSize: "13px", color: "var(--body)" } as React.CSSProperties}>Input / email</span>
              <div className="fake-input"></div>
            </div>
            <div className="fragment frag-file" style={{ bottom: "40px", right: "16%", "--dx": "0", "--dy": "0", "--rot": "5" } as React.CSSProperties}>
              <code>invites/accept.ts</code>
              <div className="frag-meta">copied · 3 projects</div>
            </div>
          </div>
        </div>

      </section>
    </>
  );
}
