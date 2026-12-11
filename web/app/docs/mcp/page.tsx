import { Callout, Code, DocLink, DocPage, Table } from '@/components/docs/Prose';
import { docMetadata } from '@/lib/docs';

export const metadata = docMetadata('mcp');

export default function Mcp() {
  return (
    <DocPage slug="mcp">
      <p>
        BricoWerx gives your AI assistant three{' '}
        <a href="https://modelcontextprotocol.io" target="_blank" rel="noreferrer">
          Model Context Protocol
        </a>{' '}
        servers. Use one, two or all three, in Claude Code, Cursor, VS Code, Claude Desktop or any MCP client.
      </p>
      <Table
        head={['Server', 'Runs', 'For']}
        rows={[
          [<code key="b">brico mcp</code>, 'On your machine (stdio)', 'Reusing features you built before, and checking and fixing the project you are in'],
          [<code key="o">oversight mcp</code>, 'On your machine (stdio)', 'Auditing how the code uses AI, and what it spends'],
          [<code key="c">bricowerx.com/api/mcp</code>, 'Hosted (HTTP)', 'check_site, check_accessibility and check_contrast for anyone; with a token, your Console: projects, findings, triage, scans'],
        ]}
      />

      <h2 id="brico">brico mcp</h2>
      <p>Install the CLI once, then add the server:</p>
      <Code title="Claude Code">{`curl -fsSL https://github.com/ScienceWerx-Inc/brico_release/releases/latest/download/install.sh | sh
claude mcp add brico -- brico mcp`}</Code>
      <Code title="Cursor (~/.cursor/mcp.json), VS Code, Claude Desktop" lang="json">{`{
  "mcpServers": {
    "brico": { "command": "npx", "args": ["-y", "bricowerx", "mcp"] }
  }
}`}</Code>
      <p>It runs in your project&rsquo;s folder; every tool also takes a <code>project_path</code>.</p>
      <Table
        head={['Tool', 'What the assistant uses it for']}
        rows={[
          [<code key="1">guard_project</code>, 'Check the project: security and suspicious code, SEO and AEO, AI usage (runs Oversight), and taught lessons. Changes nothing.'],
          [<code key="2">fix_project</code>, 'Repair what is mechanical on a separate worktree, verified by the project’s own checks and a rescan. Applies only after you confirm in the client.'],
          [<code key="3">get_lessons</code>, 'Mistakes already found or fixed in your projects, as rules to follow before writing AI, auth or public-page code.'],
          [<code key="4">teach_lesson</code>, 'Remember a mistake so no project repeats it. Waits for your brico lessons approve.'],
          [<code key="5">search_features</code>, 'Search the features you built before, each with a fit score for this project.'],
          [<code key="6">fit_feature · adapt_feature</code>, 'What changes to port a feature here, and a file-by-file plan.'],
          [<code key="7">get_feature · list_features · remember_feature · project_profile</code>, 'Read a feature’s source, list memory, save a new feature, and describe this project’s stack.'],
        ]}
      />
      <Callout kind="note">
        <p>
          <code>fix_project</code> with <code>apply: true</code> asks <em>you</em>, through the client, before touching your files. A client that can&rsquo;t ask
          gets &ldquo;Not applied&rdquo; and the command to run yourself.
        </p>
      </Callout>

      <h2 id="oversight">oversight mcp</h2>
      <Code title="Claude Code">{`claude mcp add oversight -- oversight mcp`}</Code>
      <Table
        head={['Tool', 'What it does']}
        rows={[
          [<code key="1">scan_ai_usage</code>, 'Audit a project: leaked or browser-exposed keys, unauthenticated or unlimited AI endpoints, uncapped generations, missing caching, legacy or unapproved models.'],
          [<code key="2">analyze_ai_spend</code>, 'Read a provider usage export (CSV, JSON, JSONL): total and projected spend by model, key, feature and day, budget check and spend findings.'],
          [<code key="3">list_ai_rules · explain_ai_rule</code>, 'Every check, and why one matters and how to fix it.'],
        ]}
      />
      <p>It only reads. Fixes go through <code>brico fix</code> or <code>fix_project</code>.</p>

      <h2 id="console">Console MCP (hosted)</h2>
      <p>
        One URL, two levels. Without a token it offers <code>check_site</code> (the same check as the{' '}
        <a href="/check">free site checker</a>), <code>check_accessibility</code> and <code>check_contrast</code> to anyone. With your <a href="/console">Console workspace key</a> it adds your projects.
      </p>
      <Code title="Claude Code">{`# anyone: check_site, check_accessibility, check_contrast
claude mcp add --transport http bricowerx https://www.bricowerx.com/api/mcp

# your Console workspace: projects, findings, triage
claude mcp add --transport http bricowerx-console https://www.bricowerx.com/api/mcp \\
  --header "Authorization: Bearer $BRICOWERX_KEY"`}</Code>
      <Code title="Cursor / VS Code" lang="json">{`{
  "mcpServers": {
    "bricowerx-console": {
      "url": "https://www.bricowerx.com/api/mcp",
      "headers": { "Authorization": "Bearer <your workspace key>" }
    }
  }
}`}</Code>
      <Table
        head={['Tool', 'Needs key', 'What it does']}
        rows={[
          [<code key="1">check_site</code>, 'No', 'SEO, AEO, accessibility, security headers and TLS of any public URL, with a score per area and how to fix each finding.'],
          [<code key="1a">check_accessibility</code>, 'No', 'WCAG 2.2 check of one page: each problem with its criterion, the fix and the offending elements.'],
          [<code key="1c">check_contrast</code>, 'No', 'Contrast ratio of two colours, AA/AAA pass or fail, and the closest colour that passes.'],
          [<code key="2">list_projects</code>, 'Yes', 'Every project with uptime, scores per area and AI spend. Start here.'],
          [<code key="3">get_project</code>, 'Yes', 'One project: scores, monitoring checks, incidents, activity, spend.'],
          [<code key="4">list_findings</code>, 'Yes', 'Open findings in an area, most severe first, with file:line, fix and key.'],
          [<code key="5">triage_finding</code>, 'Yes', 'Acknowledge, accept as a risk, mark a false positive (with a note), or reopen.'],
          [<code key="5a">check_project_accessibility</code>, 'Yes', 'Re-check a project’s live site against WCAG 2.2 and save it with the score history.'],
          [<code key="6">run_scan</code>, 'Owner', 'Start the project’s scan workflow on GitHub Actions (site owner only).'],
          [<code key="7">list_services · add_project</code>, 'Yes', 'Every uptime/TLS check; add a project before its first report.'],
        ]}
      />
      <p>
        The key is the one you got when you opened your workspace (see <DocLink to="console">Console</DocLink>). Without a key,{' '}
        the check tools share the web checker’s hourly limit.
      </p>

      <h2 id="together">Using them together</h2>
      <Code title="a typical session" lang="text">{`You    → "What needs attention across our sites?"
Agent  → list_projects            (Console)  ScienceWerx: SEO 69, 1 high
Agent  → list_findings seo        (Console)  SEO001 No robots.txt …
You    → "Fix it in this repo."
Agent  → fix_project              (brico)    robots.ts + sitemap.ts, tests pass
Agent  → asks you to apply → done; the next CI scan updates the Console`}</Code>
    </DocPage>
  );
}
