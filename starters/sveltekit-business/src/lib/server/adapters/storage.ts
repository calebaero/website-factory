/**
 * StorageAdapter — object storage for user-uploaded media (event hero images,
 * listing galleries, etc). Default implementation wraps Supabase Storage.
 *
 * Public URL resolution is separated from upload so routes can render images
 * hosted elsewhere (S3, Cloudinary) by swapping the implementation.
 */

export type StorageKind = 'supabase' | 'noop' | string;

export interface PutObjectInput {
  /** Bucket id (e.g. "events", "listings"). Must exist in the provider. */
  bucket: string;
  /** Object path within the bucket. Forward-slash separated. */
  path: string;
  body: Blob | ArrayBuffer | Uint8Array;
  contentType: string;
  /** When true, the object is publicly readable. Default false. */
  publicRead?: boolean;
  /** Cache-Control header applied by the provider. */
  cacheControl?: string;
}

export interface StorageAdapter {
  readonly kind: StorageKind;
  readonly isConfigured: boolean;

  putObject(input: PutObjectInput): Promise<{ path: string; error: string | null }>;

  /**
   * Resolve a public URL for a stored object. Returns null when the object
   * isn't public or the adapter isn't configured.
   */
  getPublicUrl(bucket: string, path: string): string | null;
}
