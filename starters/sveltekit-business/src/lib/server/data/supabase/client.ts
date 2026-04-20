/**
 * Request-scoped Supabase server client.
 *
 * Follows the @supabase/ssr pattern: one client per request, reading/writing
 * session cookies through SvelteKit's `cookies` API. Always prefer
 * `supabase.auth.getClaims()` over `getSession()` when a trustworthy JWT
 * verification is required server-side — `getSession()` only decodes the
 * cookie without verifying the signature.
 *
 * Returns `null` when PUBLIC_SUPABASE_URL is blank; callers MUST handle that
 * and degrade to the memory adapter.
 */

import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Cookies } from '@sveltejs/kit';

export interface SupabaseEnv {
  url: string | undefined;
  anonKey: string | undefined;
}

export interface ClientDeps {
  env: SupabaseEnv;
  cookies: Cookies;
  /**
   * SvelteKit's `event.fetch`. Passed through so Supabase respects kit's
   * internal fetch (keepalive, internal requests during SSR, etc).
   */
  fetch: typeof fetch;
}

/**
 * Build a Supabase server client for a single request. Returns null when
 * credentials are missing so the caller can fall back to the memory adapter.
 */
export function createRequestClient({ env, cookies, fetch }: ClientDeps): SupabaseClient | null {
  if (!env.url || !env.anonKey) return null;

  const cookieMethods: CookieMethodsServer = {
    getAll: () => cookies.getAll().map(({ name, value }) => ({ name, value })),
    setAll: (toSet) => {
      for (const { name, value, options } of toSet) {
        cookies.set(name, value, { ...options, path: options?.path ?? '/' });
      }
    }
  };

  return createServerClient(env.url, env.anonKey, {
    cookies: cookieMethods,
    global: { fetch }
  });
}

/**
 * Resolve the current user + session. Uses `getClaims()` for a signature-
 * verified JWT — safer than `getSession()` when authorizing server-side.
 */
export async function resolveSession(
  client: SupabaseClient
): Promise<{
  user: import('@supabase/supabase-js').User | null;
  session: import('@supabase/supabase-js').Session | null;
}> {
  const { data: sessionData } = await client.auth.getSession();
  const session = sessionData.session ?? null;
  if (!session) return { user: null, session: null };

  const { data: claimsData, error } = await client.auth.getClaims();
  if (error || !claimsData) return { user: null, session: null };

  const { data: userData } = await client.auth.getUser();
  return { user: userData.user ?? null, session };
}
