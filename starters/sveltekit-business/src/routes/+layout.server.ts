/**
 * Root server load — surfaces the per-request profile to every page.
 *
 * `features` and `site` drive navigation and conditional rendering; the
 * `user`/`session` fields are hydrated into the client via +layout.ts so
 * components can react to auth state.
 */

import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
  return {
    features: locals.features,
    site: locals.site,
    user: locals.user,
    session: locals.session
  };
};
