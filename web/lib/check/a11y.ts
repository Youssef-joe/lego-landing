/**
 * Accessibility checks on a page's HTML, mapped to WCAG 2.2 success criteria.
 *
 * These are the checks that can be decided from markup alone: text
 * alternatives, names for controls and links, language, title, zoom, ARIA
 * misuse, focus order traps, auto-playing media and landmarks. Colour
 * contrast, keyboard operation and focus visibility need a real browser, so
 * they are not claimed here; the report says so instead of passing them.
 *
 * Pure: HTML in, findings out. Rule ids are A11Y001…; severities follow
 * axe-core's impact (critical → high, serious → medium, moderate → low) so a
 * site checker finding weighs the same as a source-scan one.
 */
import { parse, serializeOuter } from 'parse5';
import type { Finding, Severity } from '@/lib/console/types';

type Attr = { name: string; value: string };
type Node = {
  nodeName: string;
  tagName?: string;
  attrs?: Attr[];
  childNodes?: Node[];
  content?: Node; // <template>
  value?: string; // text and comment nodes
  parentNode?: Node | null;
};

export type A11yResult = { findings: Finding[]; passed: string[] };

/** Every role in WAI-ARIA 1.2 plus the DPUB/graphics roles browsers map. */
const ROLES = new Set(
  (
    'alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading img insertion link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem ' +
    'doc-abstract doc-acknowledgments doc-afterword doc-appendix doc-backlink doc-biblioentry doc-bibliography doc-biblioref doc-chapter doc-colophon doc-conclusion doc-cover doc-credit doc-credits doc-dedication doc-endnote doc-endnotes doc-epigraph doc-epilogue doc-errata doc-example doc-footnote doc-foreword doc-glossary doc-glossref doc-index doc-introduction doc-noteref doc-notice doc-pagebreak doc-pagelist doc-part doc-preface doc-prologue doc-pullquote doc-qna doc-subtitle doc-tip doc-toc graphics-document graphics-object graphics-symbol'
  ).split(' '),
);

/** Scripts of overlay widgets that restyle a page in the visitor's browser. */
const OVERLAYS: [RegExp, string][] = [
  [/userway\.org|userway\.js/i, 'UserWay'],
  [/acsbapp\.com|accessibe/i, 'accessiBe'],
  [/audioeye\.com/i, 'AudioEye'],
  [/equalweb\.com|nagich/i, 'EqualWeb'],
  [/maxaccess|accessibility-widget\.com/i, 'an accessibility widget'],
];

const attr = (n: Node, name: string) => n.attrs?.find((a) => a.name === name)?.value;
const has = (n: Node, name: string) => !!n.attrs?.some((a) => a.name === name);
const tagOf = (n: Node) => n.tagName?.toLowerCase() ?? '';
const kids = (n: Node) => (n.tagName === 'template' && n.content ? n.content.childNodes ?? [] : n.childNodes ?? []);

function walk(n: Node, fn: (el: Node) => void) {
  for (const c of kids(n)) {
    if (c.tagName) fn(c);
    walk(c, fn);
  }
}

const hiddenFromAT = (n: Node) => attr(n, 'aria-hidden') === 'true' || has(n, 'hidden') || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attr(n, 'style') ?? '');

function isHiddenDeep(n: Node | null | undefined): boolean {
  for (let p = n; p && p.tagName; p = p.parentNode ?? null) if (hiddenFromAT(p)) return true;
  return false;
}

