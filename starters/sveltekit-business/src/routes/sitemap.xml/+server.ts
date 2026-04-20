/**
 * Dynamic sitemap. Includes the home page and each module's public routes
 * that are currently enabled. Individual event/listing URLs are fetched
 * from the data adapter so the sitemap always matches what's live.
 */

import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
  const urls: { loc: string; lastmod?: string; priority?: number }[] = [
    { loc: new URL('/', url.origin).toString(), priority: 1.0 }
  ];

  if (locals.features.events) {
    urls.push({ loc: new URL('/events', url.origin).toString(), priority: 0.8 });
    const events = await locals.adapters.data.listEvents({ limit: 200 });
    for (const e of events) {
      urls.push({
        loc: new URL(`/events/${e.slug}`, url.origin).toString(),
        lastmod: e.startsAt
      });
    }
  }

  if (locals.features.listings) {
    urls.push({ loc: new URL('/listings', url.origin).toString(), priority: 0.8 });
    const listings = await locals.adapters.data.listListings({ limit: 200 });
    for (const l of listings) {
      urls.push({
        loc: new URL(`/listings/${l.slug}`, url.origin).toString(),
        lastmod: l.createdAt
      });
    }
  }

  if (locals.features.inquiries) {
    urls.push({ loc: new URL('/contact', url.origin).toString(), priority: 0.6 });
  }

  const pages = await locals.adapters.data.listPages();
  for (const p of pages) {
    urls.push({ loc: new URL(`/${p.slug}`, url.origin).toString(), lastmod: p.updatedAt });
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${escape(u.loc)}</loc>${
        u.lastmod ? `<lastmod>${escape(u.lastmod)}</lastmod>` : ''
      }${u.priority !== undefined ? `<priority>${u.priority}</priority>` : ''}</url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(body, {
    headers: {
      'content-type': 'application/xml',
      'cache-control': 'public, max-age=300'
    }
  });
};

function escape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
