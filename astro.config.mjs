// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Citations ([[claim.id]]), the TL;DR box and table wrappers are applied to the
// rendered case-study HTML in src/lib/cite-html.mjs, not through Markdown plugins.
export default defineConfig({
  site: 'https://vinayakmokashi.github.io',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
