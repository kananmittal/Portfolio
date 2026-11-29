/**
 * Content model for the site.
 *
 * Every piece of text on the website lives in src/content/ — not in components.
 * To change what the site says, edit the YAML / Markdown there. To add a new
 * paper, project, person or story moment, copy an existing entry and edit it.
 *
 * Two fields appear on almost everything:
 *
 *   visibility:   public  -> rendered on the site
 *                 draft   -> kept in the file, never rendered
 *
 *   verification: verified        -> backed by a public source (DOI, repo, site)
 *                 user-provided   -> Kanan's own statement; awaiting a document
 *                 aspirational    -> a direction or intention, not a fact
 *   (verification is NOT shown on the site — it exists so future edits stay honest.
 *    The full audit lives in private/fact-audit.md, which is never committed.)
 */
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { file, glob } from 'astro/loaders';

const visibility = z.enum(['public', 'draft']).default('public');
const verification = z
  .enum(['verified', 'user-provided', 'aspirational'])
  .default('verified');

const link = z.object({
  label: z.string(),
  url: z.string(),
  kind: z.string().optional(),
});

/** An image that lives under public/. Missing files fall back to a sketch. */
const image = z.object({
  src: z.string(), // e.g. "images/profile/portrait.jpg" (no leading slash)
  alt: z.string(),
  caption: z.string().optional(),
});

const profile = defineCollection({
  loader: file('src/content/profile.yaml'),
  schema: z.object({
    name: z.string(),
    givenName: z.string(),
    role: z.string(),
    degree: z.string(),
    university: z.string(),
    universityShort: z.string(),
    city: z.string(),
    graduation: z.string(),
    email: z.string().optional().default(''),
    greeting: z.string(),
    intro: z.array(z.string()),
    /** Handwritten beside the photo, one item per line. */
    marginNote: z.union([z.string(), z.array(z.string())]).optional(),
    portrait: image.optional(),
    links: z.array(link),
    cv: z.string().optional().default(''),
    seo: z.object({ title: z.string(), description: z.string() }),
  }),
});

