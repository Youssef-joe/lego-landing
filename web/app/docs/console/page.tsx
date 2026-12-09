import { Callout, Code, DocLink, DocPage, Table } from '@/components/docs/Prose';
import { docMetadata } from '@/lib/docs';

export const metadata = docMetadata('console');

export default function ConsoleDocs() {
  return (
    <DocPage slug="console">
      <p>
        The Console is one screen for all your projects: security, SEO, AEO and AI usage, with scores, trends and every finding. It lives at{' '}
        <a href="/console">/console</a> on this site. Anyone can open a free workspace there; workspaces never see each other&rsquo;s data.
      </p>

      <h2 id="start">Start a workspace</h2>
      <p>
        Open <a href="/console">/console</a>, choose <strong>New workspace</strong> and give it a name. There is no email or password: you get one{' '}
        <strong>workspace key</strong> (<code>bwx_…</code>), shown once. It signs you in, sends reports from CI, and connects your AI assistant. Save it in
        your password manager and as a CI secret named <code>BRICOWERX_KEY</code>. If it is lost or leaks, sign in and make a new one on the Setup page; the
        old key stops working everywhere.
      </p>

      <h2 id="how">How data gets in</h2>
      <p>
        The Console doesn&rsquo;t scan anything itself. <code>brico guard</code> runs where your code is, in CI or on your machine, and sends its report:
      </p>
      <Code title="send a report">{`curl -fsSL https://github.com/ScienceWerx-Inc/brico_release/releases/latest/download/install.sh | sh
brico guard --json > guard.json
curl -fsS -X POST "https://www.bricowerx.com/api/console/ingest?project=my-app" \\
  -H "Authorization: Bearer $BRICOWERX_KEY" \\
  -H "content-type: application/json" --data-binary @guard.json`}</Code>
      <p>
        A project is created by its first report. To scan on every push, copy the GitHub Actions workflow from the Console&rsquo;s Setup page; it scans on
        pushes to main and every Monday, so scores never go stale.
      </p>
      <Table
        head={['Source', 'Fills']}
        rows={[
          [<code key="1">brico guard --json</code>, 'Security, SEO and AEO'],
          [<span key="2">Oversight (coming soon)</span>, 'AI usage in code, and AI spend from a provider usage export'],
          ['A monitoring run report', 'Observability: uptime, response time, TLS'],
        ]}
      />

      <h2 id="operate">What you can do there</h2>
      <ul>
        <li><strong>See what changed.</strong> Every scan says how many findings are new and how many were fixed since the last one.</li>
        <li><strong>Triage.</strong> Acknowledge a finding, accept it as a risk, or mark it a false positive, with a note. The last two stop counting toward the score and stay attached on later scans.</li>
        <li><strong>Ask your assistant.</strong> The same views and actions over <DocLink to="mcp" hash="console">MCP</DocLink>, with your workspace key.</li>
      </ul>

      <h2 id="scores">Scores</h2>
      <p>
        Each open finding weighs 25 (critical), 10 (high), 4 (medium) or 1 (low). The score is 100 × e<sup>−weight/80</sup>: one critical gives 73, one
        high 88, and it flattens instead of hitting 0, so a project with 30 problems still ranks below one with 10. Scans older than 7 days are marked
        stale.
      </p>

      <h2 id="limits">Free workspace limits</h2>
      <Table
        head={['What', 'Limit']}
        rows={[
          ['Projects', '5 per workspace'],
          ['Findings kept per scan', 'The 400 most serious'],
          ['Report size', '4.5 MB per upload (add a .bricoignore for vendored code)'],
          ['New workspaces', '3 per day from one network'],
        ]}
      />

      <Callout kind="note">
        <p>
          Reports carry code snippets. Secrets in them are masked before they are stored, local paths are dropped, only a hash of your key is kept, and
          Console pages are not indexed by search engines. Deleting a workspace (Setup page) removes everything in it.
        </p>
      </Callout>

      <h2 id="self-host">For the site owner</h2>
      <p>
        The deployment owner signs in with <code>ADMIN_TOKEN</code> (&ldquo;Site owner&rdquo; on the sign-in screen) and has a workspace of their own, with two
        extras: <strong>Run scan</strong> starts a project&rsquo;s workflow on GitHub Actions, and the shared monitoring workflow reports uptime into it.
      </p>
      <Table
        head={['Variable', 'What it is']}
        rows={[
          [<code key="1">ADMIN_TOKEN</code>, 'Owner sign-in for /console (shared with /admin)'],
          [<code key="2">CONSOLE_INGEST_TOKEN</code>, 'The owner workspace’s report token, for CI and the monitor'],
          [<code key="3">CONSOLE_MCP_TOKEN</code>, 'The owner workspace’s MCP token'],
          [<code key="4">CONSOLE_GITHUB_TOKEN</code>, 'Optional: a GitHub token with Actions write, for Run scan'],
          [<code key="5">CONSOLE_SESSION_SECRET</code>, 'Optional: signs workspace sessions (derived from ADMIN_TOKEN if unset)'],
          [<code key="6">REDIS_URL / KV_REST_API_URL</code>, 'Storage, shared with the waitlist'],
        ]}
      />
    </DocPage>
  );
}
