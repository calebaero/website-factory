/**
 * DataAdapter — abstract read/write surface for domain content.
 *
 * Implementations live under `src/lib/server/data/*`:
 *   - `supabase/` — Postgres via @supabase/ssr (default)
 *   - `memory/`   — offline seed fallback used when no creds are configured
 *
 * Keep the interface narrow. The build-site skill composes routes against
 * these methods; each new domain entity gets a small, obvious method set
 * (list / get-by-slug / create) and nothing more. Anything that looks like
 * business logic belongs in a route or a dedicated service, not in here.
 */

import type { Event, Listing, Inquiry, InquiryInput, Page } from '$domain/models';

export interface ListOptions {
  /** Cap number of records (default 50, max 200). */
  limit?: number;
  /** Skip N records (for simple pagination). */
  offset?: number;
  /** Only return records marked `featured=true`. */
  featured?: boolean;
}

export interface DataAdapter {
  /** Human-readable identifier, e.g. "supabase" or "memory". Shown in dev diagnostics. */
  readonly kind: 'supabase' | 'memory' | string;

  /** True when the adapter is backed by a real remote store. False for seed/offline mode. */
  readonly isConfigured: boolean;

  /* Events -------------------------------------------------------------- */
  listEvents(opts?: ListOptions): Promise<Event[]>;
  getEventBySlug(slug: string): Promise<Event | null>;

  /* Listings ------------------------------------------------------------ */
  listListings(opts?: ListOptions): Promise<Listing[]>;
  getListingBySlug(slug: string): Promise<Listing | null>;

  /* Pages --------------------------------------------------------------- */
  listPages(): Promise<Page[]>;
  getPageBySlug(slug: string): Promise<Page | null>;

  /* Inquiries ----------------------------------------------------------- */
  /**
   * Persist a new inquiry. Implementations should timestamp and generate an
   * id. The memory adapter logs instead of storing.
   */
  createInquiry(
    input: InquiryInput,
    meta: { userAgent?: string; ipHash?: string }
  ): Promise<Inquiry>;
}
