/**
 * The public site checker: what can be learned about a site from outside,
 * with a handful of GET requests. SEO and AEO rules reuse brico's rule ids
 * (SEO001…) so a finding here means the same thing as in `brico seo`, which
 * checks the source and can fix most of them. Security covers response
 * headers and cookies; WEB rule ids are the checker's own. Accessibility
 * (A11Y rule ids, WCAG 2.2) is in ./a11y.
 */
import { counts, score } from '@/lib/console/score';
import type { Finding, Severity } from '@/lib/console/types';
import { checkAccessibility } from './a11y';
import { certInfo, FetchError, parseTarget, safeFetch, type Fetched } from './fetch';

export type Area = 'seo' | 'aeo' | 'security' | 'observability' | 'accessibility';
export const AREAS: Area[] = ['seo', 'aeo', 'security', 'observability', 'accessibility'];

export type SiteReport = {
  input: string;
  url: string;
  finalUrl: string;
  checkedAt: string;
  status: number;
  responseMs: number;
  redirects: string[];
  tls: { daysLeft: number; issuer?: string; validTo: string } | null;
  areas: Record<Area, { score: number; counts: Record<Severity, number>; findings: Finding[] }>;
  passed: Record<Area, string[]>;
};

const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'anthropic-ai', 'PerplexityBot', 'Google-Extended', 'CCBot', 'Applebot-Extended', 'Bytespider'];

type Add = (area: Area, rule: string, severity: Severity, title: string, why: string, fix: string, message?: string) => void;

const header = (f: Fetched, name: string) => {
  const v = f.headers[name.toLowerCase()];
  return Array.isArray(v) ? v.join(', ') : v;
};

const tag = (html: string, re: RegExp) => html.match(re)?.[1]?.trim();
const metaContent = (html: string, attr: 'name' | 'property', key: string) => {
  const re = new RegExp(`<meta\\b[^>]*\\b${attr}\\s*=\\s*["']${key}["'][^>]*>`, 'i');
  const m = html.match(re)?.[0];
  return m ? tag(m, /\bcontent\s*=\s*["']([^"']*)["']/i) ?? '' : undefined;
};
const linkRel = (html: string, rel: string) => new RegExp(`<link\\b[^>]*\\brel\\s*=\\s*["'][^"']*\\b${rel}\\b[^"']*["'][^>]*>`, 'i').test(html);

