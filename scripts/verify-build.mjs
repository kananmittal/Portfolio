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
const htmlFiles = files.filter((f) => f.endsWith('.html'));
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
// Confidential names must never appear publicly — but listing them here in plain text
// would itself leak them, since this script is committed. So they're stored as SHA-256
// hashes of the lower-cased word. Extra terms can go in private/restricted-terms.txt
// (one per line; gitignored, local only).
const restrictedHashes = new Set([
  '0368a6dd11599876f993a3c1ab77b1354de945fb39a75d57a8e8b7f89fd5543a',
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
  const words = new Set(text.toLowerCase().match(/[a-z0-9][a-z0-9-]{2,}/g) ?? []);
  for (const w of words) if (restrictedHashes.has(sha(w))) return true;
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

// ── report ──────────────────────────────────────────────────────────────────
console.log(`verify: ${htmlFiles.length} pages, ${files.length} files checked (base ${BASE})`);
for (const w of warnings) console.log(`  warn  ${w}`);
for (const e of errors) console.log(`  FAIL  ${e}`);
if (errors.length) {
  console.log(`\n${errors.length} problem(s). Fix before deploying.`);
  process.exit(1);
}
console.log('  ok    links, anchors, images, headings, privacy and secret checks all passed.');
