#!/usr/bin/env node
/**
 * Post-build checks. Run with `npm run verify` after `npm run build`.
 * Runs in CI before anything is deployed; a failure blocks the deploy.
 *
 *  1. every internal link and #anchor resolves
 *  2. every <img> has an alt attribute and its file exists
 *  3. nothing from private/ or other restricted material ended up in dist/
 *  4. no secret-looking strings (API keys, tokens, private keys)
 *  5. none of the generic portfolio clichés the brief rules out
 *  6. search basics: title, description, canonical, og:image, valid JSON-LD, sitemap, robots
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const BASE = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const errors = [];
const warnings = [];

if (!fs.existsSync(DIST)) {
  console.error('dist/ not found — run `npm run build` first.');
  process.exit(1);
}

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
const files = walk(DIST);
// Search-engine ownership files (e.g. Google's googleXXXX.html) aren't pages: one line, no markup.
const isVerificationFile = (f) => /^(google[0-9a-f]+|BingSiteAuth)\.(html|xml)$/.test(path.basename(f));
const htmlFiles = files.filter((f) => f.endsWith('.html') && !isVerificationFile(f));
const rel = (f) => path.relative(DIST, f);

// ── 1 & 2: links, anchors, images ────────────────────────────────────────────
const idsByPage = new Map();
for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  idsByPage.set(f, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
}

function resolveInternal(href) {
  let p = href.split('#')[0].split('?')[0];
  if (!p.startsWith(BASE)) return { ok: false, why: `not under base ${BASE}` };
  p = p.slice(BASE.length);
  const candidates = [p, path.join(p, 'index.html'), `${p}.html`].map((c) => path.join(DIST, decodeURIComponent(c)));
  const hit = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
  return hit ? { ok: true, file: hit } : { ok: false, why: 'file not found' };
}

for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  const ids = idsByPage.get(f);

  for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)) {
    if (!href) errors.push(`${rel(f)}: empty href`);
    else if (href.startsWith('#')) {
      if (href.length > 1 && !ids.has(href.slice(1))) errors.push(`${rel(f)}: anchor ${href} has no target`);
    } else if (href.startsWith('/')) {
      const r = resolveInternal(href);
      if (!r.ok) errors.push(`${rel(f)}: broken link ${href} (${r.why})`);
      const hash = href.split('#')[1];
      if (r.ok && hash && r.file.endsWith('.html') && !idsByPage.get(r.file)?.has(hash))
        errors.push(`${rel(f)}: ${href} — anchor not found`);
    } else if (/^(https?:|mailto:)/.test(href)) {
      // external: checked separately (network) — see README
    } else {
      warnings.push(`${rel(f)}: relative link "${href}"`);
    }
  }

  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="/.test(tag)) errors.push(`${rel(f)}: <img> without alt: ${tag.slice(0, 90)}`);
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1];
    if (src && src.startsWith('/') && !resolveInternal(src).ok) errors.push(`${rel(f)}: missing image ${src}`);
  }
  for (const [, src] of html.matchAll(/<(?:script|link)\b[^>]*\s(?:src|href)="(\/[^"]+)"/g)) {
    if (!resolveInternal(src).ok) errors.push(`${rel(f)}: missing asset ${src}`);
  }

  // one h1 per page, and headings don't skip levels going down
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
  if (levels.filter((l) => l === 1).length !== 1) errors.push(`${rel(f)}: expected exactly one <h1>`);
  for (let i = 1; i < levels.length; i++)
    if (levels[i] > levels[i - 1] + 1) {
      errors.push(`${rel(f)}: heading jumps from h${levels[i - 1]} to h${levels[i]}`);
      break;
    }
  if (!/<html[^>]*\slang="/.test(html)) errors.push(`${rel(f)}: <html> missing lang`);
}

// ── 3 & 4: privacy and secrets ──────────────────────────────────────────────
const restrictedPaths = files.filter((f) => /(^|\/)(private|persona|docs)\//.test(rel(f)) || /fact-audit/i.test(f));
for (const f of restrictedPaths) errors.push(`restricted file shipped: ${rel(f)}`);

const textFiles = files.filter((f) => /\.(html|js|css|json|txt|xml|svg|md|webmanifest)$/.test(f));
// Confidential names (e.g. clients who haven't agreed to be named) must never appear publicly — but listing them here in plain text
// would itself leak them, since this script is committed. So they're stored as SHA-256
// hashes of the lower-cased word. Extra terms can go in private/restricted-terms.txt
// (one per line; gitignored, local only).
const restrictedHashes = new Set([
  '8259a19a11477954e6466041ed56f086e12aee8c2bdfc810fadd72394af2cd07',
  'ee9a6dae8ddf882691b7ee011c3f44562f164adaf1fb4d501ebfd5a09dd530cc',
  'e5b293e56723181c62414caaeea1c8e28b357e0d8611a31f398fddded9988f9b',
]);
const localTerms = (() => {
  try {
    return fs
      .readFileSync(path.resolve('private/restricted-terms.txt'), 'utf8')
      .split('\n')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
  } catch {
    return [];
  }
})();
const sha = (w) => crypto.createHash('sha256').update(w).digest('hex');
function restrictedHit(text) {
  const list = text.toLowerCase().match(/[a-z0-9][a-z0-9-]{2,}/g) ?? [];
  const grams = new Set(list);
  for (let i = 0; i < list.length - 1; i++) grams.add(`${list[i]} ${list[i + 1]}`); // two-word names
  for (const w of grams) if (restrictedHashes.has(sha(w))) return true;
  const lower = text.toLowerCase();
  return localTerms.some((t) => lower.includes(t));
}

const forbidden = [
  // secret-looking strings
  [/\bgsk_[A-Za-z0-9]{20,}/, 'Groq API key'],
  [/\bsk-[A-Za-z0-9_-]{20,}/, 'OpenAI-style API key'],
  [/\bghp_[A-Za-z0-9]{20,}/, 'GitHub token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\bAIza[0-9A-Za-z_-]{30,}/, 'Google API key'],
  // personal identifiers
  [/rootstocktechnology\.rnd@|rootstocktechai@/i, 'private email address'],
  [/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/, 'Indian mobile number'],
];
for (const f of textFiles) {
  const t = fs.readFileSync(f, 'utf8');
  if (restrictedHit(t)) errors.push(`${rel(f)}: contains a restricted (confidential) term`);
  for (const [re, what] of forbidden) if (re.test(t)) errors.push(`${rel(f)}: contains ${what}`);
}

// ── 5: voice ────────────────────────────────────────────────────────────────
const cliches = [
  /passionate (ai )?enthusiast/i,
  /results-driven/i,
  /leverag(e|ing) cutting-edge/i,
  /cutting-edge/i,
  /thought leader/i,
  /visionary/i,
  /trailblazer/i,
  /revolutionis(e|ing) the world/i,
  /highly motivated individual/i,
  /proven track record/i,
  /state-of-the-art/i,
];
for (const f of htmlFiles) {
  const text = fs
    .readFileSync(f, 'utf8')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<[^>]+>/g, ' ');
  for (const re of cliches) if (re.test(text)) warnings.push(`${rel(f)}: cliché "${text.match(re)[0]}" — rewrite it`);
}

// ── 6: search and link previews ─────────────────────────────────────────────
// Every indexable page needs a title, a description and a canonical URL; structured data
// must be valid JSON; the preview image and the sitemap must exist.
const attr = (html, re) => html.match(re)?.[1];
for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  if (/<meta name="robots" content="noindex/.test(html)) continue;
  const title = attr(html, /<title>([^<]*)<\/title>/);
  if (!title) errors.push(`${rel(f)}: missing <title>`);
  else if (title.length > 65) warnings.push(`${rel(f)}: title is ${title.length} chars (search results cut at ~60)`);
  const desc = attr(html, /<meta name="description" content="([^"]*)"/);
  if (!desc) errors.push(`${rel(f)}: missing meta description`);
  else if (desc.length > 165) warnings.push(`${rel(f)}: description is ${desc.length} chars (cut at ~160)`);
  if (!/<link rel="canonical" href="https?:\/\//.test(html)) errors.push(`${rel(f)}: missing absolute canonical URL`);
  const og = attr(html, /<meta property="og:image" content="([^"]+)"/);
  if (!og) errors.push(`${rel(f)}: missing og:image (link previews)`);
  else if (!resolveInternal(new URL(og).pathname).ok) errors.push(`${rel(f)}: og:image ${og} not in build`);
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(json);
    } catch {
      errors.push(`${rel(f)}: structured data is not valid JSON`);
    }
  }
}
const sitemap = path.join(DIST, 'sitemap.xml');
if (!fs.existsSync(sitemap)) errors.push('sitemap.xml missing');
else if (!/<loc>https?:\/\/[^<]+<\/loc>/.test(fs.readFileSync(sitemap, 'utf8'))) errors.push('sitemap.xml has no absolute <loc>');
const robots = path.join(DIST, 'robots.txt');
if (!fs.existsSync(robots) || !/^Sitemap: https?:\/\//m.test(fs.readFileSync(robots, 'utf8'))) errors.push('robots.txt missing or has no Sitemap line');

// ── report ──────────────────────────────────────────────────────────────────
console.log(`verify: ${htmlFiles.length} pages, ${files.length} files checked (base ${BASE})`);
for (const w of warnings) console.log(`  warn  ${w}`);
for (const e of errors) console.log(`  FAIL  ${e}`);
if (errors.length) {
  console.log(`\n${errors.length} problem(s). Fix before deploying.`);
  process.exit(1);
}
console.log('  ok    links, anchors, images, headings, search, privacy and secret checks all passed.');
