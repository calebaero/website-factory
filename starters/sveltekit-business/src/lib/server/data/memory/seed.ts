/**
 * Offline / starter seed data.
 *
 * Used by the memory DataAdapter when no Supabase credentials are present.
 * The build-site skill can replace these with brief-specific items; for the
 * unconfigured starter they exist so `pnpm dev` shows something realistic
 * on every route without requiring a database.
 *
 * Dates are generated relative to "now" so the events page never looks
 * stale. If you ship a real-time system, overwrite this with fixed dates.
 */

import type { Event, Listing, Page } from '$domain/models';

const DAY_MS = 24 * 60 * 60 * 1000;

const iso = (offsetDays: number, hour = 18): string => {
  const d = new Date(Date.now() + offsetDays * DAY_MS);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const seedEvents: Event[] = [
  {
    id: 'seed-evt-01',
    slug: 'fall-open-house',
    title: 'Fall Open House',
    summary: 'An informal evening to meet the team, tour the space, and ask questions.',
    description:
      'Join us for light refreshments and guided tours. Space is limited — RSVP recommended. Accessible entrance at the rear of the building.',
    startsAt: iso(14, 18),
    endsAt: iso(14, 20),
    venueName: '[REPLACE_WITH_VENUE_NAME]',
    venueAddress: '[REPLACE_WITH_VENUE_ADDRESS]',
    ticketUrl: undefined,
    priceLabel: 'Free',
    status: 'scheduled',
    tags: ['community'],
    featured: true
  },
  {
    id: 'seed-evt-02',
    slug: 'workshop-getting-started',
    title: 'Workshop: Getting Started',
    summary: 'A 90-minute hands-on workshop for newcomers.',
    description:
      'Bring a notebook and a laptop. We will cover fundamentals, walk through a shared example, and leave 30 minutes for open Q&A.',
    startsAt: iso(21, 10),
    endsAt: iso(21, 11),
    venueName: '[REPLACE_WITH_VENUE_NAME]',
    ticketUrl: 'https://example.com/tickets/workshop-getting-started',
    priceLabel: '$25',
    status: 'scheduled',
    tags: ['workshop'],
    featured: false
  },
  {
    id: 'seed-evt-03',
    slug: 'quarterly-showcase',
    title: 'Quarterly Showcase',
    summary: 'Highlights from the past quarter — free and open to the public.',
    description:
      'A curated walkthrough of recent work, followed by an audience Q&A. Doors open 15 minutes before the start.',
    startsAt: iso(42, 19),
    endsAt: iso(42, 21),
    venueName: '[REPLACE_WITH_VENUE_NAME]',
    priceLabel: 'Free',
    status: 'scheduled',
    tags: ['showcase', 'community']
  }
];

export const seedListings: Listing[] = [
  {
    id: 'seed-lst-01',
    slug: 'flagship-service',
    title: 'Flagship Service',
    summary: 'The core offering — a deep, end-to-end engagement.',
    description:
      'A multi-week engagement tailored to your goals. Includes kickoff, scoped delivery phases, and a wrap-up review. Ideal for teams ready to commit.',
    priceLabel: 'From $2,500',
    location: '[REPLACE_WITH_SERVICE_LOCATION]',
    category: 'service',
    tags: ['flagship'],
    status: 'available',
    featured: true,
    createdAt: iso(-30, 12)
  },
  {
    id: 'seed-lst-02',
    slug: 'starter-package',
    title: 'Starter Package',
    summary: 'A low-commitment way to see if we are a fit.',
    description:
      'A single session (up to two hours) focused on a single problem or question. Outcome: a short written recap with recommendations.',
    priceLabel: '$250',
    location: 'Remote or on-site',
    category: 'service',
    status: 'available',
    createdAt: iso(-14, 12)
  },
  {
    id: 'seed-lst-03',
    slug: 'ongoing-retainer',
    title: 'Ongoing Retainer',
    summary: 'Monthly support with a guaranteed response window.',
    description:
      'A flexible retainer for teams that want continuous access. Includes scheduled reviews and priority response on support questions.',
    priceLabel: 'From $1,200 / mo',
    location: 'Remote',
    category: 'service',
    status: 'available',
    createdAt: iso(-60, 12)
  }
];

export const seedPages: Page[] = [
  {
    id: 'seed-page-about',
    slug: 'about',
    title: 'About',
    summary: 'Who we are and what we do.',
    blocks: [
      {
        kind: 'prose',
        markdown:
          '[REPLACE_WITH_BUSINESS_NAME] helps [REPLACE_WITH_AUDIENCE] [REPLACE_WITH_OUTCOME]. Founded in [REPLACE_WITH_FOUNDING_YEAR], we work with clients across [REPLACE_WITH_SERVICE_AREA].\n\nOur approach is straightforward: we listen, we scope, we deliver. Every engagement starts with a short discovery call so we can be honest about fit before anyone writes a cheque.'
      },
      {
        kind: 'cta',
        heading: 'Have a project in mind?',
        body: 'Send us the rough shape of it — we reply within a couple of business days.',
        href: '/contact',
        label: 'Get in touch'
      }
    ]
  }
];
