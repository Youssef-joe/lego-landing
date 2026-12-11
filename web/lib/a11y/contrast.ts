/**
 * WCAG 2.2 colour contrast (1.4.3, 1.4.6, 1.4.11). Pure and client-safe:
 * the contrast checker page, the MCP tool and tests all use it.
 */

export type RGB = { r: number; g: number; b: number; a: number };

const NAMED: Record<string, string> = {
  black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', gray: '#808080', grey: '#808080',
  silver: '#c0c0c0', navy: '#000080', yellow: '#ffff00', orange: '#ffa500', purple: '#800080', teal: '#008080', maroon: '#800000',
};

/** Parses #rgb, #rgba, #rrggbb, #rrggbbaa, rgb()/rgba() and a few colour names. */
export function parseColor(input: string): RGB | null {
  let s = input.trim().toLowerCase();
  if (NAMED[s]) s = NAMED[s];
  let m = s.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const [r, g, b] = [m[1], m[2], m[3]].map(Number);
    if ([r, g, b].some((v) => v > 255)) return null;
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
    return { r, g, b, a: Math.min(1, Math.max(0, a)) };
  }
  return null;
}

export const toHex = (c: RGB) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** A semi-transparent foreground painted over an opaque background, rounded to whole channels as browsers do. */
export function blend(fg: RGB, bg: RGB): RGB {
  const mix = (f: number, b: number) => Math.round(f * fg.a + b * (1 - fg.a));
  return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b), a: 1 };
}

function channel(v: number) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(c: RGB) {
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

/** Contrast ratio 1–21, as WCAG defines it. */
export function ratio(fg: RGB, bg: RGB) {
  const f = luminance(fg.a < 1 ? blend(fg, bg) : fg);
  const b = luminance(bg);
  const [hi, lo] = f > b ? [f, b] : [b, f];
  return (hi + 0.05) / (lo + 0.05);
}

export type ContrastResult = {
  ratio: number;
  /** 1.4.3 AA: 4.5 normal text, 3 large text (24px, or 18.66px bold). */
  aaNormal: boolean;
  aaLarge: boolean;
  /** 1.4.6 AAA: 7 normal, 4.5 large. */
  aaaNormal: boolean;
  aaaLarge: boolean;
  /** 1.4.11: icons, borders of inputs and focus rings need 3. */
  uiComponents: boolean;
};

export function contrast(fg: RGB, bg: RGB): ContrastResult {
  const r = ratio(fg, bg);
  // WCAG says no rounding up: 4.499 fails 4.5.
  return { ratio: Math.floor(r * 100) / 100, aaNormal: r >= 4.5, aaLarge: r >= 3, aaaNormal: r >= 7, aaaLarge: r >= 4.5, uiComponents: r >= 3 };
}

/**
 * The closest colour to `fg` (same hue, darker or lighter) that reaches
 * `target` against `bg`, or null if even black/white can't.
 */
export function suggest(fg: RGB, bg: RGB, target = 4.5): RGB | null {
  if (ratio(fg, bg) >= target) return { ...fg, a: 1 };
  const towards = (end: number) => {
    let lo = 0;
    let hi = 1;
    let best: RGB | null = null;
    for (let i = 0; i < 24; i++) {
      const t = (lo + hi) / 2;
      const c = { r: fg.r + (end - fg.r) * t, g: fg.g + (end - fg.g) * t, b: fg.b + (end - fg.b) * t, a: 1 };
      const rounded = { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b), a: 1 };
      if (ratio(rounded, bg) >= target) {
        best = rounded;
        hi = t;
      } else lo = t;
    }
    return best;
  };
  const options = [towards(0), towards(255)].filter((c): c is RGB => !!c);
  if (!options.length) return null;
  const dist = (c: RGB) => (c.r - fg.r) ** 2 + (c.g - fg.g) ** 2 + (c.b - fg.b) ** 2;
  return options.sort((a, b) => dist(a) - dist(b))[0];
}
