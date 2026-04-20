/**
 * Feature flags — the single source of truth for which modules are active.
 *
 * Flags are read from public env vars at request time. Routes, navigation,
 * and adapters consult this shape to decide whether to render / respond.
 * The plugin's scaffold-site skill writes .env.local from site-plan.featuresEnabled.
 *
 * A module whose flag is false:
 *   - is hidden from navigation,
 *   - returns 404 for its routes,
 *   - skips adapter wiring (so missing credentials do not crash the build).
 *
 * Add a new flag by (1) adding the field below, (2) reading it in load(),
 * (3) honoring it in routes / layouts / adapters, (4) documenting it in
 * starter.json#features and README.
 */

export interface FeatureFlags {
  events: boolean;
  listings: boolean;
  inquiries: boolean;
  auth: boolean;
  payments: boolean;
}

export const DEFAULT_FEATURES: FeatureFlags = {
  events: true,
  listings: true,
  inquiries: true,
  auth: false,
  payments: false
};

/**
 * Read feature flags from the passed env bag. Accepts $env/dynamic/public
 * output so the flags reflect the running environment, not a build snapshot.
 */
export function resolveFeatures(env: Record<string, string | undefined>): FeatureFlags {
  return {
    events:    parseFlag(env.PUBLIC_FEATURE_EVENTS,    DEFAULT_FEATURES.events),
    listings:  parseFlag(env.PUBLIC_FEATURE_LISTINGS,  DEFAULT_FEATURES.listings),
    inquiries: parseFlag(env.PUBLIC_FEATURE_INQUIRIES, DEFAULT_FEATURES.inquiries),
    auth:      parseFlag(env.PUBLIC_FEATURE_AUTH,      DEFAULT_FEATURES.auth),
    payments:  parseFlag(env.PUBLIC_FEATURE_PAYMENTS,  DEFAULT_FEATURES.payments)
  };
}

function parseFlag(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'on' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'off' || v === 'no' || v === '') return false;
  return fallback;
}

export function featureNavFilter(features: FeatureFlags) {
  return (link: { href: string }) => {
    if (link.href.startsWith('/events') && !features.events) return false;
    if (link.href.startsWith('/listings') && !features.listings) return false;
    if (link.href.startsWith('/contact') && !features.inquiries) return false;
    if (link.href.startsWith('/account') && !features.auth) return false;
    return true;
  };
}
