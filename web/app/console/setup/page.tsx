'use client';

import { useEffect, useState } from 'react';
import { Code } from '@/components/console/ui';

const workflow = (origin: string) => `# .github/workflows/brico-console.yml
# Scans this repo with BricoWerx and sends the results to the console.
name: BricoWerx console scan
on:
  workflow_dispatch:          # "Run scan" in the console
  push:
    branches: [main]
  schedule:
    - cron: "0 6 * * 1"       # every Monday, so scores never go stale
permissions:
  contents: read
concurrency:
  group: brico-console
  cancel-in-progress: true
jobs:
  scan:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    env:
      CONSOLE_URL: \${{ vars.CONSOLE_URL || '${origin}' }}
      CONSOLE_INGEST_TOKEN: \${{ secrets.CONSOLE_INGEST_TOKEN }}
      PROJECT: \${{ vars.CONSOLE_PROJECT || github.event.repository.name }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Install BricoWerx
        run: npm install -g bricowerx
      # Optional: AI usage. Install Oversight and brico guard runs it too.
      # - run: npm install -g <oversight package>
      - name: Scan security, SEO and AEO (and AI usage if Oversight is installed)
        run: brico guard --json > guard.json
      - name: Send to the console
        run: |
          curl -fsS -X POST "$CONSOLE_URL/api/console/ingest?project=$PROJECT" \\
            -H "Authorization: Bearer $CONSOLE_INGEST_TOKEN" \\
            -H "content-type: application/json" \\
            --data-binary @guard.json`;

const manual = (origin: string) => `export CONSOLE_URL=${origin}
export CONSOLE_INGEST_TOKEN=…            # same value as on the deployment

brico guard --json > guard.json          # security + SEO + AEO (+ AI usage via Oversight)
curl -fsS -X POST "$CONSOLE_URL/api/console/ingest?project=60-arabia" \\
  -H "Authorization: Bearer $CONSOLE_INGEST_TOKEN" -H "content-type: application/json" \\
  --data-binary @guard.json`;

const oversight = (origin: string) => `export CONSOLE_URL=${origin}
oversight logs usage-export.csv -b 500 -f json -o ai-usage.json   # spend, by day/model/feature
curl -fsS -X POST "$CONSOLE_URL/api/console/ingest?project=60-arabia" \\
  -H "Authorization: Bearer $CONSOLE_INGEST_TOKEN" -H "content-type: application/json" \\
  --data-binary @ai-usage.json`;

const monitoring = (origin: string) => `# ScienceWerx-Inc/monitoring → Settings → Secrets and variables → Actions
CONSOLE_REPORT_URL      (variable)  ${origin}/api/console/ingest
CONSOLE_INGEST_TOKEN    (secret)    same value as on the deployment`;

const env = `ADMIN_TOKEN             Sign-in token for /console and /admin (already set for /admin)
CONSOLE_INGEST_TOKEN    32+ random characters. CI and monitoring send reports with it
                        →  openssl rand -hex 32
CONSOLE_GITHUB_TOKEN    Optional. Fine-grained token, Actions: Read and write on the
                        project repos. Turns on "Run scan".
CONSOLE_MCP_TOKEN       Optional. 32+ random characters. Lets an MCP client (Claude Code,
                        Cursor…) read and triage your projects at /api/mcp.
KV_REST_API_URL / KV_REST_API_TOKEN or REDIS_URL
                        Storage. Already set for the waitlist; the console shares it.`;

export default function Setup() {
  const [origin, setOrigin] = useState('https://bricowerx.com');
  useEffect(() => setOrigin(window.location.origin), []);
  return (
    <div style={{ maxWidth: 860 }}>
      <h1>Connect your projects</h1>
      <p className="cx-muted" style={{ marginTop: 6, marginBottom: 28 }}>
        The console doesn’t scan anything itself. Your CI and the monitor run the BricoWerx tools and send their reports here. Each report updates its part of
        the dashboard: <b>brico guard</b> fills Security, SEO and AEO, <b>Oversight</b> fills AI usage, and the <b>monitoring</b> workflow fills Observability.
      </p>

      <ol className="cx-steps">
        <li>
          <h3>Set the environment on this deployment</h3>
          <p className="cx-muted">In Vercel → Project → Settings → Environment Variables, then redeploy.</p>
          <Code>{env}</Code>
        </li>
        <li>
          <h3>Add the scan workflow to each repository</h3>
          <p className="cx-muted">
            Add the <code>CONSOLE_INGEST_TOKEN</code> secret to the repo (or the organisation). The project is named after the repo unless you set a{' '}
            <code>CONSOLE_PROJECT</code> variable. It scans on every push to main, every Monday, and when you press <b>Run scan</b>.
          </p>
          <Code>{workflow(origin)}</Code>
        </li>
        <li>
          <h3>Or send a report by hand</h3>
          <p className="cx-muted">Useful for a first look, or for repos without Actions. <code>brico secure --json</code> and <code>brico seo --json</code> work too.</p>
          <Code>{manual(origin)}</Code>
        </li>
        <li>
          <h3>Send uptime from the monitoring workflow</h3>
          <p className="cx-muted">
            The ScienceWerx monitor already checks every site every 10 minutes. With these two settings it also posts each run here, next to the portal. Checks
            are matched to projects by host; list other check ids in a project’s Settings.
          </p>
          <Code>{monitoring(origin)}</Code>
        </li>
        <li>
          <h3>Add AI spend from Oversight</h3>
          <p className="cx-muted">
            The code scan comes with <code>brico guard</code> when Oversight is installed. Spend needs a usage export from your AI provider (CSV or JSON),
            analysed by Oversight:
          </p>
          <Code>{oversight(origin)}</Code>
        </li>
      </ol>

      <section className="cx-card cx-sec">
        <h3 style={{ marginBottom: 8 }}>How things are scored</h3>
        <p className="cx-muted">
          Each open finding carries a weight: 25 for critical, 10 for high, 4 for medium, 1 for low. The score is 100 × e^(−total weight ÷ 80): one critical gives 73, one high 88, and it flattens out instead of hitting 0, so a project with 30 problems still ranks below one with 10. “Accept risk” and “False positive”
          take a finding out of the score and stay attached to it on later scans. “Acknowledge” keeps it counted. AEO is the subset of SEO checks about AI
          agents and answer engines: llms.txt (SEO003), structured data (SEO010) and AI crawler rules in robots.txt (SEO011). Scans older than 7 days are
          marked stale.
        </p>
      </section>
    </div>
  );
}
