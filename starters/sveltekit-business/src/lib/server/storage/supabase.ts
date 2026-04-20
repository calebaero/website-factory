/**
 * Supabase-backed StorageAdapter. Thin wrapper over the Storage API —
 * uploads hit a caller-supplied bucket, public URLs are resolved via
 * `storage.from(bucket).getPublicUrl(path)`.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { StorageAdapter, PutObjectInput } from '$adapters/storage';

export class SupabaseStorageAdapter implements StorageAdapter {
  readonly kind = 'supabase' as const;
  readonly isConfigured = true;

  constructor(private readonly client: SupabaseClient) {}

  async putObject(input: PutObjectInput) {
    const body =
      input.body instanceof Uint8Array ? new Blob([input.body], { type: input.contentType }) : input.body;

    const { error } = await this.client.storage
      .from(input.bucket)
      .upload(input.path, body as Blob | ArrayBuffer, {
        contentType: input.contentType,
        cacheControl: input.cacheControl ?? '3600',
        upsert: true
      });

    return { path: input.path, error: error?.message ?? null };
  }

  getPublicUrl(bucket: string, path: string): string | null {
    const { data } = this.client.storage.from(bucket).getPublicUrl(path);
    return data?.publicUrl ?? null;
  }
}
