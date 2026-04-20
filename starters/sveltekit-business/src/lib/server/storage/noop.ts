/**
 * No-op StorageAdapter — returns "not configured" for any write, null for
 * any public-URL resolution. Used when Supabase isn't wired up.
 */

import type { StorageAdapter, PutObjectInput } from '$adapters/storage';

export class NoopStorageAdapter implements StorageAdapter {
  readonly kind = 'noop' as const;
  readonly isConfigured = false;

  async putObject(input: PutObjectInput) {
    return { path: input.path, error: 'adapter-not-configured' };
  }

  getPublicUrl(): string | null {
    return null;
  }
}
