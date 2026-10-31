const LISTING_URL = 'https://mcprush.com/sciencewerx-inc/brico-feature-memory-mcp';

export default function McpRushBadge() {
  return (
    <>
      <section id="verified" className="section-gap" style={{ paddingTop: 0 } as React.CSSProperties}>
        <div className="container">
          <div className="mcprush reveal">
            <div>
              <span className="chip chip-sage">Verified on MCPrush</span>
              <p className="mcprush-copy">
                Our <code>brico mcp</code> server is listed and verified on MCPrush — security grade A, no sign-in,
                and compatible with 14 MCP clients.
              </p>
              <p className="mcprush-meta">Independently reviewed · always-on listing</p>
            </div>
            <a className="mcprush-badge" href={LISTING_URL} target="_blank" rel="noopener noreferrer">
              <img
                width={380}
                height={200}
                src="https://mcprush.com/badge/brico-feature-memory-mcp/card.svg?theme=light"
                alt="BRICO feature memory MCP server"
                loading="lazy"
              />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
