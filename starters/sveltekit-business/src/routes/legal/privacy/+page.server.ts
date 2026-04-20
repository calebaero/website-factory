import type { PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';

export const load: PageServerLoad = async ({ locals, url }) => {
  return {
    seo: buildSeo({
      site: locals.site,
      siteUrl: new URL(url.origin),
      pathname: '/legal/privacy',
      title: 'Privacy Policy',
      description: `Privacy policy for ${locals.site.business.name}.`
    })
  };
};
