/**
 * AuthAdapter — thin wrapper around the auth provider so routes don't import
 * provider SDKs directly. Default implementation: Supabase Auth (email OTP,
 * password, magic link — configured at the provider level). When
 * `features.auth = false`, a no-op implementation is injected instead.
 *
 * This keeps auth calls in route code declarative:
 *   const { user } = await locals.adapters.auth.getUser();
 *   await locals.adapters.auth.signOut();
 *
 * The actual session cookies are still managed by @supabase/ssr inside
 * hooks.server.ts — this adapter just surfaces the user and the primary
 * mutation helpers.
 */

import type { Session, User } from '@supabase/supabase-js';

export type AuthKind = 'supabase' | 'noop' | string;

export interface AuthAdapter {
  readonly kind: AuthKind;
  readonly isConfigured: boolean;

  /** Resolve the current user and session from the request-scoped client. */
  getUser(): Promise<{ user: User | null; session: Session | null }>;

  /** Send a one-time password / magic link to the supplied email. */
  signInWithOtp(email: string, redirectTo?: string): Promise<{ error: string | null }>;

  /** Clear the session cookies. Safe to call even when not signed in. */
  signOut(): Promise<{ error: string | null }>;
}
