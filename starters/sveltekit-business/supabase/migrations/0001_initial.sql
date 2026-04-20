-- ============================================================================
-- sveltekit-business — initial schema
--
-- Tables:
--   events     Public-facing event listings
--   listings   Service / product / real-estate listings
--   pages      Generic CMS-style pages (about, terms, etc.)
--   inquiries  Contact-form submissions (write-only for anon, read for auth)
--
-- RLS policy summary:
--   events, listings, pages → anon SELECT (public site content)
--   inquiries               → anon INSERT only (contact form); no anon reads
--   All writes to events / listings / pages require an authenticated user.
--
-- To apply: `pnpm supabase db push` (or paste into the SQL editor).
-- ============================================================================

-- Extensions -----------------------------------------------------------------
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- Helper: updated_at trigger -------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- events
-- ============================================================================
create table if not exists public.events (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title           text not null check (char_length(title) between 1 and 160),
  summary         text,
  description     text,
  hero_image_url  text,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  venue_name      text,
  venue_address   text,
  ticket_url      text,
  price_label     text,
  status          text not null default 'scheduled'
    check (status in ('scheduled', 'cancelled', 'postponed', 'moved-online')),
  tags            text[],
  featured        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists events_starts_at_idx on public.events (starts_at);
create index if not exists events_featured_idx  on public.events (featured) where featured = true;

create trigger events_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

alter table public.events enable row level security;

drop policy if exists "events_anon_select" on public.events;
create policy "events_anon_select" on public.events
  for select to anon using (true);

drop policy if exists "events_auth_all" on public.events;
create policy "events_auth_all" on public.events
  for all to authenticated using (true) with check (true);

-- ============================================================================
-- listings
-- ============================================================================
create table if not exists public.listings (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title           text not null check (char_length(title) between 1 and 160),
  summary         text,
  description     text,
  hero_image_url  text,
  gallery         text[],
  price_label     text,
  location        text,
  category        text,
  tags            text[],
  status          text not null default 'available'
    check (status in ('available', 'reserved', 'sold', 'archived')),
  featured        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists listings_created_at_idx on public.listings (created_at desc);
create index if not exists listings_featured_idx   on public.listings (featured) where featured = true;

create trigger listings_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

alter table public.listings enable row level security;

drop policy if exists "listings_anon_select" on public.listings;
create policy "listings_anon_select" on public.listings
  for select to anon using (status <> 'archived');

drop policy if exists "listings_auth_all" on public.listings;
create policy "listings_auth_all" on public.listings
  for all to authenticated using (true) with check (true);

-- ============================================================================
-- pages
-- ============================================================================
create table if not exists public.pages (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title           text not null,
  summary         text,
  hero_image_url  text,
  blocks          jsonb not null default '[]'::jsonb,
  unlisted        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger pages_updated_at
  before update on public.pages
  for each row execute function public.set_updated_at();

alter table public.pages enable row level security;

drop policy if exists "pages_anon_select" on public.pages;
create policy "pages_anon_select" on public.pages
  for select to anon using (true);

drop policy if exists "pages_auth_all" on public.pages;
create policy "pages_auth_all" on public.pages
  for all to authenticated using (true) with check (true);

-- ============================================================================
-- inquiries
-- ============================================================================
create table if not exists public.inquiries (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  email           text not null,
  phone           text,
  subject         text,
  message         text not null check (char_length(message) between 10 and 4000),
  source          text,
  source_id       text,
  status          text not null default 'new'
    check (status in ('new', 'read', 'replied', 'archived')),
  user_agent      text,
  ip_hash         text,
  created_at      timestamptz not null default now()
);

create index if not exists inquiries_created_at_idx on public.inquiries (created_at desc);
create index if not exists inquiries_status_idx     on public.inquiries (status);

alter table public.inquiries enable row level security;

-- Anonymous visitors may INSERT inquiries from the contact form but never
-- read them back. Inquiry triage happens in the admin UI (authenticated).
drop policy if exists "inquiries_anon_insert" on public.inquiries;
create policy "inquiries_anon_insert" on public.inquiries
  for insert to anon with check (true);

drop policy if exists "inquiries_auth_read" on public.inquiries;
create policy "inquiries_auth_read" on public.inquiries
  for select to authenticated using (true);

drop policy if exists "inquiries_auth_update" on public.inquiries;
create policy "inquiries_auth_update" on public.inquiries
  for update to authenticated using (true) with check (true);

-- ============================================================================
-- Storage buckets (run once in the Supabase dashboard — kept here as a
-- reference). Each bucket is public-read so adapter.getPublicUrl resolves.
-- ============================================================================
-- insert into storage.buckets (id, name, public) values
--   ('events',   'events',   true),
--   ('listings', 'listings', true),
--   ('pages',    'pages',    true)
-- on conflict (id) do nothing;