/** Robots rules grouped by user-agent. */
function parseRobots(txt: string) {
  const groups: { agents: string[]; disallowAll: boolean }[] = [];
  let cur: { agents: string[]; disallowAll: boolean } | null = null;
  let lastWasAgent = false;
  const sitemaps: string[] = [];
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const k = m[1].toLowerCase();
    const v = m[2].trim();
    if (k === 'user-agent') {
      if (!cur || !lastWasAgent) groups.push((cur = { agents: [], disallowAll: false }));
      cur.agents.push(v.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (k === 'sitemap') sitemaps.push(v);
    if (k === 'disallow' && cur && v === '/') cur.disallowAll = true;
  }
  return { groups, sitemaps };
}

async function tryFetch(u: URL): Promise<Fetched | null> {
  try {
    return await safeFetch(u);
  } catch {
    return null;
  }
}

const looksText = (f: Fetched | null) =>
  !!f && f.status === 200 && !/text\/html/i.test(String(header(f, 'content-type') ?? '')) && f.body.trim().length > 0;

export async function checkSite(input: string): Promise<SiteReport> {
  const target = parseTarget(input);
  const findings: Record<Area, Finding[]> = { seo: [], aeo: [], security: [], observability: [], accessibility: [] };
  const passed: Record<Area, string[]> = { seo: [], aeo: [], security: [], observability: [], accessibility: [] };
  const add: Add = (area, rule, severity, title, why, fix, message) => {
    findings[area].push({
      key: `site|${rule}|${area}`,
      rule,
      source: area === 'security' || area === 'observability' ? 'site' : 'seo',
      category: area,
      severity,
      title,
      why,
      fix,
      message,
    });
  };
  const ok = (area: Area, what: string) => passed[area].push(what);

  const page = await safeFetch(target);
  if (page.status >= 400) throw new FetchError(`${target.host} answered HTTP ${page.status}, so there is no page to check.`);
  const final = new URL(page.url);
  const origin = `${final.protocol}//${final.host}`;
  const html = page.body;
  const isHtml = /text\/html|application\/xhtml/i.test(String(header(page, 'content-type') ?? '')) || /<html[\s>]/i.test(html);
  if (!isHtml) throw new FetchError(`${final.host} didn’t return a web page (content type ${header(page, 'content-type') ?? 'unknown'}).`);

  const [robotsRes, llmsRes, sitemapRes, httpRes, tlsInfo] = await Promise.all([
    tryFetch(new URL('/robots.txt', origin)),
    tryFetch(new URL('/llms.txt', origin)),
    tryFetch(new URL('/sitemap.xml', origin)),
    final.protocol === 'https:' ? tryFetch(new URL(`http://${final.host}/`)) : Promise.resolve(null),
    final.protocol === 'https:' ? certInfo(final.hostname) : Promise.resolve(null),
  ]);

  // ---------------- observability ----------------
  if (page.ms > 3000) add('observability', 'WEB101', 'medium', 'Slow first response', 'Visitors and crawlers wait for the HTML before anything shows; slow responses lower rankings and lose visitors.', 'Cache the page at the edge or render it statically; check slow database or API calls on the server.', `The page took ${page.ms} ms to load.`);
  else if (page.ms > 1200) add('observability', 'WEB101', 'low', 'First response is a little slow', 'Under a second keeps pages feeling instant.', 'Cache or statically render the page.', `The page took ${page.ms} ms to load.`);
  else ok('observability', `Responds in ${page.ms} ms`);
  if (page.redirects.length > 2) add('observability', 'WEB102', 'low', 'Long redirect chain', 'Every redirect is another round trip before the page loads.', 'Link to the final address directly and collapse redirects into one.', page.redirects.join(' → '));
  if (final.protocol === 'https:') {
    if (!tlsInfo) add('observability', 'WEB103', 'medium', 'Couldn’t read the TLS certificate', 'An unreadable certificate usually means browsers will warn too.', 'Check the certificate chain with your host.');
    else if (tlsInfo.daysLeft < 7) add('observability', 'WEB103', 'critical', 'TLS certificate expires within a week', 'When it expires every browser blocks the site.', 'Renew the certificate now and turn on automatic renewal.', `${tlsInfo.daysLeft} days left (expires ${tlsInfo.validTo.slice(0, 10)}).`);
    else if (tlsInfo.daysLeft < 21) add('observability', 'WEB103', 'medium', 'TLS certificate expires soon', 'Renewals that fail silently take sites down.', 'Check automatic renewal is working.', `${tlsInfo.daysLeft} days left.`);
    else ok('observability', `TLS certificate valid for ${tlsInfo.daysLeft} more days`);
  }

  // ---------------- security ----------------
  if (final.protocol !== 'https:') {
    add('security', 'WEB001', 'critical', 'Site is not served over HTTPS', 'Everything, including logins and forms, travels in clear text and can be changed on the way.', 'Serve the site over HTTPS and redirect http:// to https://.');
  } else {
    ok('security', 'Served over HTTPS');
    if (httpRes && !/^https:/i.test(httpRes.url)) add('security', 'WEB002', 'high', 'http:// doesn’t redirect to https://', 'People who type the address without https stay on an unencrypted page.', 'Redirect every http:// request to https:// with a 301/308.');
    else if (httpRes) ok('security', 'http:// redirects to https://');
    const hsts = header(page, 'strict-transport-security');
    if (!hsts) add('security', 'WEB003', 'medium', 'No HSTS header', 'Without Strict-Transport-Security, a first visit can be downgraded to http by anyone on the network.', 'Send Strict-Transport-Security: max-age=31536000; includeSubDomains.');
    else if (Number(hsts.match(/max-age=(\d+)/i)?.[1] ?? 0) < 15552000) add('security', 'WEB003', 'low', 'HSTS max-age is short', 'Browsers forget the rule quickly.', 'Use max-age of at least 15552000 (180 days); 31536000 is common.', hsts);
    else ok('security', 'HSTS is on');
  }
  const csp = header(page, 'content-security-policy');
  if (!csp) add('security', 'WEB004', 'medium', 'No Content-Security-Policy', 'A CSP limits what an injected script can do, the main defence in depth against XSS.', 'Start with a report-only policy, then enforce: default-src \'self\' plus the hosts you need.');
  else ok('security', 'Content-Security-Policy is set');
  if (!header(page, 'x-frame-options') && !/frame-ancestors/i.test(csp ?? '')) add('security', 'WEB005', 'medium', 'Page can be framed by any site', 'Other sites can load it in a hidden frame and trick visitors into clicking (clickjacking).', 'Send X-Frame-Options: DENY, or frame-ancestors \'none\' in the CSP.');
  else ok('security', 'Framing is restricted');
  if (!/nosniff/i.test(header(page, 'x-content-type-options') ?? '')) add('security', 'WEB006', 'low', 'No X-Content-Type-Options: nosniff', 'Browsers may guess a file’s type and run an upload as a script.', 'Send X-Content-Type-Options: nosniff.');
  else ok('security', 'nosniff is set');
  if (!header(page, 'referrer-policy')) add('security', 'WEB007', 'low', 'No Referrer-Policy', 'Full URLs, sometimes with tokens in them, leak to every site you link to.', 'Send Referrer-Policy: strict-origin-when-cross-origin.');
  const powered = header(page, 'x-powered-by');
  const server = header(page, 'server');
  if (powered || (server && /\d/.test(server))) add('security', 'WEB008', 'low', 'Server software and version are announced', 'Version banners tell attackers which known bugs to try.', 'Remove X-Powered-By and the version from the Server header.', [powered && `X-Powered-By: ${powered}`, server && `Server: ${server}`].filter(Boolean).join(' · '));
  const cookies = page.headers['set-cookie'] ?? [];
  const weak = (Array.isArray(cookies) ? cookies : [cookies]).filter((c) => c && (!/;\s*secure/i.test(c) || !/;\s*httponly/i.test(c) || !/;\s*samesite/i.test(c)));
  if (weak.length) add('security', 'WEB009', 'medium', 'Cookies without Secure, HttpOnly or SameSite', 'Such cookies can be read by scripts, sent over http, or ridden from other sites.', 'Set Secure; HttpOnly; SameSite=Lax (or Strict) on session cookies.', weak.map((c) => c.split('=')[0]).join(', '));
  if (final.protocol === 'https:') {
    const mixed = [...html.matchAll(/<(?:script|img|iframe|link|source|video|audio)\b[^>]*\b(?:src|href)\s*=\s*["'](http:\/\/[^"']+)["']/gi)].map((m) => m[1]);
    if (mixed.length) add('security', 'WEB010', 'medium', 'Mixed content: resources loaded over http', 'Browsers block or warn on http resources in an https page, and they can be tampered with.', 'Load every resource over https.', mixed.slice(0, 3).join(', '));
  }

  // ---------------- SEO ----------------
  const robots = robotsRes && looksText(robotsRes) ? parseRobots(robotsRes.body) : null;
  if (!robots) add('seo', 'SEO001', 'high', 'No robots.txt', 'Crawlers look for robots.txt first; without it they guess what to crawl.', 'Serve /robots.txt that allows the public site and names your sitemap. `brico seo --fix` writes one.');
  else ok('seo', 'robots.txt found');
  const hasSitemap = (robots?.sitemaps.length ?? 0) > 0 || (sitemapRes?.status === 200 && /<(urlset|sitemapindex)\b/i.test(sitemapRes.body));
  if (!hasSitemap) add('seo', 'SEO002', 'medium', 'No sitemap', 'A sitemap tells search engines every page exists, including ones nothing links to.', 'Serve /sitemap.xml and name it in robots.txt with a Sitemap: line.');
  else ok('seo', 'Sitemap found');
  const title = tag(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!title) add('seo', 'SEO018', 'high', 'Page has no <title>', 'The title is the blue link in search results.', 'Give every page a unique title of about 50–60 characters.');
  else if (title.length > 70) add('seo', 'SEO018', 'low', 'Title is long', 'Search engines cut titles at about 60 characters.', 'Shorten it to the words people search for.', `${title.length} characters: “${title.slice(0, 80)}…”`);
  else ok('seo', `Title: “${title.slice(0, 60)}”`);
  const desc = metaContent(html, 'name', 'description');
  if (!desc) add('seo', 'SEO019', 'medium', 'Page has no meta description', 'Without one, search engines pick a random snippet from the page.', 'Add <meta name="description"> of about 150 characters that says what the page offers.');
  else ok('seo', 'Meta description set');
  if (metaContent(html, 'name', 'viewport') === undefined) add('seo', 'SEO020', 'medium', 'Page has no viewport meta tag', 'Without it phones render the desktop layout zoomed out, and mobile ranking suffers.', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.');
  if (!/<html\b[^>]*\blang\s*=\s*["'][^"']+["']/i.test(html)) add('seo', 'SEO008', 'medium', '<html> has no lang', 'Search engines and screen readers use it to know the page’s language.', 'Set <html lang="en"> (or the page’s language).');
  else ok('seo', 'Language declared');
  const robotsMeta = metaContent(html, 'name', 'robots') ?? '';
  const xRobots = header(page, 'x-robots-tag') ?? '';
  if (/noindex/i.test(robotsMeta) || /noindex/i.test(xRobots)) add('seo', 'SEO007', 'high', 'Page is set to noindex', 'Search engines are told to leave it out of results.', 'Remove noindex from the robots meta tag or X-Robots-Tag header on public pages.');
  if (metaContent(html, 'property', 'og:title') === undefined || metaContent(html, 'property', 'og:image') === undefined) add('seo', 'SEO021', 'low', 'Missing Open Graph tags', 'Shared links show without a title card or image.', 'Add og:title, og:description and og:image (1200×630).');
  else ok('seo', 'Open Graph tags set');
  if (!linkRel(html, 'canonical')) add('seo', 'SEO022', 'low', 'Page has no canonical URL', 'The same page at several addresses splits its ranking.', 'Add <link rel="canonical" href="…"> with the page’s preferred address.');
  if (!/<h1[\s>]/i.test(html)) add('seo', 'SEO023', 'low', 'Page has no <h1>', 'The main heading tells search engines what the page is about.', 'Give the page one <h1> with its main topic.');
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const noAlt = imgs.filter((i) => !/\balt\s*=/i.test(i));
  if (noAlt.length) add('seo', 'SEO009', 'medium', 'Images without alt text', 'Search engines and screen readers can’t see images; alt text says what they show.', 'Add alt to every image (alt="" for purely decorative ones).', `${noAlt.length} of ${imgs.length} images.`);
  if (!linkRel(html, 'icon') && !linkRel(html, 'shortcut')) {
    const fav = await tryFetch(new URL('/favicon.ico', origin));
    if (!fav || fav.status !== 200) add('seo', 'SEO013', 'low', 'No favicon', 'Search results and tabs show a blank icon.', 'Add a favicon (app/icon.png in Next.js).');
  }

  // ---------------- AEO ----------------
  if (!looksText(llmsRes)) add('aeo', 'SEO003', 'medium', 'No llms.txt for AI agents', 'llms.txt gives AI assistants a short, clean summary of the site and its key pages instead of making them parse HTML.', 'Serve /llms.txt: a title, one paragraph about the site, and links to the pages that matter. `brico seo --fix` writes one from the project.');
  else ok('aeo', 'llms.txt found');
  const jsonLd = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const types = jsonLd.flatMap((j) => {
    try {
      const v = JSON.parse(j);
      const items = Array.isArray(v) ? v : v['@graph'] ?? [v];
      return items.map((x: { '@type'?: string | string[] }) => [x?.['@type']].flat().join('/')).filter(Boolean);
    } catch {
      return ['(invalid JSON)'];
    }
  });
  if (types.length === 0) add('aeo', 'SEO010', 'medium', 'No structured data', 'Structured data (JSON-LD) is how search engines and answer engines know who you are and what a page is: an organization, a product, an article.', 'Add a JSON-LD block with schema.org Organization or WebSite on the home page, and Article/Product on those pages.');
  else if (types.includes('(invalid JSON)')) add('aeo', 'SEO010', 'medium', 'Structured data is not valid JSON', 'Broken JSON-LD is ignored entirely.', 'Fix the JSON in the application/ld+json block.');
  else ok('aeo', `Structured data: ${[...new Set(types)].slice(0, 4).join(', ')}`);
  if (robots) {
    const named = AI_BOTS.filter((b) => robots.groups.some((g) => g.agents.includes(b.toLowerCase())));
    const blocked = AI_BOTS.filter((b) => robots.groups.some((g) => g.agents.includes(b.toLowerCase()) && g.disallowAll));
    const allBlocked = robots.groups.some((g) => g.agents.includes('*') && g.disallowAll);
    if (allBlocked) add('aeo', 'SEO011', 'high', 'robots.txt blocks every crawler', 'Search engines and AI agents are told to stay away from the whole site.', 'Allow the public site: User-agent: * with Allow: / and disallow only private paths.');
    else if (named.length === 0) add('aeo', 'SEO011', 'low', 'robots doesn’t say what AI agents may do', 'AI crawlers each have their own name; without rules for them the decision is left to defaults that keep changing.', `Add explicit groups for the agents you want (${AI_BOTS.slice(0, 4).join(', ')}…), allowing or disallowing on purpose.`);
    else ok('aeo', `robots.txt names ${named.length} AI agent${named.length === 1 ? '' : 's'}`);
    if (blocked.length) add('aeo', 'SEO011', 'info', 'Some AI agents are blocked', 'Blocked agents won’t cite or answer from this site. That may be what you want.', 'Keep it if it’s deliberate; otherwise allow them.', blocked.join(', '));
  }

  // ---------------- accessibility ----------------
  const a11y = checkAccessibility(html);
  findings.accessibility.push(...a11y.findings);
  passed.accessibility.push(...a11y.passed);

  const areas = {} as SiteReport['areas'];
  for (const a of AREAS) {
    const c = counts(findings[a]);
    areas[a] = { score: score(c), counts: c, findings: findings[a] };
  }
  return {
    input,
    url: target.toString(),
    finalUrl: page.url,
    checkedAt: new Date().toISOString(),
    status: page.status,
    responseMs: page.ms,
    redirects: page.redirects,
    tls: tlsInfo,
    areas,
    passed,
  };
}