/** "All 3 images have…" / "The image has…" */
const all = (n: number, one: string, many: string, rest: string) => (n === 1 ? `The ${one} ${rest.replace(/^have\b/, 'has')}` : `All ${n} ${many} ${rest}`);

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Text a screen reader would get from the subtree: text, img alt, svg title, child aria-label. */
function subtreeText(n: Node): string {
  let out = '';
  for (const c of kids(n)) {
    if (c.nodeName === '#text') out += ` ${c.value ?? ''}`;
    if (!c.tagName || hiddenFromAT(c)) continue;
    const t = tagOf(c);
    if (t === 'script' || t === 'style' || t === 'noscript' || t === 'template') continue;
    const label = attr(c, 'aria-label');
    if (label?.trim()) out += ` ${label}`;
    else if (t === 'img' || (t === 'input' && attr(c, 'type') === 'image')) out += ` ${attr(c, 'alt') ?? ''}`;
    else if (t === 'title' && c.parentNode && tagOf(c.parentNode) === 'svg') out += ` ${subtreeText(c)}`;
    else out += ` ${subtreeText(c)}`;
  }
  return clean(out);
}

function byIdIndex(doc: Node) {
  const ids = new Map<string, Node>();
  walk(doc, (el) => {
    const id = attr(el, 'id');
    if (id && !ids.has(id)) ids.set(id, el);
  });
  return ids;
}

/** A simplified accessible-name computation (ARIA labelledby, label, content, title). */
function accessibleName(el: Node, ids: Map<string, Node>, labels: Map<string, Node[]>): string {
  const by = attr(el, 'aria-labelledby');
  if (by) {
    const t = clean(by.split(/\s+/).map((id) => (ids.get(id) ? subtreeText(ids.get(id)!) : '')).join(' '));
    if (t) return t;
  }
  const al = attr(el, 'aria-label');
  if (al?.trim()) return clean(al);
  const t = tagOf(el);
  if (t === 'img' || t === 'area' || (t === 'input' && attr(el, 'type') === 'image')) return clean(attr(el, 'alt') ?? attr(el, 'title') ?? '');
  if (t === 'input' || t === 'select' || t === 'textarea') {
    const type = (attr(el, 'type') ?? '').toLowerCase();
    if (t === 'input' && ['submit', 'reset', 'button'].includes(type)) {
      const v = attr(el, 'value');
      if (v?.trim()) return clean(v);
      if (type !== 'button') return type; // browsers supply "Submit"/"Reset"
    }
    const id = attr(el, 'id');
    const fromFor = id ? (labels.get(id) ?? []).map(subtreeText).join(' ') : '';
    let wrap = '';
    for (let p = el.parentNode; p && p.tagName; p = p.parentNode ?? null) {
      if (tagOf(p) === 'label') {
        wrap = subtreeText(p);
        break;
      }
    }
    const name = clean(`${fromFor} ${wrap}`);
    if (name) return name;
    return clean(attr(el, 'title') ?? '');
  }
  const text = subtreeText(el);
  if (text) return text;
  return clean(attr(el, 'title') ?? '');
}

function isInert(n: Node) {
  for (let p: Node | null | undefined = n; p && p.tagName; p = p.parentNode ?? null) if (has(p, 'inert') || has(p, 'hidden')) return true;
  return false;
}

const FOCUSABLE_TAGS = new Set(['a', 'button', 'input', 'select', 'textarea', 'iframe', 'summary']);
function focusable(el: Node) {
  const t = tagOf(el);
  if (has(el, 'disabled')) return false;
  const ti = attr(el, 'tabindex');
  if (ti !== undefined && Number(ti) < 0) return false;
  if (ti !== undefined) return true;
  if (t === 'a') return has(el, 'href');
  if (t === 'input') return (attr(el, 'type') ?? '').toLowerCase() !== 'hidden';
  return FOCUSABLE_TAGS.has(t) || attr(el, 'contenteditable') === 'true';
}

const snip = (el: Node) => {
  try {
    const s = serializeOuter(el as never).replace(/\s+/g, ' ');
    return s.length > 200 ? `${s.slice(0, 197)}…` : s;
  } catch {
    return `<${tagOf(el)}>`;
  }
};

