/**
 * No-op AuthAdapter. Injected when `features.auth = false` or when Supabase
 * credentials are missing. All methods resolve to "not configured" — the
 * route layer should treat this as a clean rejection, not an error.
 */

import type { AuthAdapter } from '$adapters/auth';

export class NoopAuthAdapter implements AuthAdapter {
  readonly kind = 'noop' as const;
  readonly isConfigured = false;

  async getUser() {
    return { user: null, session: null };
  }

  async signInWithOtp() {
    return { error: 'adapter-not-configured' };
  }

  async signOut() {
    return { error: null };
  }
}
