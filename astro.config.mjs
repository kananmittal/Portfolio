// @ts-check
import { defineConfig } from 'astro/config';

/**
 * SITE_URL and BASE_PATH are filled in automatically by the GitHub Pages
 * workflow (.github/workflows/deploy.yml) from the repository's Pages settings.
 *   - user site   (repo named kananmittal.github.io) -> base "/"
 *   - project site (repo named e.g. "portfolio")      -> base "/portfolio"
 * Locally, both fall back to sensible defaults so `npm run dev` just works.
 */
const site = process.env.SITE_URL || 'https://kananmittal.github.io';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  compressHTML: true,
  devToolbar: { enabled: false },
});
