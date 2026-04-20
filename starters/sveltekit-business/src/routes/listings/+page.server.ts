import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.features.listings) throw error(404);

  const listings = await locals.adapters.data.listListings({ limit: 100 });

  return {
    listings,
    seo: buildSeo({
      site: locals.site,
      siteUrl: new URL(url.origin),
      pathname: '/listings',
      title: 'Listings',
      description: `Browse listings from ${locals.site.business.name}.`
    })
  };
};
