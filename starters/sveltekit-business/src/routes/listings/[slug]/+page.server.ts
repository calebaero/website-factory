import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';
import { breadcrumbJsonLd, listingJsonLd } from '$lib/structured-data';

export const load: PageServerLoad = async ({ locals, params, url }) => {
  if (!locals.features.listings) throw error(404);

  const listing = await locals.adapters.data.getListingBySlug(params.slug);
  if (!listing) throw error(404, 'Listing not found');

  const siteUrl = new URL(url.origin);

  return {
    listing,
    seo: buildSeo({
      site: locals.site,
      siteUrl,
      pathname: `/listings/${listing.slug}`,
      title: listing.title,
      description: listing.summary ?? undefined,
      ogImage: listing.heroImageUrl,
      ogType: 'product'
    }),
    schema: listingJsonLd({ listing, site: locals.site, siteUrl }),
    breadcrumb: breadcrumbJsonLd({
      siteUrl,
      trail: [
        { name: 'Listings', href: '/listings' },
        { name: listing.title, href: `/listings/${listing.slug}` }
      ]
    })
  };
};
