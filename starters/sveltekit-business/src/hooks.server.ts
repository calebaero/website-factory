/**
 * Request pipeline.
 *
 *   1. Resolve feature flags from the public env.
 *   2. Build per-request adapters (data/auth/storage/payments).
 *   3. Stash the Supabase client, user, session, adapters, features, and
 *      merged site profile on `event.locals` so route loaders have a
 *      single access point.
 *   4. Filter Supabase auth cookies on response (required by @supabase/ssr
 *      when used with SvelteKit's cookie helpers).
 *
 * Feature flags that are off cause the matching route branch to 404; see
 * `src/routes/+layout.server.ts` and each module's `+page.server.ts`.
 */

import type { Handle } from '@sveltejs/kit';
import { env as publicEnv } from '$env/dynamic/public';
import { env as privateEnv } from '$env/dynamic/private';

import { resolveFeatures } from '$lib/features';
import { fallbackSite } from '$lib/site';
import { resolveAdapters } from '$lib/server/adapters';

export const handle: Handle = async ({ event, resolve }) => {
  const features = resolveFeatures(publicEnv);

  const adapters = await resolveAdapters({
    features,
    env: {
      PUBLIC_SUPABASE_URL: publicEnv.PUBLIC_SUPABASE_URL,
      PUBLIC_SUPABASE_ANON_KEY: publicEnv.PUBLIC_SUPABASE_ANON_KEY,
      STRIPE_SECRET_KEY: privateEnv.STRIPE_SECRET_KEY,
      STRIPE_WEBHOOK_SECRET: privateEnv.STRIPE_WEBHOOK_SECRET
    },
    cookies: event.cookies,
    fetch: event.fetch
  });

  const { user, session } = await adapters.auth.getUser();

  event.locals.supabase = adapters.supabase;
  event.locals.user = user;
  event.locals.session = session;
  event.locals.adapters = {
    data: adapters.data,
    auth: adapters.auth,
    storage: adapters.storage,
    payments: adapters.payments
  };
  event.locals.features = features;
  event.locals.site = fallbackSite;

  return resolve(event, {
    filterSerializedResponseHeaders(name) {
      // Required by @supabase/ssr so the auth cookies flow through.
      return name === 'content-range' || name === 'x-supabase-api-version';
    }
  });
};
