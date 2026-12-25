import type { Metadata } from 'next';
import CliPicker, { type Asset } from '@/components/download/CliPicker';
import { Code } from '@/components/console/ui';
import '../console/console.css';
import '../check/check.css';
import './download.css';

export const metadata: Metadata = {
  title: 'Download BricoWerx: CLI, VS Code, JetBrains and MCP',
  description:
    'Install brico for macOS, Linux or Windows, the VS Code and JetBrains extensions, and the MCP servers for your AI assistant. Or use the site check and the Console in the browser.',
  alternates: { canonical: '/download' },
};

export const revalidate = 3600;

const REPO = 'ScienceWerx-Inc/brico_release';
const ORIGIN = 'https://www.bricowerx.com';

type Release = { tag: string; publishedAt: string | null; url: string; assets: Asset[] };

type GhRelease = {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  html_url: string;
  assets: { name: string; browser_download_url: string; size: number }[];
};

const isVsix = (name: string) => name.endsWith('.vsix');
const isJetbrains = (name: string) => name.startsWith('brico-jetbrains') && name.endsWith('.zip');

/**
 * The newest public release, for the CLI. The editor plugins ship on their own
 * schedule, so each comes from the newest release that has one: a CLI-only
 * release must not hide them. If GitHub can't be reached, the links still work.
 */
async function latestRelease(): Promise<Release> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=10`, {
      headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const all = ((await res.json()) as GhRelease[]).filter((r) => !r.draft && !r.prerelease);
    const newest = all[0];
    if (!newest) throw new Error('no release');
    const asset = (a: GhRelease['assets'][number]): Asset => ({ name: a.name, url: a.browser_download_url, size: a.size });
    const assets = newest.assets.map(asset);
    for (const want of [isVsix, isJetbrains]) {
      if (assets.some((a) => want(a.name))) continue;
      const found = all.flatMap((r) => r.assets).find((a) => want(a.name));
      if (found) assets.push(asset(found));
    }
    return { tag: newest.tag_name, publishedAt: newest.published_at, url: newest.html_url, assets };
  } catch {
    const tag = 'v0.4.0';
    const file = (t: string, name: string): Asset => ({ name, url: `https://github.com/${REPO}/releases/download/${t}/${name}`, size: 0 });
    const cli = [
      'brico-darwin-arm64',
      'brico-darwin-amd64',
      'brico-linux-amd64',
      'brico-linux-arm64',
      'brico-windows-amd64.exe',
      'brico-windows-arm64.exe',
      'SHA256SUMS.txt',
    ];
    return {
      tag,
      publishedAt: null,
      url: `https://github.com/${REPO}/releases/tag/${tag}`,
      // The plugins were last built for 0.3.0.
      assets: [...cli.map((n) => file(tag, n)), file('v0.3.0', 'bricowerx-0.3.0.vsix'), file('v0.3.0', 'brico-jetbrains-0.3.0.zip')],
    };
  }
}

