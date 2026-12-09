'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/components/console/Shell';
import { Code, CopyButton } from '@/components/console/ui';

const INSTALL = 'curl -fsSL https://github.com/ScienceWerx-Inc/brico_release/releases/latest/download/install.sh | sh';

const workflow = (origin: string, secret: string) => `# .github/workflows/brico-console.yml
# Scans this repo with BricoWerx and sends the results to the console.
name: BricoWerx console scan
on:
  workflow_dispatch:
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
      BRICOWERX_KEY: \${{ secrets.${secret} }}
      PROJECT: \${{ vars.CONSOLE_PROJECT || github.event.repository.name }}
    steps:
      - uses: actions/checkout@v4
      - name: Install BricoWerx
        run: |
          ${INSTALL}
          echo "$HOME/.local/bin" >> "$GITHUB_PATH"
      - name: Scan security, SEO and AEO
        run: brico guard --json > guard.json
      - name: Send to the console
        run: |
          curl -fsS -X POST "$CONSOLE_URL/api/console/ingest?project=$PROJECT" \\
            -H "Authorization: Bearer $BRICOWERX_KEY" \\
            -H "content-type: application/json" \\
            --data-binary @guard.json`;

const manual = (origin: string, secret: string) => `${INSTALL}

export BRICOWERX_KEY=…                   # ${secret === 'BRICOWERX_KEY' ? 'your workspace key' : 'CONSOLE_INGEST_TOKEN from the deployment'}
brico guard --json > guard.json          # security + SEO + AEO
curl -fsS -X POST "${origin}/api/console/ingest?project=my-app" \\
  -H "Authorization: Bearer $BRICOWERX_KEY" -H "content-type: application/json" \\
  --data-binary @guard.json`;

const mcpCli = (origin: string) => `claude mcp add --transport http bricowerx ${origin}/api/mcp \\
  --header "Authorization: Bearer $BRICOWERX_KEY"`;

const mcpJson = (origin: string) => `{
  "mcpServers": {
    "bricowerx": {
      "url": "${origin}/api/mcp",
      "headers": { "Authorization": "Bearer <your workspace key>" }
    }
  }
}`;

const ownerEnv = `ADMIN_TOKEN             Owner sign-in for /console and /admin
CONSOLE_INGEST_TOKEN    32+ random characters. The owner's CI and monitoring send reports with it
CONSOLE_GITHUB_TOKEN    Optional. Fine-grained token, Actions: Read and write on the
                        project repos. Turns on "Run scan".
CONSOLE_MCP_TOKEN       Optional. 32+ random characters. MCP access to the owner's projects.
CONSOLE_SESSION_SECRET  Optional. Signs workspace sessions (derived from ADMIN_TOKEN if unset)
REDIS_URL or KV_REST_API_URL / KV_REST_API_TOKEN
                        Storage, shared with the waitlist.`;

const monitoring = (origin: string) => `# ScienceWerx-Inc/monitoring → Settings → Secrets and variables → Actions
CONSOLE_REPORT_URL      (secret)    ${origin}/api/console/ingest
CONSOLE_INGEST_TOKEN    (secret)    same value as on the deployment`;

function Scoring() {
  return (
    <section className="cx-card cx-sec">
      <h3 style={{ marginBottom: 8 }}>How things are scored</h3>
      <p className="cx-muted">
        Each open finding carries a weight: 25 for critical, 10 for high, 4 for medium, 1 for low. The score is 100 × e^(−total weight ÷ 80): one critical gives
        73, one high 88, and it flattens out instead of hitting 0, so a project with 30 problems still ranks below one with 10. “Accept risk” and “False positive”
        take a finding out of the score and stay attached to it on later scans. “Acknowledge” keeps it counted. AEO is the subset of SEO checks about AI agents
        and answer engines: llms.txt (SEO003), structured data (SEO010) and AI crawler rules in robots.txt (SEO011). Scans older than 7 days are marked stale.
      </p>
    </section>
  );
}

function WorkspaceKey() {
  const [key, setKey] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const rotate = async () => {
    if (!confirm('Make a new key? The current key stops working in CI, in your AI assistant and in other browsers.')) return;
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/console/workspace', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'rotate' }) });
      const d = await res.json().catch(() => null);
      if (!res.ok) throw new Error(d?.error || 'Could not make a new key.');
      setKey(d.key);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      {key ? (
        <>
          <p className="cx-muted" style={{ marginBottom: 8 }}>
            Your new key. <b>Shown only now</b>: update the <code>BRICOWERX_KEY</code> secret everywhere you use it.
          </p>
          <div className="cx-keybox">
            <code>{key}</code>
            <CopyButton text={key} />
          </div>
        </>
      ) : (
        <p className="cx-muted">
          Your key was shown once when the workspace was made; only a hash of it is stored. Lost it, or think it leaked? Make a new one.
        </p>
      )}
      {err && <p className="cx-error" style={{ marginTop: 8 }}>{err}</p>}
      <button type="button" className="cx-btn-ghost" style={{ marginTop: 12 }} onClick={rotate} disabled={busy}>
        {busy ? 'Making…' : 'Make a new key'}
      </button>
    </div>
  );
}

