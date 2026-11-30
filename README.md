# Kanan Mittal: research notebook

The personal academic site of Kanan Mittal: a research notebook that moves one stop at a
time, with a pen that writes each stop's notes as you arrive.

**Hello → Experiment → What I work on → Things I've built → Where the work happens →
Papers → The next chapter → Where I'd like to go → The story → The people → Say hello.**

Papers, projects and story pages are pinned chapters: the view stays put and each scroll
brings in the next page. On phones, with reduced motion, or in browsers without
scroll-driven animations, the same content reads top to bottom with everything written.
`data-snap` on `<html>` in `src/layouts/Base.astro` sets how firmly the page moves stop to
stop: `mandatory` (default), `proximity` or `off`. Phones always use `proximity`, because
most phone stops are taller than the screen.

It is a static site (Astro + TypeScript, no backend, no database, no paid services, no
trackers) built for GitHub Pages. Everything the site *says* lives in plain YAML and
Markdown files, so updating it never means touching a component.

---

## Contents

- [Run it locally](#run-it-locally)
- [Where everything lives](#where-everything-lives)
- [Updating content](#updating-content) — papers, projects, story, people, courses, CV
- [Photos, sketches and documents](#photos-sketches-and-documents)
- [Deploying to GitHub Pages](#deploying-to-github-pages)
- [Search and link previews](#search-and-link-previews)
- [Checks](#checks)
- [Privacy rules for this repository](#privacy-rules-for-this-repository)
- [Digital Kanan](#digital-kanan)

---

## Run it locally

Needs **Node 22.12 or newer** (`node --version`).

```bash
npm install
npm run dev        # http://localhost:4321 — live-reloads as you edit content
npm run build      # builds the static site into dist/
npm run verify     # checks the build: links, anchors, images, privacy, secrets
npm run preview    # serves dist/ locally, exactly as it will be deployed
npm test           # type-check + build + verify, all in one
```

> **Astro version note.** Astro is pinned to `~7.3.8` because this machine runs Node 22.16,
> and Astro 7.4+ needs Node ≥ 22.23.4. `npm audit` reports one moderate advisory for this
> range; neither part of it affects this site (it concerns dynamic tag names built from
> untrusted input and the `@astrojs/node` server adapter — this is a static build of authored
> content). Once Node is upgraded, `npm install astro@latest` clears it.

> Astro sends anonymous usage telemetry by default. To turn it off on your machine:
> `npx astro telemetry disable`. (It's already disabled in CI.)

---

## Where everything lives

```
src/content/              ← EVERYTHING THE SITE SAYS. Edit these.
  profile.yaml            name, intro, links, portrait, the note beside the photo
  journey.yaml            the page's own words: headings, the handwritten lines that lead
                          from stop to stop, margin notes, the experiment, button labels
  publications.yaml       papers (DOI, abstract, note, handwritten scribble, headline stats)
  projects.yaml           research code, systems, community work (summary + "Read more")
  experience.yaml         Rootstock and its products, research collaboration, Rotaract, theatre
  interests.yaml          the six cards on "What I work on"
  toolbox.yaml            tools "explored" and "developing" (the "used" list is automatic)
  courses.yaml            coursework, grouped by area
  directions.yaml         open questions, directions, invitations (The next chapter, Say hello)
  people.yaml             mentors, co-authors, communities (The People)
  documents.yaml          CV and other public files
  reading.yaml            reading archive (hidden until it has a public entry)
  story/*.md              The Story — one Markdown file per moment

public/images/            photos & scans (see public/images/README.md)
public/documents/         public PDFs: CV, posters, accepted manuscripts

src/components/           the design — you shouldn't need to touch these to update content
src/content.config.ts     the schema: which fields exist, which are required
scripts/verify-build.mjs  post-build checks (run in CI before every deploy)

docs/identity-and-voice.md   who Kanan is, bios, and the writing voice — read before writing copy
persona/                     the future Digital Kanan specification (not live, not deployed)
private/                     fact audit & working notes — gitignored, never committed or deployed
```

---

## Updating content

### Rules that apply everywhere

- **`visibility: public`** shows an entry. **`visibility: draft`** keeps it in the file but
  never renders it. Use drafts for things you haven't confirmed yet.
- **Order on the page = order in the file.** Move an entry up to move it up the page.
  (Publications are the exception: they sort newest-first by `date`.)
- **Inline formatting** in text fields: `*italic*`, `**bold**`, `[label](https://…)`.
  HTML is escaped, so nothing in a content file can break the page.
- **The pen underlines the first `*italic*` phrase** in the hello intro, the ledes in
  `journey.yaml`, the experiment quote and Rootstock's `reflection`.
- **Handwritten text is a list, one item per line** (`marginNote`, `scribble`, notes and
  scraps in `journey.yaml`). The pen writes one line at a time and never wraps a line on a
  computer, so keep each line short.
- **Copy rules:** British English, no em or en dashes in visible text, no labels above
  headings. Published abstracts and official course titles stay as published.
- **`verification`** (`verified` / `user-provided` / `aspirational`) is never shown on the
  site. It's there so future edits stay honest — see `private/fact-audit.md`.
- **The repository may be public.** A `draft` entry is hidden from the *site*, not from
  anyone reading the source. Never put anything confidential in `src/content/`, even as a draft.

### Add a paper

Copy an entry in `src/content/publications.yaml`:

```yaml
- id: short-unique-slug
  title: "Exact title from the publisher"
  authors: [First Author, Kanan Mittal, Third Author]
  me: 1                       # 0-based position of Kanan in `authors`
  venue: Full venue name
  venueShort: IEEE XYZ 2027
  kind: conference            # journal | conference | preprint | chapter | in-review | in-preparation
  status: published           # published | accepted | under-review | in-preparation
  year: 2027
  date: "2027-03-01"          # used for ordering
  doi: 10.1109/...
  code: https://github.com/kananmittal/...      # only if the repo really is this paper's code
  abstract: >-
    Paste the published abstract.
  note: >-
    One or two first-person lines: why this paper matters to you.
  scribble:                   # the short handwritten note on the card, one line each
    - "Real speech is messy."
  stats:                      # optional headline numbers from the abstract
    - { value: "71.76%", label: accuracy }
  visibility: public
  verification: verified
```

**Papers under review** (e.g. the SPIN submission, already in the file as a draft): set
`kind: in-review`, `status: under-review`, fill in the title, and flip `visibility: public`
when you're happy to say it publicly. The site labels it "under review" — never "published".

**Citation counts** are deliberately not stored. The site links to Google Scholar instead,
where they stay current.

### Add a project

Copy an entry in `src/content/projects.yaml`. Two things to know:

- `group:` — `research`, `systems` or `community` decides which shelf it goes on.
- `stack:` — list **only tools that are actually in the project's code**. The "Toolbox,
  sorted by evidence" section is generated from these lists, so it can never claim more
  than the code shows.

`summary` is the one or two lines on the page; `body` opens in the "Read more" sheet.
`paper: <publication id>` adds a "Paper" link.

### Add a story moment

Create `src/content/story/09-something.md`:

```markdown
---
order: 9                    # position in The Story (it's deliberately not chronological)
marker: second year         # handwritten in the page's corner: "now", "much earlier", "2025"
title: A short title
visibility: public
---

Write it in first person. Short paragraphs. Only things that actually happened.
```

Each story page gets its own screen, so keep a page to about 200 words. The "For the
record" page at the end is built from the `leadership` and `community` entries in
`experience.yaml`.

The NCC Air Wing moment (`08-ncc.md`) is already there as a draft — fill it in and publish.

### Add a person

`src/content/people.yaml`. Groups: `mentor` (gets a card on its own stop), `coauthor`,
`research-community`, `community`, `teacher`, `friend`. **Ask people before naming them**,
use only public professional information, and never write a quote they didn't give you.

### Coursework

`src/content/courses.yaml`. As you confirm each course against the official IGDTUW scheme
or your transcript, add `semester`, `credits`, and `syllabus` (official URL). Never add marks,
roll numbers or transcripts.

### CV and other documents

1. Put the PDF in `public/documents/` — e.g. `public/documents/kanan-mittal-cv.pdf`.
2. The CV entry already exists in `src/content/documents.yaml`; it appears automatically once
   the file is there (beside the links on the last stop). To also show a "CV" button on
   the first stop, set `cv: documents/kanan-mittal-cv.pdf` in `profile.yaml`.

Missing files are skipped silently — a typo never shows a broken link.

### Email

`profile.yaml → email:` is blank on purpose. Add a public address only if you want it
scraped by every bot on the internet; otherwise LinkedIn is the contact route.

---

## Photos, sketches and documents

| Folder | What goes there |
|---|---|
| `public/images/profile/` | Portrait. `portrait.jpg` is the current one (from the public MUSIC4D site). Replace the file, keep the name — or change `portrait.src` in `profile.yaml`. |
| `public/images/story/` | Photos for story moments (theatre, Rotaract, drawings, pottery…). |
| `public/images/research/` | Figures, posters, diagrams from papers. |
| `public/images/projects/` | Screenshots / photos for project cards (`image:` in `projects.yaml`). |
| `public/images/people/` | Photos of people — **only with their permission**. |
| `public/images/sketches/` | Scans of your own drawings. |
| `public/documents/` | Public PDFs only (see the rules in `public/documents/README.md`). |

**Sizes:** keep photos around 1200–1600px on the long edge and under ~400 KB (JPEG quality
~80 or WebP). The site reads each image's dimensions at build time so nothing jumps while
loading, and lazy-loads everything below the first screen.

**Missing photos never break the page.** A portrait whose file doesn't exist is simply
left out. Story pages and project rows don't show photos in this design.

---

## Deploying to GitHub Pages

The workflow is ready at `.github/workflows/deploy.yml`. It builds, runs `npm run verify`
(a failure blocks the deploy), and publishes `dist/`. The base path is detected
automatically, so the same setup works for either repository name:

| Repository name | Site address | Base path |
|---|---|---|
| `kananmittal.github.io` | `https://kananmittal.github.io/` | `/` |
| `portfolio` (or anything else) | `https://kananmittal.github.io/portfolio/` | `/portfolio` |

**This site:** repository [`kananmittal/kananmittal.github.io`](https://github.com/kananmittal/kananmittal.github.io),
published at **https://kananmittal.github.io/** (Pages source: GitHub Actions). It lived at
`/Portfolio/` until 2026-11-30; `public/Portfolio/index.html` and the 404 page send old links
to the new address, keeping any `#section` in the link.

**Setting it up again from scratch** (e.g. on a new machine or a new repo):

```bash
git remote add origin https://github.com/kananmittal/kananmittal.github.io.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions.**
Re-run the workflow from the Actions tab if the first run happened before Pages was on.

> Commits use the GitHub no-reply address (`…+kananmittal@users.noreply.github.com`, set in
> this repo's local git config) so a personal email never appears in the public history.

**After that:** edit content, commit, push. The site updates itself in about a minute.

**Custom domain** (optional, later): add it under Settings → Pages, then set
`SITE_URL` in the workflow to `https://your-domain` and `BASE_PATH` to `/`.

---

## Search and link previews

What's built in:

| Piece | Where |
|---|---|
| Title + description (name first, ≤60 / ≤160 chars) | `profile.yaml → seo` |
| Canonical URL, `robots` meta, author | `src/layouts/Base.astro` |
| Link-preview card (LinkedIn, WhatsApp, Slack, X): 1200×630 | `public/images/og/kanan-mittal.png`, set in `profile.yaml → seo.image` |
| Structured data: `ProfilePage` → `Person` (with `sameAs` profiles, IGDTUW, interests) + each published paper as `ScholarlyArticle` | `src/pages/index.astro` |
| `sitemap.xml` (with the portrait) and `robots.txt` | `src/pages/sitemap.xml.ts`, `src/pages/robots.txt.ts` |
| Icons for tabs, search results, phones' home screens | `public/favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192/512.png`, `site.webmanifest` |
| `rel="me"` on the GitHub / Scholar / LinkedIn buttons | `Hello.astro`, `Close.astro` |

`npm run verify` fails the deploy if a page loses its title, description, canonical URL or
preview image, if the structured data isn't valid JSON, or if the sitemap/robots go missing.

**One-time setup (needs Kanan's own logins):**

1. **Google Search Console** → Add property → *URL prefix* → `https://kananmittal.github.io/`
   → verify with **HTML tag**. Paste only the `content="…"` token into
   `profile.yaml → seo.googleVerification`, push, then press *Verify*.
   Then *Sitemaps* → submit `sitemap.xml`, and *URL inspection* → *Request indexing*.
2. **Bing Webmaster Tools** → *Import from Google Search Console* (covers Bing, DuckDuckGo
   and Yahoo). Or use its meta-tag method with `seo.bingVerification`.
3. Point every profile at the site: LinkedIn (Contact info → Website, and Featured),
   Google Scholar (Edit → Homepage), GitHub (profile Website + README).

**If the photo, role or university changes:** update `seo` in `profile.yaml` and regenerate
the preview card (1200×630) so link previews don't go stale.

---

## Checks

| Check | How |
|---|---|
| Types & content schema | `npm run check` |
| Build | `npm run build` |
| Links, anchors, images, heading order, `lang` | `npm run verify` |
| Search: title, description, canonical, preview image, JSON-LD, sitemap, robots | `npm run verify` |
| Privacy: no `private/` files, no restricted product names, no emails/phone numbers | `npm run verify` |
| Secrets: API keys, tokens, private keys | `npm run verify` |
| Clichés the brief rules out ("passionate", "cutting-edge"…) | `npm run verify` (warnings) |
| Accessibility | axe-core (WCAG 2.1 AA): last run before the November 2026 notebook redesign; run it again |
| Responsiveness | Every stop stepped through at 1440×900 and 390×844: no horizontal scroll, desktop stops fit one screen |

The site respects `prefers-reduced-motion` (everything already written, no pinning, no
smooth scroll), works without JavaScript (all text visible), has a skip link, visible focus
states, and keeps all text at WCAG AA contrast. Motion uses only `transform` and `opacity`,
and nothing runs per frame or on scroll events.

---

## Privacy rules for this repository

- `private/` is gitignored and never deployed. The fact audit lives there.
- No transcripts, roll numbers, private emails, phone numbers, passwords or tokens — anywhere.
- Rootstock products appear at **product level only** (what it does, the problem, the
  stack), framed as team work at Rootstock — no internal architecture, metrics, repo names,
  infrastructure or client data. **Clients are never named.** `npm run verify` blocks known
  client names (stored as hashes; add more locally in `private/restricted-terms.txt`).
- No private conversations, and no quotes or endorsements anyone didn't give.
- `npm run verify` enforces the mechanical parts of this before every deploy.

---

## Digital Kanan

`persona/` holds the specification for a future conversational version of Kanan — how it
speaks, what it knows, where its boundaries are, and how visitor data must be handled.
**It is a design document, not a working system**: nothing on the site is connected to an
AI API, and the site says so plainly (The Next Chapter: "Build a digital me"). See `persona/README.md`.
