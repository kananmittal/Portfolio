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
  hri: 'human–robot interaction',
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
