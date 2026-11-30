import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { buildDate, publicFileExists, withBase } from '../lib/site';

/** sitemap.xml: one notebook, one URL, plus the portrait for image search. */
export const GET: APIRoute = async ({ site }) => {
  const profile = (await getEntry('profile', 'kanan'))!.data;
  const home = new URL(import.meta.env.BASE_URL, site).href;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const portrait =
    profile.portrait && publicFileExists(profile.portrait.src)
      ? `\n    <image:image>\n      <image:loc>${esc(new URL(withBase(profile.portrait.src), site).href)}</image:loc>\n    </image:image>`
      : '';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${esc(home)}</loc>
    <lastmod>${buildDate.toISOString().slice(0, 10)}</lastmod>${portrait}
  </url>
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
