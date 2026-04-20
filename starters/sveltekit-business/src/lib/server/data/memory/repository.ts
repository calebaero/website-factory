/**
 * In-memory DataAdapter.
 *
 * Serves seed events/listings/pages when no backend is configured, so the
 * app runs end-to-end during initial scaffolding. Inquiry creation logs to
 * the server console and returns a synthetic record — nothing is persisted.
 *
 * This is intentionally dumb: slow-path filtering, no pagination beyond
 * slice, no concurrency control. If your offline mode grows real use cases,
 * swap in SQLite or move to Supabase.
 */

import type { DataAdapter, ListOptions } from '$adapters/data';
import type { Event, Listing, Page, Inquiry, InquiryInput } from '$domain/models';
import { InquirySchema } from '$domain/models';
import { seedEvents, seedListings, seedPages } from './seed';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function applyList<T extends { featured?: boolean }>(items: T[], opts: ListOptions = {}): T[] {
  const limit = Math.min(opts.limit && opts.limit > 0 ? opts.limit : DEFAULT_LIMIT, MAX_LIMIT);
  const offset = Math.max(opts.offset ?? 0, 0);
  let out = items;
  if (opts.featured) out = out.filter((i) => i.featured === true);
  return out.slice(offset, offset + limit);
}

function newId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export class MemoryDataAdapter implements DataAdapter {
  readonly kind = 'memory' as const;
  readonly isConfigured = false;

  async listEvents(opts?: ListOptions): Promise<Event[]> {
    const sorted = [...seedEvents].sort(
      (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)
    );
    return applyList(sorted, opts);
  }

  async getEventBySlug(slug: string): Promise<Event | null> {
    return seedEvents.find((e) => e.slug === slug) ?? null;
  }

  async listListings(opts?: ListOptions): Promise<Listing[]> {
    const sorted = [...seedListings].sort((a, b) => {
      const at = a.createdAt ? Date.parse(a.createdAt) : 0;
      const bt = b.createdAt ? Date.parse(b.createdAt) : 0;
      return bt - at;
    });
    return applyList(sorted, opts);
  }

  async getListingBySlug(slug: string): Promise<Listing | null> {
    return seedListings.find((l) => l.slug === slug) ?? null;
  }

  async listPages(): Promise<Page[]> {
    return seedPages.filter((p) => !p.unlisted);
  }

  async getPageBySlug(slug: string): Promise<Page | null> {
    return seedPages.find((p) => p.slug === slug) ?? null;
  }

  async createInquiry(
    input: InquiryInput,
    meta: { userAgent?: string; ipHash?: string }
  ): Promise<Inquiry> {
    const record = InquirySchema.parse({
      id: newId('inq'),
      createdAt: new Date().toISOString(),
      status: 'new',
      name: input.name,
      email: input.email,
      phone: input.phone || undefined,
      subject: input.subject || undefined,
      message: input.message,
      source: input.source,
      sourceId: input.sourceId,
      userAgent: meta.userAgent,
      ipHash: meta.ipHash
    });

    // Offline mode: we don't persist, but log so dev can see the payload.
    console.info('[memory] inquiry received (not persisted):', {
      id: record.id,
      email: record.email,
      subject: record.subject
    });

    return record;
  }
}