function DeleteWorkspace({ name }: { name: string }) {
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  const remove = async () => {
    setErr('');
    const res = await fetch('/api/console/workspace', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ confirm: typed }) });
    const d = await res.json().catch(() => null);
    if (!res.ok) return setErr(d?.error || 'Could not delete the workspace.');
    window.location.href = '/console';
  };
  return (
    <section className="cx-card cx-sec">
      <h3 style={{ marginBottom: 8 }}>Delete this workspace</h3>
      <p className="cx-muted" style={{ marginBottom: 10 }}>
        Removes every project, scan, triage note and the key. This can’t be undone. Type <b>{name}</b> to confirm.
      </p>
      <div className="cx-row">
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Workspace name" style={{ maxWidth: 260 }} />
        <button type="button" className="cx-btn-ghost" disabled={typed !== name} onClick={remove}>
          Delete workspace
        </button>
      </div>
      {err && <p className="cx-error" style={{ marginTop: 8 }}>{err}</p>}
    </section>
  );
}

export default function Setup() {
  const { role, workspace } = useSession();
  const [origin, setOrigin] = useState('https://www.bricowerx.com');
  useEffect(() => setOrigin(window.location.origin), []);

  if (role === 'workspace' && workspace) {
    return (
      <div style={{ maxWidth: 860 }}>
        <h1>Connect your projects</h1>
        <p className="cx-muted" style={{ marginTop: 6, marginBottom: 28 }}>
          The console shows what <b>brico guard</b> finds in your code: security, SEO and AEO (AI usage arrives with Oversight, coming soon). Run it in CI on every push and send the report here
          with your workspace key. A free workspace holds 5 projects.
        </p>
        <ol className="cx-steps">
          <li>
            <h3>Save your key as a CI secret</h3>
            <p className="cx-muted">
              In GitHub: repo (or organisation) → Settings → Secrets and variables → Actions → New secret named <code>BRICOWERX_KEY</code>.
            </p>
          </li>
          <li>
            <h3>Add the scan workflow</h3>
            <p className="cx-muted">
              The project is named after the repo unless you set a <code>CONSOLE_PROJECT</code> variable. It scans on every push to main and every Monday.
            </p>
            <Code>{workflow(origin, 'BRICOWERX_KEY')}</Code>
          </li>
          <li>
            <h3>Or send a report from your machine</h3>
            <p className="cx-muted">
              Good for a first look. Other ways to install are on the <a href="/download">download page</a>.
            </p>
            <Code>{manual(origin, 'BRICOWERX_KEY')}</Code>
          </li>
          <li>
            <h3>Ask your AI assistant about your projects</h3>
            <p className="cx-muted">
              The console is also an MCP server. Your assistant can list projects and findings and triage them, in the same chat where it fixes the code with{' '}
              <code>brico mcp</code>. Claude Code:
            </p>
            <Code>{mcpCli(origin)}</Code>
            <p className="cx-muted" style={{ marginTop: 10 }}>Cursor, Windsurf and other clients with remote MCP:</p>
            <Code>{mcpJson(origin)}</Code>
          </li>
        </ol>

        <section className="cx-card cx-sec">
          <h3 style={{ marginBottom: 8 }}>Workspace key</h3>
          <WorkspaceKey />
        </section>
        <Scoring />
        <DeleteWorkspace name={workspace.name} />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 860 }}>
      <h1>Connect your projects</h1>
      <p className="cx-muted" style={{ marginTop: 6, marginBottom: 28 }}>
        You are signed in as the site owner. Your CI and the monitor run the BricoWerx tools and send their reports here: <b>brico guard</b> fills Security,
        SEO, AEO and, with Oversight installed, AI usage, and the <b>monitoring</b> workflow fills Observability. Visitors get their own free workspaces, kept apart from this one.
      </p>

      <ol className="cx-steps">
        <li>
          <h3>Environment on this deployment</h3>
          <p className="cx-muted">In Vercel → Project → Settings → Environment Variables, then redeploy.</p>
          <Code>{ownerEnv}</Code>
        </li>
        <li>
          <h3>Add the scan workflow to each repository</h3>
          <p className="cx-muted">
            Add the <code>CONSOLE_INGEST_TOKEN</code> secret to the repo (or the organisation). It scans on every push to main, every Monday, and when you press{' '}
            <b>Run scan</b>.
          </p>
          <Code>{workflow(origin, 'CONSOLE_INGEST_TOKEN')}</Code>
        </li>
        <li>
          <h3>Or send a report by hand</h3>
          <Code>{manual(origin, 'CONSOLE_INGEST_TOKEN')}</Code>
        </li>
        <li>
          <h3>Send uptime from the monitoring workflow</h3>
          <p className="cx-muted">Checks are matched to projects by host; list other check ids in a project’s Settings.</p>
          <Code>{monitoring(origin)}</Code>
        </li>
        <li>
          <h3>MCP</h3>
          <p className="cx-muted">The same as for workspaces, with <code>CONSOLE_MCP_TOKEN</code> as the bearer token. Adds run_scan.</p>
          <Code>{mcpCli(origin).replace('$BRICOWERX_KEY', '$CONSOLE_MCP_TOKEN')}</Code>
        </li>
      </ol>
      <Scoring />
    </div>
  );
}
