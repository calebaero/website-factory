import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';
import { breadcrumbJsonLd, eventJsonLd } from '$lib/structured-data';

export const load: PageServerLoad = async ({ locals, params, url }) => {
  if (!locals.features.events) throw error(404);

  const event = await locals.adapters.data.getEventBySlug(params.slug);
  if (!event) throw error(404, 'Event not found');

  const siteUrl = new URL(url.origin);

  return {
    event,
    seo: buildSeo({
      site: locals.site,
      siteUrl,
      pathname: `/events/${event.slug}`,
      title: event.title,
      description: event.summary ?? undefined,
      ogImage: event.heroImageUrl,
      ogType: 'event'
    }),
    schema: eventJsonLd({ event, site: locals.site, siteUrl }),
    breadcrumb: breadcrumbJsonLd({
      siteUrl,
      trail: [
        { name: 'Events', href: '/events' },
        { name: event.title, href: `/events/${event.slug}` }
      ]
    })
  };
};
