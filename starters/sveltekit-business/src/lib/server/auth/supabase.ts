/**
 * Supabase-backed AuthAdapter. Delegates to the request-scoped client — the
 * cookies are managed by @supabase/ssr inside hooks.server.ts, so these
 * calls are safe on any endpoint.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthAdapter } from '$adapters/auth';

export class SupabaseAuthAdapter implements AuthAdapter {
  readonly kind = 'supabase' as const;
  readonly isConfigured = true;

  constructor(private readonly client: SupabaseClient) {}

  async getUser() {
    const { data: sessionData } = await this.client.auth.getSession();
    const session = sessionData.session ?? null;
    if (!session) return { user: null, session: null };

    const { data: userData } = await this.client.auth.getUser();
    return { user: userData.user ?? null, session };
  }

  async signInWithOtp(email: string, redirectTo?: string) {
    const { error } = await this.client.auth.signInWithOtp({
      email,
      options: redirectTo ? { emailRedirectTo: redirectTo } : undefined
    });
    return { error: error?.message ?? null };
  }

  async signOut() {
    const { error } = await this.client.auth.signOut();
    return { error: error?.message ?? null };
  }
}
