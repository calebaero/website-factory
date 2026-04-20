/**
 * Supabase auth callback. Handles the magic-link / OAuth redirect: exchanges
 * the one-time code for a session, then redirects to the `next` param (or
 * /account by default). Gated by `features.auth`.
 */

import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.features.auth) throw error(404);

  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next') ?? '/account';

  if (code && locals.supabase) {
    const { error: exchangeError } = await locals.supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      throw redirect(303, `/account/signin?error=${encodeURIComponent(exchangeError.message)}`);
    }
  }

  throw redirect(303, next.startsWith('/') ? next : '/account');
};
