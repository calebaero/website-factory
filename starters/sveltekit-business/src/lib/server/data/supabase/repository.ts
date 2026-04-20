/**
 * Supabase-backed DataAdapter.
 *
 * Table contract (see supabase/migrations/0001_initial.sql):
 *   - events    (id uuid, slug text unique, …, status text, featured bool, starts_at timestamptz, ends_at timestamptz)
 *   - listings  (id uuid, slug text unique, …, status text, featured bool, created_at timestamptz)
 *   - pages     (id uuid, slug text unique, title text, blocks jsonb, unlisted bool)
 *   - inquiries (id uuid, name text, email text, phone text, subject text, message text, source text, source_id text, status text, created_at, user_agent text, ip_hash text)
 *
 * The repository runs with the caller's request-scoped client — meaning RLS
 * policies apply. Anonymous reads are expected for events / listings /
 * pages; inquiry inserts are permitted for anonymous users (rate-limited at
 * the edge).
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { DataAdapter, ListOptions } from '$adapters/data';
import {
  EventSchema,
  ListingSchema,
  PageSchema,
  InquirySchema,
  type Event,
  type Listing,
  type Page,
  type Inquiry,
  type InquiryInput
} from '$domain/models';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function clampLimit(limit: number | undefined): number {
  if (!Number.isFinite(limit) || !limit || limit <= 0) return DEFAULT_LIMIT;
  return Math.min(limit, MAX_LIMIT);
}

/* -------------------------------------------------------------------------- */
/*  Row → Model mappers                                                       */
/* -------------------------------------------------------------------------- */

type EventRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  hero_image_url: string | null;
  starts_at: string;
  ends_at: string | null;
  venue_name: string | null;
  venue_address: string | null;
  ticket_url: string | null;
  price_label: string | null;
  status: string;
  tags: string[] | null;
  featured: boolean | null;
};

function mapEvent(row: EventRow): Event {
  return EventSchema.parse({
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary ?? undefined,
    description: row.description ?? undefined,
    heroImageUrl: row.hero_image_url ?? undefined,
    startsAt: row.starts_at,
    endsAt: row.ends_at ?? undefined,
    venueName: row.venue_name ?? undefined,
    venueAddress: row.venue_address ?? undefined,
    ticketUrl: row.ticket_url ?? undefined,
    priceLabel: row.price_label ?? undefined,
    status: row.status,
    tags: row.tags ?? undefined,
    featured: row.featured ?? undefined
  });
}

type ListingRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  hero_image_url: string | null;
  gallery: string[] | null;
  price_label: string | null;
  location: string | null;
  category: string | null;
  tags: string[] | null;
  status: string;
  featured: boolean | null;
  created_at: string | null;
};

function mapListing(row: ListingRow): Listing {
  return ListingSchema.parse({
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary ?? undefined,
    description: row.description ?? undefined,
    heroImageUrl: row.hero_image_url ?? undefined,
    gallery: row.gallery ?? undefined,
    priceLabel: row.price_label ?? undefined,
    location: row.location ?? undefined,
    category: row.category ?? undefined,
    tags: row.tags ?? undefined,
    status: row.status,
    featured: row.featured ?? undefined,
    createdAt: row.created_at ?? undefined
  });
}

type PageRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  hero_image_url: string | null;
  blocks: unknown;
  unlisted: boolean | null;
  updated_at: string | null;
};

function mapPage(row: PageRow): Page {
  return PageSchema.parse({
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary ?? undefined,
    heroImageUrl: row.hero_image_url ?? undefined,
    blocks: Array.isArray(row.blocks) ? row.blocks : [],
    unlisted: row.unlisted ?? undefined,
    updatedAt: row.updated_at ?? undefined
  });
}

/* -------------------------------------------------------------------------- */
/*  Adapter                                                                   */
/* -------------------------------------------------------------------------- */

export class SupabaseDataAdapter implements DataAdapter {
  readonly kind = 'supabase' as const;
  readonly isConfigured = true;

  constructor(private readonly client: SupabaseClient) {}

  async listEvents(opts: ListOptions = {}): Promise<Event[]> {
    const limit = clampLimit(opts.limit);
    let query = this.client
      .from('events')
      .select('*')
      .order('starts_at', { ascending: true })
      .range(opts.offset ?? 0, (opts.offset ?? 0) + limit - 1);

    if (opts.featured) query = query.eq('featured', true);

    const { data, error } = await query;
    if (error) throw new Error(`supabase.listEvents: ${error.message}`);
    return (data ?? []).map((row) => mapEvent(row as EventRow));
  }

  async getEventBySlug(slug: string): Promise<Event | null> {
    const { data, error } = await this.client
      .from('events')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw new Error(`supabase.getEventBySlug: ${error.message}`);
    return data ? mapEvent(data as EventRow) : null;
  }

  async listListings(opts: ListOptions = {}): Promise<Listing[]> {
    const limit = clampLimit(opts.limit);
    let query = this.client
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false })
      .range(opts.offset ?? 0, (opts.offset ?? 0) + limit - 1);

    if (opts.featured) query = query.eq('featured', true);

    const { data, error } = await query;
    if (error) throw new Error(`supabase.listListings: ${error.message}`);
    return (data ?? []).map((row) => mapListing(row as ListingRow));
  }

  async getListingBySlug(slug: string): Promise<Listing | null> {
    const { data, error } = await this.client
      .from('listings')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw new Error(`supabase.getListingBySlug: ${error.message}`);
    return data ? mapListing(data as ListingRow) : null;
  }

  async listPages(): Promise<Page[]> {
    const { data, error } = await this.client
      .from('pages')
      .select('*')
      .eq('unlisted', false)
      .order('title', { ascending: true });
    if (error) throw new Error(`supabase.listPages: ${error.message}`);
    return (data ?? []).map((row) => mapPage(row as PageRow));
  }

  async getPageBySlug(slug: string): Promise<Page | null> {
    const { data, error } = await this.client
      .from('pages')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw new Error(`supabase.getPageBySlug: ${error.message}`);
    return data ? mapPage(data as PageRow) : null;
  }

  async createInquiry(
    input: InquiryInput,
    meta: { userAgent?: string; ipHash?: string }
  ): Promise<Inquiry> {
    const { data, error } = await this.client
      .from('inquiries')
      .insert({
        name: input.name,
        email: input.email,
        phone: input.phone || null,
        subject: input.subject || null,
        message: input.message,
        source: input.source ?? null,
        source_id: input.sourceId ?? null,
        user_agent: meta.userAgent ?? null,
        ip_hash: meta.ipHash ?? null,
        status: 'new'
      })
      .select('*')
      .single();
    if (error) throw new Error(`supabase.createInquiry: ${error.message}`);

    return InquirySchema.parse({
      id: data.id,
      createdAt: data.created_at,
      status: data.status,
      name: data.name,
      email: data.email,
      phone: data.phone ?? undefined,
      subject: data.subject ?? undefined,
      message: data.message,
      source: data.source ?? undefined,
      sourceId: data.source_id ?? undefined,
      userAgent: data.user_agent ?? undefined,
      ipHash: data.ip_hash ?? undefined
    });
  }
}