const publications = defineCollection({
  loader: file('src/content/publications.yaml'),
  schema: z.object({
    title: z.string(),
    authors: z.array(z.string()),
    /** Index into `authors` that is Kanan (0-based). Used for highlighting. */
    me: z.number(),
    venue: z.string(),
    venueShort: z.string(),
    kind: z.enum(['journal', 'conference', 'preprint', 'chapter', 'in-review', 'in-preparation']),
    status: z.enum(['published', 'accepted', 'under-review', 'in-preparation']).default('published'),
    year: z.number(),
    date: z.string().optional(),
    pages: z.string().optional(),
    doi: z.string().optional(),
    url: z.string().optional(),
    scholar: z.string().optional(),
    code: z.string().optional(),
    pdf: z.string().optional(), // path under public/documents/, only if publicly shareable
    abstract: z.string().optional(),
    note: z.string().optional(), // a first-person note, shown with the abstract
    /** The short handwritten margin note on the paper's card, one item per line. */
    scribble: z.array(z.string()).default([]),
    /** Headline numbers from the published abstract, e.g. { value: "90.65%", label: accuracy }. */
    stats: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
    contribution: z.string().optional(), // only when established
    themes: z.array(z.string()).default([]),
    visibility,
    verification,
    sources: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: file('src/content/projects.yaml'),
  schema: z.object({
    title: z.string(),
    group: z.enum(['research', 'systems', 'community']),
    summary: z.string(),
    body: z.string().optional(),
    status: z.enum(['active', 'complete', 'archived', 'in-progress']).default('complete'),
    year: z.string().optional(),
    context: z.string().optional(),
    /** Only tools with evidence in this project's code. Feeds the Toolbox. */
    stack: z.array(z.string()).default([]),
    themes: z.array(z.string()).default([]),
    links: z.array(link).default([]),
    paper: z.string().optional(), // id of a publication
    image: image.optional(),
    featured: z.boolean().default(false),
    visibility,
    verification,
    sources: z.array(z.string()).default([]),
  }),
});

const experience = defineCollection({
  loader: file('src/content/experience.yaml'),
  schema: z.object({
    organisation: z.string(),
    role: z.string(),
    period: z.string().optional().default(''),
    kind: z.enum(['work', 'research', 'leadership', 'community', 'service']),
    summary: z.string(),
    reflection: z.string().optional(),
    initiatives: z.array(z.string()).default([]),
    links: z.array(link).default([]),
    /** Products/projects built by the organisation's team (shown under the entry). */
    productsIntro: z.string().optional(),
    /** Handwritten postcard text for a collaboration, one item per line. */
    postcard: z.array(z.string()).optional(),
    /** The word on the postcard's stamp. */
    stamp: z.string().optional(),
    products: z
      .array(
        z.object({
          name: z.string(),
          kind: z.string(),
          summary: z.string(),
          /** The rest of the story, opened from "Read more". */
          more: z.string().optional(),
          /** A few words for the product map: what it is for. Falls back to `kind`. */
          short: z.string().optional(),
          /** Name of the product this one was built from; draws an arrow on the map. */
          from: z.string().optional(),
          /** Handwritten label on that arrow, e.g. "same engine". */
          fromNote: z.string().optional(),
          /** A handwritten note under the product on the map, one item per line. */
          note: z.array(z.string()).optional(),
          status: z.enum(['live', 'in-development', 'pilot']).optional(),
          link: link.optional(),
          stack: z.array(z.string()).default([]),
        }),
      )
      .default([]),
    visibility,
    verification,
    sources: z.array(z.string()).default([]),
  }),
});

const interests = defineCollection({
  loader: file('src/content/interests.yaml'),
  schema: z.object({
    order: z.number().default(0),
    title: z.string(),
    short: z.string(),
    line: z.string(),
    why: z.string(),
    connects: z.array(z.string()).default([]),
    colour: z.enum(['blue', 'red', 'olive', 'violet', 'graphite']).default('blue'),
    visibility,
  }),
});

const courses = defineCollection({
  loader: file('src/content/courses.yaml'),
  schema: z.object({
    title: z.string(),
    area: z.enum(['signals', 'systems', 'computing', 'ai', 'broader']),
    semester: z.string().optional(),
    credits: z.number().optional(),
    syllabus: z.string().optional(),
    topics: z.array(z.string()).default([]),
    connection: z.string().optional(),
    visibility,
    verification,
  }),
});

const directions = defineCollection({
  loader: file('src/content/directions.yaml'),
  schema: z.object({
    kind: z.enum(['question', 'direction', 'invitation']),
    title: z.string(),
    body: z.string().optional(),
    themes: z.array(z.string()).default([]),
    visibility,
    verification: verification.default('aspirational'),
  }),
});

const people = defineCollection({
  loader: file('src/content/people.yaml'),
  schema: z.object({
    name: z.string(),
    group: z.enum(['mentor', 'coauthor', 'research-community', 'community', 'teacher', 'friend']),
    affiliation: z.string().optional(),
    relation: z.string(),
    note: z.string().optional(),
    url: z.string().optional(),
    // Public, professional profiles only (Scholar, ORCID, LinkedIn, homepage). Each one
    // checked against the person's own page or their publication record.
    links: z.array(link).default([]),
    image: image.optional(),
    visibility,
    verification,
    sources: z.array(z.string()).default([]),
  }),
});

const documents = defineCollection({
  loader: file('src/content/documents.yaml'),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    file: z.string(), // path under public/, e.g. "documents/cv.pdf"
    kind: z.enum(['cv', 'paper', 'poster', 'slides', 'certificate', 'other']),
    visibility,
  }),
});

const reading = defineCollection({
  loader: file('src/content/reading.yaml'),
  schema: z.object({
    title: z.string(),
    authors: z.string().optional(),
    year: z.number().optional(),
    url: z.string().optional(),
    themes: z.array(z.string()).default([]),
    note: z.string().optional(),
    visibility: visibility.default('draft'),
  }),
});

/** Tools beyond the ones already evidenced in projects. Keyed: exploring, developing. */
const toolbox = defineCollection({
  loader: file('src/content/toolbox.yaml'),
  schema: z.object({
    title: z.string(),
    note: z.string().optional(),
    items: z.array(z.string()),
  }),
});

