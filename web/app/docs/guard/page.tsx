import { Callout, Code, DocLink, DocPage, Table } from '@/components/docs/Prose';
import { docMetadata } from '@/lib/docs';

export const metadata = docMetadata('guard');

export default function Guard() {
  return (
    <DocPage slug="guard">
      <p>
        Guard is the part of BricoWerx that keeps a project safe, findable and affordable. It checks the code for security problems, search and
        AI-agent readiness, and risky or costly AI use; it fixes what is mechanical; and it remembers mistakes so no project repeats them.
      </p>
      <Code>{`curl -fsSL https://github.com/ScienceWerx-Inc/brico_release/releases/latest/download/install.sh | sh
brico guard            # check everything
brico guard --fix      # repair what is mechanical, show the rest`}</Code>
      <p>
        No code? <a href="/check">Check a live site</a> from the browser instead: SEO, AEO, security headers and TLS, free.
      </p>

      <h2 id="commands">Commands</h2>
      <Table
        head={['Command', 'Checks']}
        rows={[
          [<code key="g">brico guard</code>, 'All of the below, plus the lessons your team taught'],
          [<code key="s">brico secure</code>, 'Secrets, injection (SQL, shell, HTML), weak crypto, open Firestore rules, risky config, supply-chain install scripts, hidden Unicode (Trojan Source)'],
          [<code key="e">brico seo</code>, 'SEO: robots.txt, sitemap, metadata, titles, canonical, alt text, hreflang. AEO: llms.txt, structured data, AI crawler rules'],
          [<code key="f">brico fix [report]</code>, 'Repairs an Oversight report, or runs Oversight first'],
          [<code key="l">brico lessons</code>, 'Lists, teaches, approves and forgets lessons'],
        ]}
      />
      <p>
        Every command takes <code>--json</code> for CI and the <DocLink to="console">Console</DocLink>, and <code>--fail-on high</code> to fail a build when
        serious findings remain after fixing.
      </p>

      <h2 id="areas">What each area means</h2>
      <h3 id="security">Security</h3>
      <p>
        Pattern rules (BSEC…) for leaked secrets, injection, weak crypto, transport and config, plus suspicious-activity rules (BSUS…) for things like a
        script that downloads and runs code, or bidirectional Unicode that makes code read differently than it runs. Git-ignored files and paths in{' '}
        <code>.bricoignore</code> are skipped.
      </p>
      <h3 id="seo">SEO and AEO</h3>
      <p>
        brico reads your routes (Next.js app and pages routers, localized <code>[lang]</code> layouts, or plain HTML) and checks each public page. AEO is
        the subset about answer engines and AI agents: <code>llms.txt</code> (SEO003), structured data (SEO010) and explicit robots rules for AI crawlers
        (SEO011). Most of these are written for you by <code>--fix</code>, from the project&rsquo;s own facts.
      </p>
      <h3 id="ai">AI usage (Oversight)</h3>
      <p>
        Oversight audits how the code calls AI models: keys exposed to the browser, AI endpoints without auth or rate limits, uncapped generations,
        missing caching, legacy or unapproved models. Given a usage export it also explains the spend. Guard runs it when it is installed (
        <code>oversight</code> on PATH or <code>BRICO_OVERSIGHT</code>), or reads its JSON report.
      </p>

      <h2 id="fix">How fixing works</h2>
      <ol>
        <li>A git worktree is made from your last commit, so your working tree is never touched while fixing.</li>
        <li>The fixers run there, then the project is scanned again and its own typecheck, tests and build run.</li>
        <li>You get a patch and a receipt: what changed, what was verified, and what is left for you, with steps.</li>
        <li>Only when you say yes is the patch applied. If any step fails, nothing changes.</li>
      </ol>
      <Callout kind="note">
        <p>
          Fixes touch only files that match your last commit. Anything you are editing is left for you and listed as manual. Ctrl-C stops the run and
          cleans up.
        </p>
      </Callout>

      <h2 id="lessons">Lessons</h2>
      <p>
        Every finding you fix is remembered, so the same mistake in another project is flagged with where it was fixed before. You can teach your own
        patterns (<code>brico lessons teach</code>). Lessons an assistant teaches wait for your <code>brico lessons approve</code> before they are used.
      </p>

      <h2 id="where">Where to run it</h2>
      <Table
        head={['Where', 'How']}
        rows={[
          ['Terminal', <code key="1">brico guard</code>],
          ['VS Code', 'The BricoWerx extension’s Guard view: findings in the Problems panel, one-click fix with a reviewed patch'],
          ['AI assistant', <span key="3"><code>guard_project</code> and <code>fix_project</code> in <DocLink to="mcp">brico mcp</DocLink></span>],
          ['CI', <span key="4">The workflow on <DocLink to="console">Console</DocLink> setup, which sends results to the Console</span>],
          ['Browser', <span key="5"><a href="/check">Site check</a> for a live URL, no install</span>],
        ]}
      />
    </DocPage>
  );
}