export default async function DownloadPage() {
  const rel = await latestRelease();
  const vsix = rel.assets.find((a) => isVsix(a.name));
  const jetbrains = rel.assets.find((a) => isJetbrains(a.name));
  const date = rel.publishedAt ? new Date(rel.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  return (
    <div className="cx ck dl">
      <header className="cx-top">
        <div className="cx-top-in">
          <a href="/" className="cx-brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            BricoWerx <small>Download</small>
          </a>
          <nav className="cx-nav" aria-label="Site">
            <a href="/#guard">Guard</a>
            <a href="/check">Site check</a>
            <a href="/console">Console</a>
            <a href="/docs/guard">Docs</a>
          </nav>
        </div>
      </header>

      <main className="cx-main ck-main">
        <p className="section-eyebrow" style={{ textAlign: 'left' }}>
          {rel.tag}
          {date ? ` · ${date}` : ''}
        </p>
        <h1>Use BricoWerx where you work</h1>
        <p className="ck-lead">
          In the terminal, in your editor, in your AI assistant, or right here in the browser. Everything is free; the CLI is one file with nothing else to
          install.
        </p>

        <section className="dl-web" aria-label="In the browser">
          <a className="cx-card dl-tile" href="/check">
            <span className="dl-tag">No install</span>
            <h2>Site check</h2>
            <p className="cx-muted">SEO, AEO, security headers and TLS of any live site, in seconds.</p>
          </a>
          <a className="cx-card dl-tile" href="/console">
            <span className="dl-tag">Free workspace</span>
            <h2>Console</h2>
            <p className="cx-muted">Scores, trends and findings for all your projects, fed by your CI. No email needed.</p>
          </a>
        </section>

        <section className="cx-card dl-sec" id="cli">
          <div className="dl-head">
            <h2>brico CLI</h2>
            <p className="cx-muted">
              Finds the features you built more than once, checks and fixes your code (security, SEO and AEO), and holds the reusable modules of the
              BricoWerx builder.
            </p>
          </div>
          <CliPicker assets={rel.assets} />
          <Code>{`brico scan ~/code      # every project in a folder: what you built twice
brico guard            # check security, SEO and AEO
brico guard --fix      # repair what is mechanical, show the rest
brico seo --fix        # write robots.txt, sitemap, llms.txt and metadata`}</Code>
        </section>

        <section className="cx-card dl-sec" id="editors">
          <div className="dl-head">
            <h2>Editors</h2>
            <p className="cx-muted">Run Guard from the editor and fix from a panel; in VS Code findings land in the Problems view and refresh on save. The extensions use the brico CLI, so install that first.</p>
          </div>
          <div className="dl-two">
            <div>
              <h3>VS Code, Cursor, Windsurf</h3>
              {vsix ? (
                <a className="cx-btn" href={vsix.url}>
                  Download {vsix.name}
                </a>
              ) : (
                <p className="cx-muted">Not in this release.</p>
              )}
              <p className="cx-hint" style={{ marginTop: 10 }}>Then in the Extensions view: ⋯ → Install from VSIX. Or:</p>
              <Code>{`code --install-extension ${vsix?.name ?? 'bricowerx.vsix'}`}</Code>
            </div>
            <div>
              <h3>JetBrains IDEs</h3>
              {jetbrains ? (
                <a className="cx-btn" href={jetbrains.url}>
                  Download {jetbrains.name}
                </a>
              ) : (
                <p className="cx-muted">Not in this release.</p>
              )}
              <p className="cx-hint" style={{ marginTop: 10 }}>
                IntelliJ IDEA, WebStorm, PyCharm, GoLand and the rest: Settings → Plugins → ⚙ → Install Plugin from Disk, and pick the zip.
              </p>
            </div>
          </div>
        </section>

        <section className="cx-card dl-sec" id="mcp">
          <div className="dl-head">
            <h2>In your AI assistant (MCP)</h2>
            <p className="cx-muted">
              Let Claude, Cursor or any MCP client check and fix the project it is working on, and read your Console.{' '}
              <a href="/docs/mcp">All tools and clients</a>.
            </p>
          </div>
          <h3>brico, on your machine</h3>
          <p className="cx-muted">Checks and fixes the code in the open project. Needs the CLI above.</p>
          <Code>{'claude mcp add brico -- brico mcp'}</Code>
          <h3 style={{ marginTop: 18 }}>BricoWerx, hosted</h3>
          <p className="cx-muted">
            Nothing to install. <code>check_site</code> works for anyone; add your <a href="/console">workspace key</a> to read and triage your projects.
          </p>
          <Code>{`claude mcp add --transport http bricowerx ${ORIGIN}/api/mcp \\
  --header "Authorization: Bearer $BRICOWERX_KEY"`}</Code>
        </section>

        <section className="cx-card dl-sec dl-soon">
          <div className="dl-head">
            <h2>Coming soon</h2>
          </div>
          <ul className="dl-soon-list">
            <li>
              <b>Oversight</b>: AI usage and spend audits (unauthenticated AI endpoints, keys in the browser, uncapped generations, where the money goes).
              It plugs into <code>brico guard</code> and the Console’s AI usage view.
            </li>
            <li>
              <b>Marketplace listings</b> for VS Code, Open VSX and JetBrains, and <code>npm install -g bricowerx</code> at {rel.tag}. Until then, the files above are
              the same builds.
            </li>
          </ul>
        </section>

        <p className="cx-hint" style={{ marginTop: 24 }}>
          All files come from the public release on GitHub: <a href={rel.url}>{REPO} {rel.tag}</a>.
        </p>
      </main>
    </div>
  );
}
