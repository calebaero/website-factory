import type { SupabaseClient, Session, User } from '@supabase/supabase-js';
import type { SiteProfile } from '$lib/site';
import type { DataAdapter } from '$adapters/data';
import type { AuthAdapter } from '$adapters/auth';
import type { StorageAdapter } from '$adapters/storage';
import type { PaymentsAdapter } from '$adapters/payments';
import type { FeatureFlags } from '$lib/features';

declare global {
  namespace App {
    interface Locals {
      /** Request-scoped Supabase client. Null in offline mode. */
      supabase: SupabaseClient | null;
      /** Authenticated user for the request, or null. */
      user: User | null;
      /** Session for the request, or null. */
      session: Session | null;
      /** Data/auth/storage/payments adapters, keyed on feature flags. */
      adapters: {
        data: DataAdapter;
        auth: AuthAdapter;
        storage: StorageAdapter;
        payments: PaymentsAdapter;
      };
      /** Effective feature-flag state for this request. */
      features: FeatureFlags;
      /** Merged site profile (CMS/config → fallback). */
      site: SiteProfile;
    }

    interface PageData {
      user: User | null;
      session: Session | null;
      features: FeatureFlags;
      site: SiteProfile;
    }

    // interface Error {}
    // interface Platform {}
  }
}

export {};
