import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import sanity from '@sanity/astro';
import tailwindcss from '@tailwindcss/vite';

const site = process.env.PUBLIC_SITE_URL ?? 'https://example.com';

// Studio is embedded only when credentials are present. Without them the
// `/studio` route is omitted entirely so a dev/CI run can succeed with zero
// secrets. The plugin's scaffold-site skill writes these into .env for real
// clients.
const projectId = process.env.PUBLIC_SANITY_PROJECT_ID ?? '';
const dataset = process.env.PUBLIC_SANITY_DATASET ?? 'production';
const apiVersion = process.env.PUBLIC_SANITY_API_VERSION ?? '2025-01-01';
const studioBasePath = process.env.PUBLIC_SANITY_STUDIO_BASE_PATH ?? '/studio';
const hasSanity = projectId.length > 0;

const integrations = [mdx(), react(), sitemap({
  filter: (page) =>
    !page.includes('/studio') &&
    !page.includes('/admin') &&
    !page.includes('/_') &&
    !page.endsWith('/404'),
})];

if (hasSanity) {
  integrations.push(
    sanity({
      projectId,
      dataset,
      apiVersion,
      // SSG: always fetch fresh from the API; the CDN is for runtime clients.
      useCdn: false,
      studioBasePath,
    }),
  );
}

export default defineConfig({
  site,
  trailingSlash: 'never',
  build: {
    format: 'file',
    inlineStylesheets: 'auto',
  },
  integrations,
  vite: {
    plugins: [tailwindcss()],
  },
  image: {
    service: { entrypoint: 'astro/assets/services/sharp' },
    domains: ['cdn.sanity.io'],
  },
});
