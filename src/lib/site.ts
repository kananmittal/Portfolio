/**
 * Small build-time helpers shared by components.
 * Everything here runs at build time (static site) — nothing ships to the browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const BASE = import.meta.env.BASE_URL || '/';

/** Prefix an internal path with the deploy base ("/" or "/portfolio/"). */
export function withBase(p: string): string {
  if (!p) return p;
  if (/^(https?:|mailto:|tel:|#|data:)/.test(p)) return p;
  const base = BASE.endsWith('/') ? BASE : `${BASE}/`;
  return base + p.replace(/^\/+/, '');
}

/** Does a file exist under public/? Used so a missing photo never breaks a page. */
export function publicFileExists(rel?: string | null): boolean {
  if (!rel) return false;
  const clean = rel.replace(/^\/+/, '');
  const full = path.join(PUBLIC_DIR, clean);
  if (!full.startsWith(PUBLIC_DIR)) return false; // no path traversal
  try {
    return fs.statSync(full).isFile();
  } catch {
    return false;
  }
}

const metaCache = new Map<string, { width: number; height: number } | null>();

/** Intrinsic dimensions of a public image, so the browser can reserve space. */
export async function imageSize(rel: string): Promise<{ width: number; height: number } | null> {
  if (metaCache.has(rel)) return metaCache.get(rel)!;
  let out: { width: number; height: number } | null = null;
  if (publicFileExists(rel)) {
    try {
      const m = await sharp(path.join(PUBLIC_DIR, rel.replace(/^\/+/, ''))).metadata();
      if (m.width && m.height) out = { width: m.width, height: m.height };
    } catch {
      out = null;
    }
  }
  metaCache.set(rel, out);
  return out;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Tiny, safe inline formatter for content strings:
 *   **bold**, *italic*, [label](url)
 * HTML in content is escaped first, so content files can't inject markup.
 */
export function inline(text?: string | null): string {
  if (!text) return '';
  let s = escapeHtml(text.trim());
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
    const safe = /^(https?:|mailto:|#|\/)/.test(url) ? url : '#';
    const href = safe.startsWith('/') ? withBase(safe) : safe;
    const ext = /^https?:/.test(href);
    return `<a href="${href}"${ext ? ' rel="noopener"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
  return s;
}

/** Filter helper: only entries marked public are ever rendered. */
export function isPublic<T extends { data: { visibility?: string } }>(e: T): boolean {
  return (e.data.visibility ?? 'public') === 'public';
}

/** Hostname for display, e.g. "doi.org". */
export function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export const themeNames: Record<string, string> = {
  multimodal: 'multimodal AI',
  affective: 'affective computing',
  hri: 'human-robot interaction',
  embodied: 'embodied intelligence',
  trustworthy: 'trustworthy AI',
  care: 'care-oriented AI',
  vision: 'computer vision',
};

const orderCache = new Map<string, Map<string, number>>();

/**
 * Astro's file loader doesn't preserve the order entries were written in, so
 * this reads the ids straight from the YAML file. Result: the order on the site
 * is simply the order in the file — move an entry up to move it up the page.
 */
export function fileOrder(contentFile: string): (a: { id: string }, b: { id: string }) => number {
  if (!orderCache.has(contentFile)) {
    const map = new Map<string, number>();
    try {
      const text = fs.readFileSync(path.resolve(process.cwd(), 'src/content', contentFile), 'utf8');
      let i = 0;
      for (const m of text.matchAll(/^- id:\s*["']?([^"'\s#]+)/gm)) map.set(m[1], i++);
    } catch {
      /* fall back to id order */
    }
    orderCache.set(contentFile, map);
  }
  const map = orderCache.get(contentFile)!;
  return (a, b) => (map.get(a.id) ?? 1e6) - (map.get(b.id) ?? 1e6) || a.id.localeCompare(b.id);
}

export const buildDate = new Date();

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
/** 3 -> "Three" (capitalised) or "three". Falls back to digits past twelve. */
export function numberWord(n: number, capital = false): string {
  const w = WORDS[n] ?? String(n);
  return capital ? w : w.toLowerCase();
}

/** Replace {token}s in a content string. Unknown tokens are left as they are. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** A string or a list of strings, always as a list (for handwritten lines). */
export function asLines(v?: string | string[] | null): string[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

const UNDERLINES: Record<string, { box: string; d: string }> = {
  single: { box: '0 0 200 16', d: 'M3 9C50 4 120 12 197 6' },
  double: { box: '0 0 100 16', d: 'M3 9C25 4 55 13 97 6M8 14C40 10 70 12 90 11' },
};

/**
 * The pen underlines the first *italic* phrase of a rendered string.
 * `beat: false` leaves the timing to a script (the experiment's quote).
 */
export function penMark(
  html: string,
  opts: { beat?: boolean; order?: number; className?: string; d?: number; stroke?: 'single' | 'double' } = {},
): string {
  const { beat = true, order, className = '', d = 480, stroke = 'single' } = opts;
  const u = UNDERLINES[stroke];
  const attrs = [beat ? ' data-beat="ink"' : '', order != null ? ` data-order="${order}"` : ''].join('');
  return html.replace(
    /<em>([\s\S]*?)<\/em>/,
    (_m, inner: string) =>
      `<em class="mk ink ${className}"${attrs}>${inner}<span class="wipe" data-d="${d}" aria-hidden="true"><span><svg viewBox="${u.box}" preserveAspectRatio="none"><path d="${u.d}"/></svg></span></span></em>`,
  );
}

/**
 * Scroll ranges for a pinned chapter with `n` pages. Page i (from 1) slides in
 * during its share of the chapter's scroll, and lands a little before its stop.
 * Returned as CSS percentages for animation-range on a view timeline.
 */
export function pageRange(i: number, n: number): { from: string; to: string } {
  const step = 100 / Math.max(1, n - 1);
  const pad = step * 0.12;
  const from = (i - 1) * step + pad;
  const to = i * step - pad;
  return { from: `${from.toFixed(2)}%`, to: `${to.toFixed(2)}%` };
}

/** Inline style for page i (from 0) of n in a pinned chapter: its own entry range and the next page's. */
export function pageStyle(i: number, n: number): string {
  const a = i > 0 ? pageRange(i, n) : null;
  const b = i < n - 1 ? pageRange(i + 1, n) : null;
  return [a && `--a0:${a.from};--a1:${a.to}`, b && `--b0:${b.from};--b1:${b.to}`].filter(Boolean).join(';');
}
