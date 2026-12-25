const toolCardStyle = {
  background: 'rgba(255,255,255,0.06)',
  borderRadius: '20px',
  padding: '24px',
} as React.CSSProperties;

const toolSigStyle = {
  color: 'var(--code-accent)',
  fontSize: '15px',
  display: 'block',
  marginBottom: '8px',
} as React.CSSProperties;

const TOOLS = [
  ['search_features(query)', 'Plain-language search of everything your team remembers, ranked by fit to this project.'],
  ['fit_feature(id)', 'A one-line verdict and the next step: library swaps, missing pieces, where the files go.'],
  ['adapt_feature(id)', 'A file-by-file port plan with import rewrites and the project\'s own checks.'],
  ['remember_feature(…)', 'Your agent saves what it just built, so the next project can find it.'],
];

const traceRowStyle = { display: 'flex', gap: '16px' } as React.CSSProperties;
const labelStyle = (color: string) => ({ color, minWidth: '56px' }) as React.CSSProperties;


export default function ForAI() {
  return (
    <>
      <section id="ai" className="section-gap">
        <div className="container">
          <div className="band-dark reveal">
            <div style={{ textAlign: 'center', marginBottom: '48px' } as React.CSSProperties}>
              <span className="chip">For AI assistants</span>
            </div>
            <h2 style={{ textAlign: 'center', maxWidth: '22ch', margin: '0 auto' } as React.CSSProperties}>
              Your coding agent asks before it writes.
            </h2>
            <p style={{ textAlign: 'center', margin: '24px auto 0', fontSize: '20px', lineHeight: '1.5', maxWidth: '60ch' } as React.CSSProperties}>
              <code style={{ color: 'var(--code-accent)', fontSize: '16px' } as React.CSSProperties}>brico mcp</code> gives
              Claude Code, Cursor and any other MCP client your team&apos;s feature memory. Before it writes a new feature, it
              checks whether you already built one, and how well it fits.
            </p>

            {/* 4 tool cards */}
            <div className="ai-tools" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '16px', marginTop: '48px' } as React.CSSProperties}>
              {TOOLS.map(([sig, desc]) => (
                <div key={sig} className="tool-card" style={toolCardStyle}>
                  <code className="tool-sig" style={toolSigStyle}>{sig}</code>
                  <p style={{ fontSize: '15px' } as React.CSSProperties}>{desc}</p>
                </div>
              ))}
            </div>

            {/* Conversation trace */}
            <div style={{ marginTop: '48px' } as React.CSSProperties}>
              <p style={{ fontFamily: 'var(--ff-head)', fontWeight: '500', fontSize: '20px', color: 'var(--on-dark)', marginBottom: '24px' } as React.CSSProperties}>
                One exchange
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontFamily: 'var(--ff-mono)', fontSize: '14px', lineHeight: '1.7' } as React.CSSProperties}>
                <div className="trace-row" style={traceRowStyle}>
                  <span style={labelStyle('var(--on-dark-3)')}>DEV →</span>
                  <span style={{ color: 'var(--on-dark)' } as React.CSSProperties}>&quot;add team invitations to the billing app&quot;</span>
                </div>
                <div className="trace-row" style={traceRowStyle}>
                  <span style={labelStyle('var(--code-accent)')}>TOOL →</span>
                  <span style={{ color: 'var(--on-dark-3)' } as React.CSSProperties}>search_features(&quot;team invitations&quot;)</span>
                </div>
                <div className="trace-row" style={traceRowStyle}>
                  <span style={labelStyle('var(--terracotta)')}>MEMORY →</span>
                  <span style={{ color: 'var(--on-dark-3)' } as React.CSSProperties}>acme-crm/team-invites · 78% fit · swap resend → postmark</span>
                </div>
                <div className="trace-row" style={traceRowStyle}>
                  <span style={labelStyle('var(--code-accent)')}>AGENT →</span>
                  <span style={{ color: 'var(--on-dark-3)' } as React.CSSProperties}>&quot;Reusing acme-crm&apos;s invites; only the email sender changes.&quot;</span>
                </div>
              </div>
            </div>

            <div className="start-cmds" style={{ marginTop: '48px' } as React.CSSProperties}>
              <code>claude mcp add brico -- brico mcp</code>
            </div>
            <p style={{ textAlign: 'center', marginTop: '24px', fontSize: '16px', color: 'var(--on-dark-3)' } as React.CSSProperties}>
              Search, fit and adapt are on Team. Remembering and listing features are free. <a href="/docs/mcp" style={{ color: 'var(--code-accent)' } as React.CSSProperties}>MCP reference →</a>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
