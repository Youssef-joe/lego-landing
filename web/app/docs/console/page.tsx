import { Callout, Code, DocLink, DocPage, Table } from '@/components/docs/Prose';
import { docMetadata } from '@/lib/docs';

export const metadata = docMetadata('console');

export default function ConsoleDocs() {
  return (
    <DocPage slug="console">
      <p>
        The Console is one screen for every project: observability (uptime, response time, TLS), security, SEO, AEO and AI usage, with trends, incidents
        and AI spend. It lives at <a href="/console">/console</a> on this site and is private to your team.
      </p>

      <h2 id="how">How data gets in</h2>
      <p>The Console doesn&rsquo;t scan anything itself. The tools you already run send their reports to it:</p>
      <Table
        head={['Source', 'Fills', 'Sent by']}
        rows={[
          [<code key="1">brico guard --json</code>, 'Security, SEO, AEO, AI usage (code)', 'The scan workflow in each repo, or by hand'],
          [<span key="2">Oversight <code>logs</code> report</span>, 'AI spend', 'You, from a provider usage export'],
          ['Monitoring runs', 'Observability', 'The ScienceWerx monitor, every 10 minutes'],
        ]}
      />
      <Code title="send a report">{`brico guard --json > guard.json
curl -fsS -X POST "https://bricowerx.com/api/console/ingest?project=60-arabia" \\
  -H "Authorization: Bearer $CONSOLE_INGEST_TOKEN" \\
  -H "content-type: application/json" --data-binary @guard.json`}</Code>
      <p>
        A project is created by its first report. Monitoring checks are matched to a project by its URL&rsquo;s host; other checks can be named in the
        project&rsquo;s settings.
      </p>

      <h2 id="ci">Scan on every push</h2>
      <p>
        Add <code>.github/workflows/brico-console.yml</code> (the Console&rsquo;s Setup page has it ready to copy) and the <code>CONSOLE_INGEST_TOKEN</code>{' '}
        secret. It scans on pushes to main, every Monday, and when someone presses <strong>Run scan</strong>.
      </p>

      <h2 id="operate">What you can do there</h2>
      <ul>
        <li><strong>Triage.</strong> Acknowledge a finding, accept it as a risk, or mark it a false positive, with a note. The last two stop counting toward the score and stay attached on later scans.</li>
        <li><strong>Run scan.</strong> Starts the project&rsquo;s workflow on GitHub Actions; results arrive a few minutes later.</li>
        <li><strong>Follow incidents.</strong> Every down, degraded and recovered alert, with how long it lasted and a link to the run.</li>
        <li><strong>Ask your assistant.</strong> The same views and actions over <DocLink to="mcp" hash="console">MCP</DocLink>.</li>
      </ul>

      <h2 id="scores">Scores</h2>
      <p>
        Each open finding weighs 25 (critical), 10 (high), 4 (medium) or 1 (low). The score is 100 × e<sup>−weight/80</sup>: one critical gives 73, one
        high 88, and it flattens instead of hitting 0, so a project with 30 problems still ranks below one with 10. Scans older than 7 days are marked
        stale.
      </p>

      <h2 id="setup">Setting it up</h2>
      <Table
        head={['Variable', 'What it is']}
        rows={[
          [<code key="1">ADMIN_TOKEN</code>, 'Sign-in for /console (shared with /admin)'],
          [<code key="2">CONSOLE_INGEST_TOKEN</code>, '32+ random characters; CI and the monitor send reports with it'],
          [<code key="3">CONSOLE_MCP_TOKEN</code>, 'Optional: lets an MCP client read and triage your projects'],
          [<code key="4">CONSOLE_GITHUB_TOKEN</code>, 'Optional: a GitHub token with Actions write, for Run scan'],
          [<code key="5">KV_REST_API_URL / REDIS_URL</code>, 'Storage, shared with the waitlist'],
        ]}
      />
      <Callout kind="note">
        <p>
          Reports carry code snippets. Secrets in them are masked before they are stored, local paths are dropped, and the Console pages are not indexed by
          search engines.
        </p>
      </Callout>
    </DocPage>
  );
}
