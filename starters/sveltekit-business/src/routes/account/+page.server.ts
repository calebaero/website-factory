/**
 * Signed-in dashboard stub. The scaffolded starter uses Supabase Auth — this
 * page just confirms the session. Redirect unauthenticated users to
 * `/account/signin`. Real account features (profile, orders, bookings) live
 * under this route tree.
 */

import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { buildSeo } from '$lib/seo';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.features.auth) throw error(404);
  if (!locals.user) throw redirect(303, `/account/signin?next=${encodeURIComponent(url.pathname)}`);

  return {
    seo: buildSeo({
      site: locals.site,
      siteUrl: new URL(url.origin),
      pathname: '/account',
      title: 'Your account',
      robots: 'noindex'
    })
  };
};

export const actions: Actions = {
  signout: async ({ locals }) => {
    if (!locals.features.auth) throw error(404);
    await locals.adapters.auth.signOut();
    throw redirect(303, '/');
  }
};
