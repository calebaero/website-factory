import { createClient, type SanityClient } from '@sanity/client';

/**
 * Reads the publishable Sanity env vars. Missing values are treated as "no
 * credentials" and the starter gracefully falls back to local content.
 *
 * The scaffold-site skill should set these via `.env` rather than hard-coding.
 */
function readEnv() {
  const projectId = (import.meta.env.PUBLIC_SANITY_PROJECT_ID ?? '').trim();
  const dataset = (import.meta.env.PUBLIC_SANITY_DATASET ?? 'production').trim();
  const apiVersion = (import.meta.env.PUBLIC_SANITY_API_VERSION ?? '2025-01-01').trim();
  const token = (import.meta.env.SANITY_API_READ_TOKEN ?? '').trim();
  return { projectId, dataset, apiVersion, token };
}

export interface SanityConfig {
  projectId: string;
  dataset: string;
  apiVersion: string;
  configured: boolean;
}

export function getSanityConfig(): SanityConfig {
  const { projectId, dataset, apiVersion } = readEnv();
  return {
    projectId,
    dataset,
    apiVersion,
    configured: projectId.length > 0,
  };
}

/**
 * True when we have a usable Sanity project id. Pages should use this to
 * decide between live CMS content and the offline fallback.
 */
export function isSanityConfigured(): boolean {
  return getSanityConfig().configured;
}

let cachedClient: SanityClient | null = null;

/**
 * Returns a `@sanity/client` instance, or `null` when no project id is set.
 * Uses `useCdn: false` because we always read at build time for SSG.
 * Set `SANITY_API_READ_TOKEN` to read drafts (preview builds).
 */
export function getSanityClient(): SanityClient | null {
  if (cachedClient) return cachedClient;
  const { projectId, dataset, apiVersion, token } = readEnv();
  if (!projectId) return null;

  cachedClient = createClient({
    projectId,
    dataset,
    apiVersion,
    useCdn: false,
    perspective: token ? 'previewDrafts' : 'published',
    token: token || undefined,
  });
  return cachedClient;
}

/**
 * Small typed wrapper that returns `null` when Sanity is not configured, and
 * the GROQ result otherwise. Use this instead of calling `getSanityClient`
 * directly so pages have one uniform shape to handle.
 */
export async function fetchFromSanity<T>(
  query: string,
  params: Record<string, unknown> = {},
): Promise<T | null> {
  const client = getSanityClient();
  if (!client) return null;
  try {
    return await client.fetch<T>(query, params);
  } catch (error) {
    // Never crash the build on a bad query — log and fall back.
    // eslint-disable-next-line no-console
    console.warn('[sanity] query failed, falling back to offline content:', error);
    return null;
  }
}
