/**
 * About page loader — tries the CMS/Supabase "pages" table first (slug
 * "about"), falls back to the seed copy in the memory adapter.
 */

import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';

export const load: PageServerLoad = async ({ locals, url }) => {
  const page = await locals.adapters.data.getPageBySlug('about');
  if (!page) throw error(404, 'About page not found');

  return {
    page,
    seo: buildSeo({
      site: locals.site,
      siteUrl: new URL(url.origin),
      pathname: '/about',
      title: page.title,
      description: page.summary ?? undefined
    })
  };
};