export function checkAccessibility(html: string): A11yResult {
  const doc = parse(html) as unknown as Node;
  const findings: Finding[] = [];
  const passed: string[] = [];
  const els: Node[] = [];
  walk(doc, (el) => els.push(el));
  const ids = byIdIndex(doc);
  const labels = new Map<string, Node[]>();
  for (const el of els) {
    if (tagOf(el) !== 'label') continue;
    const f = attr(el, 'for');
    if (f) labels.set(f, [...(labels.get(f) ?? []), el]);
  }
  const visible = (el: Node) => !isHiddenDeep(el);

  /** One finding per rule, listing how many elements fail and the first few. */
  const add = (rule: string, severity: Severity, wcag: string, title: string, why: string, fix: string, bad: Node[] | string, total?: number) => {
    const list = typeof bad === 'string' ? [] : bad;
    const message =
      typeof bad === 'string' ? bad : total ? `${list.length} of ${total}.` : `${list.length} element${list.length === 1 ? '' : 's'}.`;
    findings.push({
      key: `site|${rule}|accessibility`,
      rule,
      source: 'a11y',
      category: 'accessibility',
      severity,
      title,
      why: `WCAG ${wcag}. ${why}`,
      fix,
      message,
      snippet: list.length ? list.slice(0, 3).map(snip).join('\n') : undefined,
    });
  };

  const html0 = els.find((e) => tagOf(e) === 'html');
  const body = els.find((e) => tagOf(e) === 'body');

  // A11Y000: the server sent an app shell; everything below sees only that.
  const bodyText = body ? subtreeText(body) : '';
  const scripts = els.filter((e) => tagOf(e) === 'script').length;
  if (bodyText.length < 40 && scripts > 0) {
    add('A11Y000', 'info', '—', 'Page is built in the browser', 'The server sent almost no content, so these checks only saw an empty shell. Screen readers see the page after scripts run.', 'Render the main content on the server (SSR or static) so every visitor and checker gets it.', `${bodyText.length} characters of text in the server HTML.`);
  }

  // A11Y001 images and image-like elements need a text alternative (1.1.1, critical).
  const imgs = els.filter((e) => (tagOf(e) === 'img' || (tagOf(e) === 'input' && attr(e, 'type') === 'image') || (tagOf(e) === 'area' && has(e, 'href'))) && visible(e));
  const noAlt = imgs.filter((e) => attr(e, 'role') !== 'presentation' && attr(e, 'role') !== 'none' && !has(e, 'alt') && !attr(e, 'aria-label')?.trim() && !attr(e, 'aria-labelledby') && !attr(e, 'title')?.trim());
  const roleImg = els.filter((e) => attr(e, 'role') === 'img' && visible(e) && !accessibleName(e, ids, labels));
  if (noAlt.length + roleImg.length) add('A11Y001', 'high', '1.1.1 Non-text Content (A)', 'Images without a text alternative', 'Screen readers announce these as “image” or read the file name, so blind visitors miss what they show.', 'Add alt that says what the image shows or does; use alt="" for purely decorative images.', [...noAlt, ...roleImg], imgs.length + roleImg.length);
  else if (imgs.length) passed.push(all(imgs.length, 'image', 'images', 'have a text alternative'));

  // A11Y002 form fields need a programmatic label (1.3.1, 4.1.2, critical).
  const fields = els.filter((e) => {
    const t = tagOf(e);
    if (t === 'select' || t === 'textarea') return visible(e);
    if (t !== 'input') return false;
    const type = (attr(e, 'type') ?? 'text').toLowerCase();
    return !['hidden', 'submit', 'reset', 'button', 'image'].includes(type) && visible(e);
  });
  const unlabeled = fields.filter((e) => !accessibleName(e, ids, labels));
  if (unlabeled.length) {
    const phOnly = unlabeled.filter((e) => attr(e, 'placeholder')?.trim()).length;
    add('A11Y002', 'high', '1.3.1 Info and Relationships (A), 4.1.2 Name, Role, Value (A)', 'Form fields without a label', 'A screen reader announces “edit text” with no hint of what to type.' + (phOnly ? ' Placeholder text is not a label: it disappears as you type and many readers skip it.' : ''), 'Add <label for="id"> for each field (or wrap the field in <label>); use aria-label only when a visible label is impossible.', unlabeled, fields.length);
  } else if (fields.length) passed.push(all(fields.length, 'form field', 'form fields', 'have labels').replace(/has labels$/, 'has a label'));

  // A11Y003 buttons need a name (4.1.2, critical).
  const buttons = els.filter((e) => (tagOf(e) === 'button' || attr(e, 'role') === 'button' || (tagOf(e) === 'input' && attr(e, 'type') === 'button')) && visible(e));
  const noNameBtn = buttons.filter((e) => !accessibleName(e, ids, labels));
  if (noNameBtn.length) add('A11Y003', 'high', '4.1.2 Name, Role, Value (A)', 'Buttons without a name', 'Icon-only buttons are read as just “button”; nobody using a screen reader or voice control can tell what they do.', 'Give each button visible text, or aria-label="Close menu" (etc.) on icon buttons.', noNameBtn, buttons.length);
  else if (buttons.length) passed.push(all(buttons.length, 'button', 'buttons', 'have names').replace(/has names$/, 'has a name'));

  // A11Y004 links need a name (2.4.4, 4.1.2, serious).
  const links = els.filter((e) => tagOf(e) === 'a' && has(e, 'href') && visible(e));
  const noNameLink = links.filter((e) => !accessibleName(e, ids, labels));
  if (noNameLink.length) add('A11Y004', 'medium', '2.4.4 Link Purpose (A), 4.1.2 Name, Role, Value (A)', 'Links without text', 'Image or icon links with no text are read as the raw URL or just “link”.', 'Put text in the link, alt on its image, or aria-label on icon links.', noNameLink, links.length);
  else if (links.length) passed.push(all(links.length, 'link', 'links', 'have text'));
  const vague = links.filter((e) => /^(click here|here|read more|more|learn more|link)$/i.test(accessibleName(e, ids, labels)));
  if (vague.length >= 3) add('A11Y016', 'info', '2.4.4 Link Purpose (A)', 'Several links say only “read more” or “click here”', 'Screen-reader users often list all links on a page; a list of “read more” tells them nothing.', 'Say where the link goes (“Read more about pricing”), or add the target to aria-label.', vague);

  // A11Y005 page language (3.1.1, serious).
  const lang = html0 ? attr(html0, 'lang')?.trim() : undefined;
  if (!lang) add('A11Y005', 'medium', '3.1.1 Language of Page (A)', '<html> has no lang', 'Screen readers pick a voice and pronunciation from it; without it, text may be read in the wrong accent or language.', 'Set <html lang="en"> (or the page’s language).', 'The <html> element has no lang attribute.');
  else if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(lang)) add('A11Y005', 'medium', '3.1.1 Language of Page (A)', '<html lang> is not a valid language code', 'Screen readers ignore an invalid code.', 'Use a BCP 47 code such as en, en-GB, ar or fr-CA.', `lang="${lang}"`);
  else passed.push(`Language declared (${lang})`);

  // A11Y006 page title (2.4.2, serious).
  const title = els.find((e) => tagOf(e) === 'title');
  if (!title || !subtreeText(title)) add('A11Y006', 'medium', '2.4.2 Page Titled (A)', 'Page has no title', 'The title is the first thing a screen reader announces and how people tell tabs apart.', 'Give every page a <title> that names the page and the site.', 'No <title>, or it is empty.');
  else passed.push('Page has a title');

  // A11Y007 zoom must not be disabled (1.4.4, critical).
  const vp = els.find((e) => tagOf(e) === 'meta' && attr(e, 'name')?.toLowerCase() === 'viewport');
  const vpc = (vp && attr(vp, 'content')) ?? '';
  const maxScale = Number(vpc.match(/maximum-scale\s*=\s*([\d.]+)/i)?.[1] ?? NaN);
  if (/user-scalable\s*=\s*(no|0)/i.test(vpc) || (!Number.isNaN(maxScale) && maxScale < 2)) add('A11Y007', 'high', '1.4.4 Resize Text (AA)', 'Pinch-zoom is turned off', 'People with low vision zoom to read; this viewport stops them on phones.', 'Remove user-scalable=no and maximum-scale from the viewport meta tag.', `viewport: ${vpc}`);
  else if (vp) passed.push('Zoom is allowed');

  // A11Y008 headings (1.3.1, 2.4.6, moderate).
  const heads = els.filter((e) => /^h[1-6]$/.test(tagOf(e)) && visible(e));
  const emptyHeads = heads.filter((e) => !subtreeText(e));
  if (emptyHeads.length) add('A11Y008', 'low', '1.3.1 Info and Relationships (A)', 'Empty headings', 'Screen-reader users jump between headings; an empty one is a dead stop.', 'Remove empty heading tags or put the heading text in them.', emptyHeads);
  if (heads.length && !heads.some((h) => tagOf(h) === 'h1')) add('A11Y009', 'low', '1.3.1 Info and Relationships (A)', 'Page has no <h1>', 'Screen-reader users jump to the h1 to find where the main content starts.', 'Give the page one <h1> with its main topic.', 'No <h1> on the page.');
  const skips: Node[] = [];
  let prev = 0;
  for (const h of heads) {
    const lvl = Number(tagOf(h)[1]);
    if (prev && lvl > prev + 1) skips.push(h);
    prev = lvl;
  }
  if (skips.length) add('A11Y010', 'info', '1.3.1 Info and Relationships (A)', 'Heading levels are skipped', 'Jumping from h2 to h4 makes the outline look like something is missing.', 'Use heading levels in order; style them with CSS instead of picking a level for its size.', skips);
  if (heads.length && !emptyHeads.length && !skips.length && heads.some((h) => tagOf(h) === 'h1')) passed.push('Headings are in order');

  // A11Y011 frames need a title (4.1.2, serious).
  const frames = els.filter((e) => (tagOf(e) === 'iframe' || tagOf(e) === 'frame') && visible(e) && attr(e, 'aria-hidden') !== 'true');
  const noTitle = frames.filter((e) => !accessibleName(e, ids, labels) && !attr(e, 'title')?.trim());
  if (noTitle.length) add('A11Y011', 'medium', '4.1.2 Name, Role, Value (A)', 'Frames without a title', 'Embedded videos, maps and forms are announced as just “frame”.', 'Add title="…" to every iframe (e.g. title="Map of our office").', noTitle, frames.length);

  // A11Y012 positive tabindex breaks focus order (2.4.3, serious).
  const posTab = els.filter((e) => Number(attr(e, 'tabindex') ?? 0) > 0);
  if (posTab.length) add('A11Y012', 'medium', '2.4.3 Focus Order (A)', 'Positive tabindex changes the focus order', 'Keyboard users jump to these elements first, out of reading order.', 'Use tabindex="0" (or none) and order the HTML the way it should be read.', posTab);

  // A11Y013 aria-hidden on something focusable (4.1.2, serious).
  const underAriaHidden = (e: Node) => {
    for (let p: Node | null | undefined = e; p && p.tagName; p = p.parentNode ?? null) if (attr(p, 'aria-hidden') === 'true') return true;
    return false;
  };
  const hf = els.filter((e) => focusable(e) && underAriaHidden(e) && !isInert(e));
  if (hf.length) add('A11Y013', 'medium', '4.1.2 Name, Role, Value (A)', 'Focusable elements hidden from screen readers', 'Keyboard focus lands on something the screen reader says nothing about.', 'Remove aria-hidden, or also take the element out of the tab order (tabindex="-1" or inert).', hf);

  // A11Y014 unknown ARIA roles (4.1.2, critical).
  const badRole = els.filter((e) => {
    const r = attr(e, 'role');
    return r !== undefined && r.trim() !== '' && !r.trim().split(/\s+/).some((x) => ROLES.has(x.toLowerCase()));
  });
  if (badRole.length) add('A11Y014', 'high', '4.1.2 Name, Role, Value (A)', 'Invalid ARIA roles', 'Assistive technology ignores a role it doesn’t know, so the element is announced wrongly.', 'Use a role from WAI-ARIA 1.2, or a native element (button, nav, dialog) instead.', badRole);
  else passed.push('ARIA roles are valid');

  // A11Y015 autoplaying sound (1.4.2, serious).
  const auto = els.filter((e) => (tagOf(e) === 'video' || tagOf(e) === 'audio') && has(e, 'autoplay') && !has(e, 'muted'));
  if (auto.length) add('A11Y015', 'medium', '1.4.2 Audio Control (A)', 'Media plays sound automatically', 'Sound that starts by itself talks over the screen reader.', 'Add muted to autoplaying video, or don’t autoplay; give it controls.', auto);

  // A11Y017 meta refresh (2.2.1, critical).
  const refresh = els.find((e) => tagOf(e) === 'meta' && attr(e, 'http-equiv')?.toLowerCase() === 'refresh');
  const delay = refresh ? Number((attr(refresh, 'content') ?? '').split(/[;,]/)[0]) : 0;
  if (refresh && delay > 0) add('A11Y017', 'high', '2.2.1 Timing Adjustable (A)', 'Page refreshes or redirects on a timer', 'The page changes before slower readers finish, and focus jumps back to the top.', 'Redirect on the server (301/308) instead, or let the visitor choose when to refresh.', [refresh]);

  // A11Y018 landmarks and skip link (2.4.1, moderate).
  const hasMain = els.some((e) => tagOf(e) === 'main' || attr(e, 'role') === 'main');
  const skipLink = els.some((e) => tagOf(e) === 'a' && /^#./.test(attr(e, 'href') ?? '') && /skip|jump|main content|المحتوى/i.test(subtreeText(e)));
  if (!hasMain && bodyText.length >= 40) add('A11Y018', 'low', '2.4.1 Bypass Blocks (A), 1.3.1 Info and Relationships (A)', 'No <main> landmark', 'Screen-reader users jump straight to the main landmark to skip the header and menus.', 'Wrap the page’s main content in <main> (one per page).', 'No <main> element or role="main".');
  else if (hasMain) passed.push(`Main landmark present${skipLink ? ', with a skip link' : ''}`);

  // A11Y019 duplicate ids that labels and ARIA point at (4.1.2).
  const idCount = new Map<string, number>();
  walk(doc, (el) => {
    const id = attr(el, 'id');
    if (id) idCount.set(id, (idCount.get(id) ?? 0) + 1);
  });
  const referenced = new Set<string>();
  for (const el of els) {
    for (const a of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) for (const id of (attr(el, a) ?? '').split(/\s+/).filter(Boolean)) referenced.add(id);
  }
  const dup = [...referenced].filter((id) => (idCount.get(id) ?? 0) > 1);
  if (dup.length) add('A11Y019', 'medium', '4.1.2 Name, Role, Value (A)', 'Labels point at duplicate ids', 'A label or ARIA reference to an id used twice attaches to the wrong element.', 'Make each id unique on the page.', `Duplicate ids: ${dup.slice(0, 5).join(', ')}`);

  // A11Y020 overlay widgets: worth knowing, not a fix.
  const srcs = els.filter((e) => tagOf(e) === 'script').map((e) => `${attr(e, 'src') ?? ''} ${subtreeText(e).slice(0, 400)}`);
  const overlay = OVERLAYS.find(([re]) => srcs.some((s) => re.test(s)));
  if (overlay) add('A11Y020', 'info', '—', `Accessibility overlay installed (${overlay[1]})`, 'An overlay restyles the page in the visitor’s browser after it loads. It does not change the HTML that screen readers and these checks read, so the issues listed here are still there for most disabled visitors.', 'Fix the issues in the page’s source; keep the overlay only as an extra if you like.', `Script from ${overlay[1]} found.`);

  return { findings, passed };
}

export { A11Y_LIMITS } from './limits';
