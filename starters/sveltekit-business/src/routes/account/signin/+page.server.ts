import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.features.auth) throw error(404);
  if (locals.user) throw redirect(303, '/account');

  return {
    seo: buildSeo({
      site: locals.site,
      siteUrl: new URL(url.origin),
      pathname: '/account/signin',
      title: 'Sign in',
      robots: 'noindex'
    })
  };
};

export const actions: Actions = {
  default: async ({ request, locals, url }) => {
    if (!locals.features.auth) throw error(404);

    const data = await request.formData();
    const email = String(data.get('email') ?? '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail(400, { error: 'Please enter a valid email address.' });
    }

    const next = url.searchParams.get('next') ?? '/account';
    const redirectTo = new URL(next, url.origin).toString();

    const { error: authError } = await locals.adapters.auth.signInWithOtp(email, redirectTo);
    if (authError) {
      return fail(400, { error: authError });
    }

    return { sent: true, email };
  }
};
