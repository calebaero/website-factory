import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';
import { upcomingEvents } from '$domain/models';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.features.events) throw error(404);

  const all = await locals.adapters.data.listEvents({ limit: 100 });
  const upcoming = upcomingEvents(all);

  return {
    events: upcoming,
    seo: buildSeo({
      site: locals.site,
      siteUrl: new URL(url.origin),
      pathname: '/events',
      title: 'Events',
      description: `Upcoming events from ${locals.site.business.name}.`
    })
  };
};
