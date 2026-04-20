/**
 * Adapter factory. Called once per request from hooks.server.ts — picks the
 * right implementation for each adapter based on feature flags + env vars.
 *
 *   data      → Supabase when creds present, Memory otherwise
 *   auth      → Supabase when features.auth && creds present, Noop otherwise
 *   storage   → Supabase when creds present, Noop otherwise
 *   payments  → Stripe when features.payments && STRIPE_SECRET_KEY present, Noop otherwise
 *
 * The result is attached to `locals.adapters` so every route call ends up
 * with a real, working adapter — even if it's the no-op variant.
 */

import type { Cookies } from '@sveltejs/kit';
import type { FeatureFlags } from '$lib/features';

import type { DataAdapter } from './data';
import type { AuthAdapter } from './auth';
import type { StorageAdapter } from './storage';
import type { PaymentsAdapter } from './payments';

import { createRequestClient } from '$lib/server/data/supabase/client';
import { SupabaseDataAdapter } from '$lib/server/data/supabase/repository';
import { MemoryDataAdapter } from '$lib/server/data/memory/repository';
import { SupabaseAuthAdapter } from '$lib/server/auth/supabase';
import { NoopAuthAdapter } from '$lib/server/auth/noop';
import { SupabaseStorageAdapter } from '$lib/server/storage/supabase';
import { NoopStorageAdapter } from '$lib/server/storage/noop';
import { createStripeAdapter } from '$lib/server/payments/stripe';
import { noopPayments } from '$lib/server/payments/noop';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface ResolveAdaptersInput {
  features: FeatureFlags;
  env: {
    PUBLIC_SUPABASE_URL?: string;
    PUBLIC_SUPABASE_ANON_KEY?: string;
    STRIPE_SECRET_KEY?: string;
    STRIPE_WEBHOOK_SECRET?: string;
  };
  cookies: Cookies;
  fetch: typeof fetch;
}

export interface ResolvedAdapters {
  supabase: SupabaseClient | null;
  data: DataAdapter;
  auth: AuthAdapter;
  storage: StorageAdapter;
  payments: PaymentsAdapter;
}

export async function resolveAdapters(input: ResolveAdaptersInput): Promise<ResolvedAdapters> {
  const supabase = createRequestClient({
    env: { url: input.env.PUBLIC_SUPABASE_URL, anonKey: input.env.PUBLIC_SUPABASE_ANON_KEY },
    cookies: input.cookies,
    fetch: input.fetch
  });

  const data: DataAdapter = supabase
    ? new SupabaseDataAdapter(supabase)
    : new MemoryDataAdapter();

  const auth: AuthAdapter =
    input.features.auth && supabase ? new SupabaseAuthAdapter(supabase) : new NoopAuthAdapter();

  const storage: StorageAdapter = supabase
    ? new SupabaseStorageAdapter(supabase)
    : new NoopStorageAdapter();

  let payments: PaymentsAdapter = noopPayments;
  if (input.features.payments && input.env.STRIPE_SECRET_KEY) {
    const stripeAdapter = await createStripeAdapter({
      secretKey: input.env.STRIPE_SECRET_KEY,
      webhookSecret: input.env.STRIPE_WEBHOOK_SECRET
    });
    if (stripeAdapter) payments = stripeAdapter;
  }

  return { supabase, data, auth, storage, payments };
}

/* Re-export adapter types so `$adapters` alone is a stable import surface. */
export type { DataAdapter } from './data';
export type { AuthAdapter } from './auth';
export type { StorageAdapter } from './storage';
export type { PaymentsAdapter } from './payments';
