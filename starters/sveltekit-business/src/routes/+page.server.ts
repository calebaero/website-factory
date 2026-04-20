/**
 * Home page loader — featured events + listings when those features are on,
 * plus SEO + JSON-LD data for the Organization/LocalBusiness schema.
 */

import type { PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';
import { organizationJsonLd } from '$lib/structured-data';

export const load: PageServerLoad = async ({ locals, url }) => {
  const [featuredEvents, featuredListings] = await Promise.all([
    locals.features.events
      ? locals.adapters.data.listEvents({ limit: 3, featured: true })
      : Promise.resolve([]),
    locals.features.listings
      ? locals.adapters.data.listListings({ limit: 3, featured: true })
      : Promise.resolve([])
  ]);

  const siteUrl = new URL(url.origin);
  const seo = buildSeo({ site: locals.site, siteUrl, pathname: '/' });
  const orgSchema = organizationJsonLd({ site: locals.site, siteUrl });

  return {
    featuredEvents,
    featuredListings,
    seo,
    orgSchema
  };
};
