import { DOCS, docHref } from '@/lib/docs';

const SITE = 'https://www.bricowerx.com';

export const dynamic = 'force-static';

/** llms.txt (llmstxt.org): a short map of the site for AI assistants. */
export function GET() {
  const docs = DOCS.flatMap((s) => s.pages.map((p) => `- [${p.title}](${SITE}${docHref(p.slug)}): ${p.lead}`));
  const body = `# BricoWerx

> BricoWerx gives codebases a feature memory and a guard. The brico CLI and MCP server find features you built before and port them into the next project, checked with that project's own typecheck, tests and build. brico guard checks a project for security, SEO and AEO (AI-agent readiness), and fixes what is mechanical. Free tools on the site check any public website (including WCAG 2.2 accessibility) and colour pairs, and the Console tracks every project.

## Use it
- [Duplicate Feature Report](${SITE}/duplicates): \`brico scan ~/code\` finds every feature built more than once across your projects, with the hours it cost
- [For agencies](${SITE}/agencies): reuse features across client projects, with receipts to show clients
- [Pricing](${SITE}/pricing): free checks and report; Team at $39 per developer per month
- [Download](${SITE}/download): CLI for macOS, Linux and Windows, VS Code and JetBrains extensions, MCP setup
- [Free site check](${SITE}/check): SEO, AEO, accessibility (WCAG 2.2), security headers and TLS of any URL
- [Accessibility tools](${SITE}/accessibility): WCAG 2.2 check, contrast checker, accessibility statement generator
- [Console](${SITE}/console): free workspace that tracks security, SEO, AEO, accessibility, AI usage and uptime per project
- Hosted MCP server: ${SITE}/api/mcp (check_site, check_accessibility, check_contrast without a key; Console tools with a workspace key)

## Docs
${docs.join('\n')}
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
