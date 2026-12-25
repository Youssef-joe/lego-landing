export default function Footer() {
  return (
    <>
      <footer className="site-footer">
        <div className="container">


          <div className="footer-grid">
            <div>
              <a href="#" className="footer-brand" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "8px" } as React.CSSProperties}>
                <svg className="brand-mark" width="30" height="30" aria-hidden="true" focusable="false"><use href="#bwx-mark" /></svg>
                <span>BricoWerx</span>
              </a>
              <p>Building from the parts already at hand.</p>
            </div>
            <div className="footer-col">
              <h2>Product</h2>
              <ul>
                <li><a href="#how">How it works</a></li>
                <li><a href="/agencies">For agencies</a></li>
                <li><a href="/duplicates">Duplicate Feature Report</a></li>
                <li><a href="/pricing">Pricing</a></li>
                <li><a href="/download">Download</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h2>Resources</h2>
              <ul>
                <li><a href="/docs">Documentation</a></li>
                <li><a href="/docs/mcp">MCP reference</a></li>
                <li><a href="/check">Free site check</a></li>
                <li><a href="/accessibility">Accessibility tools</a></li>
                <li><a href="/privacy">Privacy (Scanner extension)</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h2>Elsewhere</h2>
              <ul>
                <li><a href="https://github.com/ScienceWerx-Inc/brico_release">Releases on GitHub</a></li>
                <li><a href="https://sciencewerx.org">ScienceWerx</a></li>
              </ul>
            </div>
          </div>
          
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} BricoWerx</span>
            <span>Your code stays on your machine</span>
          </div>
        </div>
      </footer>
    </>
  );
}
