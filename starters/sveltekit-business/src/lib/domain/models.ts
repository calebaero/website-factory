/**
 * Core domain models for the business starter.
 *
 * Models are plain TypeScript interfaces. Zod schemas for runtime validation
 * live alongside them so adapters can parse unknown input (database rows,
 * form payloads, CMS responses) into a typed, trusted shape.
 *
 * The plugin's build-site skill may extend these (adding fields the brief
 * discovered). Prefer extending the schema + interface here over adding
 * untyped `as any` casts in routes.
 */

import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/*  Primitive helpers                                                         */
/* -------------------------------------------------------------------------- */

/** ISO-8601 datetime (UTC-preferred). */
export const IsoDateTime = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), { message: 'invalid ISO datetime' });

/** URL-safe slug (lowercase letters, digits, hyphens). */
export const Slug = z
  .string()
  .min(1)
  .max(96)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'slug must be kebab-case' });

/* -------------------------------------------------------------------------- */
/*  Event                                                                     */
/* -------------------------------------------------------------------------- */

export const EventStatus = z.enum(['scheduled', 'cancelled', 'postponed', 'moved-online']);
export type EventStatus = z.infer<typeof EventStatus>;

export const EventSchema = z.object({
  id: z.string().min(1),
  slug: Slug,
  title: z.string().min(1).max(160),
  summary: z.string().max(280).optional(),
  description: z.string().optional(),
  heroImageUrl: z.string().url().optional(),
  startsAt: IsoDateTime,
  endsAt: IsoDateTime.optional(),
  venueName: z.string().optional(),
  venueAddress: z.string().optional(),
  ticketUrl: z.string().url().optional(),
  priceLabel: z.string().optional(),
  status: EventStatus.default('scheduled'),
  tags: z.array(z.string()).optional(),
  featured: z.boolean().optional()
});

export type Event = z.infer<typeof EventSchema>;

/** Returns upcoming events in chronological order. Past events are dropped. */
export function upcomingEvents(events: Event[], now: Date = new Date()): Event[] {
  const nowMs = now.getTime();
  return events
    .filter((e) => {
      const end = e.endsAt ? Date.parse(e.endsAt) : Date.parse(e.startsAt);
      return Number.isFinite(end) && end >= nowMs;
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/* -------------------------------------------------------------------------- */
/*  Listing                                                                   */
/* -------------------------------------------------------------------------- */

export const ListingStatus = z.enum(['available', 'reserved', 'sold', 'archived']);
export type ListingStatus = z.infer<typeof ListingStatus>;

export const ListingSchema = z.object({
  id: z.string().min(1),
  slug: Slug,
  title: z.string().min(1).max(160),
  summary: z.string().max(280).optional(),
  description: z.string().optional(),
  heroImageUrl: z.string().url().optional(),
  gallery: z.array(z.string().url()).optional(),
  priceLabel: z.string().optional(),
  location: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  status: ListingStatus.default('available'),
  featured: z.boolean().optional(),
  createdAt: IsoDateTime.optional()
});

export type Listing = z.infer<typeof ListingSchema>;

/* -------------------------------------------------------------------------- */
/*  Inquiry                                                                   */
/* -------------------------------------------------------------------------- */

/** Payload accepted by the contact form. */
export const InquiryInputSchema = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email.').max(254),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  subject: z.string().trim().max(160).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Please share a bit more detail.').max(4000),
  /** Set by the form UI when the inquiry targets an event/listing. */
  source: z.string().max(120).optional(),
  /** Opaque identifier of the entity the inquiry is about (event.id, listing.id). */
  sourceId: z.string().max(120).optional()
});

export type InquiryInput = z.infer<typeof InquiryInputSchema>;

/** Stored inquiry, including server-generated fields. */
export const InquirySchema = InquiryInputSchema.extend({
  id: z.string().min(1),
  createdAt: IsoDateTime,
  status: z.enum(['new', 'read', 'replied', 'archived']).default('new'),
  userAgent: z.string().max(512).optional(),
  ipHash: z.string().max(128).optional()
});

export type Inquiry = z.infer<typeof InquirySchema>;

/* -------------------------------------------------------------------------- */
/*  Page (generic CMS-style content)                                          */
/* -------------------------------------------------------------------------- */

/** A single content block within a page. Extend with more block types later. */
export const PageBlockSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('prose'), markdown: z.string() }),
  z.object({
    kind: z.literal('cta'),
    heading: z.string(),
    body: z.string().optional(),
    href: z.string(),
    label: z.string()
  }),
  z.object({
    kind: z.literal('image'),
    src: z.string(),
    alt: z.string(),
    caption: z.string().optional()
  }),
  z.object({
    kind: z.literal('faq'),
    items: z.array(z.object({ question: z.string(), answer: z.string() }))
  })
]);

export type PageBlock = z.infer<typeof PageBlockSchema>;

export const PageSchema = z.object({
  id: z.string().min(1),
  slug: Slug,
  title: z.string().min(1).max(160),
  summary: z.string().max(280).optional(),
  heroImageUrl: z.string().url().optional(),
  blocks: z.array(PageBlockSchema).default([]),
  /** Hide from nav and robots; still reachable by direct URL. */
  unlisted: z.boolean().optional(),
  updatedAt: IsoDateTime.optional()
});

export type Page = z.infer<typeof PageSchema>;