const story = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/story' }),
  schema: z.object({
    order: z.number(),
    marker: z.string(),
    title: z.string(),
    sketch: z.string().optional(),
    photo: image.optional(),
    connects: z
      .object({ label: z.string(), href: z.string() })
      .optional(),
    visibility,
    verification,
  }),
});


/**
 * The words that belong to the page itself: headings, the handwritten lines that
 * lead from one stop to the next, margin notes, the experiment and button labels.
 * Lists of strings are written one line at a time by the pen.
 */
const lines = z.array(z.string());
const journey = defineCollection({
  loader: file('src/content/journey.yaml'),
  schema: z.object({
    skipLink: z.string(),
    contentsLabel: z.string(),
    nav: z.array(z.object({ target: z.string(), label: z.string() })),
    hello: z.object({ meta: lines, handoff: z.string() }),
    experiment: z.object({
      heading: lines,
      lede: z.string(),
      choicesLabel: z.string(),
      labelField: z.string(),
      confidenceField: z.string(),
      idleLabel: z.string(),
      idleNote: z.string(),
      choices: z.array(
        z.object({
          id: z.string(),
          label: z.string(),
          result: z.string(),
          confidence: z.number().min(0).max(1),
          abstain: z.boolean().default(false),
          notes: lines,
        }),
      ),
      abstain: lines,
      quote: z.string(),
      bridge: z.string(),
    }),
    work: z.object({
      heading: lines,
      lede: z.string(),
      note: lines,
      cardNotes: z
        .array(z.object({ after: z.string(), style: z.enum(['note', 'scrap']).default('note'), lines }))
        .default([]),
      bridge: z.string(),
    }),
    built: z.object({
      heading: lines,
      lede: z.string(),
      groups: z.array(
        z.object({ key: z.enum(['research', 'systems', 'community']), title: z.string(), note: lines, fact: lines.optional() }),
      ),
      status: z.record(z.string(), z.string()),
      more: z.string(),
      paper: z.string(),
      close: z.string(),
      toolbox: z.object({
        title: z.string(),
        note: lines,
        used: z.string(),
        usedHint: z.string(),
        studied: z.string(),
        studiedNote: lines,
        studiedLead: z.string(),
      }),
      courseAreas: z.record(z.string(), z.string()),
      bridge: z.string(),
    }),
    where: z.object({
      heading: lines,
      caption: lines,
      singles: z.string(),
      credit: z.string(),
      status: z.record(z.string(), z.string()),
      more: z.string(),
      close: z.string(),
      bridge: z.string(),
    }),
    papers: z.object({
      heading: lines,
      lede: z.string(),
      scrap: lines,
      stamp: z.string(),
      kinds: z.record(z.string(), z.string()),
      doi: z.string(),
      code: z.string(),
      abstract: z.string(),
      noteOnly: z.string(),
      abstractTitle: z.string(),
      pages: z.string(),
      close: z.string(),
      bridge: z.string(),
    }),
    next: z.object({
      heading: lines,
      lede: lines,
      scrap: lines,
      themes: z.record(z.string(), z.string()),
      bridge: z.string(),
    }),
    directions: z.object({ heading: lines, bridge: z.string() }),
    story: z.object({
      heading: lines,
      lede: lines,
      scrap: lines,
      record: z.object({ title: z.string(), marker: z.string(), initiatives: z.string() }),
      bridge: z.string(),
    }),
    people: z.object({
      heading: lines,
      lede: z.string(),
      coauthors: z.string(),
      research: z.string(),
      communities: z.string(),
      missing: z.string(),
      thanks: lines,
    }),
    close: z.object({
      heading: lines,
      reachTitle: z.string(),
      reach: z.string(),
      cv: z.string(),
      signoff: lines,
    }),
    footer: z.object({ updated: z.string(), colophon: z.string() }),
  }),
});

export const collections = {
  profile,
  journey,
  publications,
  projects,
  experience,
  interests,
  courses,
  directions,
  people,
  documents,
  reading,
  toolbox,
  story,
};
