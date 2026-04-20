import fallback from '../content/site.fallback.json';
import { fetchFromSanity, isSanityConfigured } from './sanity';
import { siteSettingsQuery } from './queries';
import type { SanityImageAsset } from './images';
import { imageUrl } from './images';

/**
 * Unified site profile shape used throughout the front-end. Keep this stable
 * — schemas above and fallback JSON below both normalise into it. The
 * scaffold step may overwrite only values inside the fallback JSON when the
 * site owner has not yet configured Sanity credentials.
 */
export interface SiteProfile {
  business: {
    name: string;
    legalName?: string;
    tagline: string;
    shortDescription: string;
    foundingYear?: number;
    logo: { light: string; dark?: string; alt: string };
  };
  contact: {
    email: string;
    phone?: string;
    address: {
      street: string;
      locality: string;
      region: string;
      postalCode: string;
      country: string;
      mapUrl?: string;
    };
    hours?: { days: string; open?: string; close?: string; closed?: boolean; note?: string }[];
  };
  social: Record<string, string>;
  serviceArea: {
    scope: 'local' | 'regional' | 'national' | 'global';
    cities?: string[];
    regions?: string[];
  };
  seo: {
    defaultTitleFormat: string;
    homeTitleFormat: string;
    defaultOgImage: string;
    locale: string;
    twitterHandle?: string;
  };
  nav: {
    primary: NavLink[];
    footer: { columns: FooterColumn[] };
  };
  cta: {
    primary: NavLink;
    secondary?: NavLink;
  };
  features: Record<string, boolean>;
  motionLevel: 'none' | 'subtle' | 'moderate' | 'expressive';
  /** True when the profile came from Sanity; false when it's the offline fallback. */
  source: 'sanity' | 'fallback';
}

export interface NavLink {
  label: string;
  href: string;
  external?: boolean;
  description?: string;
}

export interface FooterColumn {
  heading: string;
  links: NavLink[];
}

interface SanitySiteSettings {
  businessName?: string;
  legalName?: string;
  tagline?: string;
  shortDescription?: string;
  foundingYear?: number;
  logo?: SanityImageAsset;
  email?: string;
  phone?: string;
  address?: {
    street?: string;
    locality?: string;
    region?: string;
    postalCode?: string;
    country?: string;
    mapUrl?: string;
  };
  hours?: { days: string; open?: string; close?: string; closed?: boolean; note?: string }[];
  serviceArea?: {
    scope?: SiteProfile['serviceArea']['scope'];
    cities?: string[];
    regions?: string[];
  };
  social?: Record<string, string | { label: string; url: string }[] | undefined>;
  primaryNav?: NavLink[];
  footerNav?: { columns?: FooterColumn[] };
  primaryCta?: { label: string; href: string; external?: boolean };
  secondaryCta?: { label: string; href: string; external?: boolean };
  seo?: {
    title?: string;
    description?: string;
    ogImage?: SanityImageAsset;
  };
  motionLevel?: SiteProfile['motionLevel'];
  featureFlags?: Record<string, boolean>;
}

const fallbackProfile: SiteProfile = { ...(fallback as unknown as SiteProfile), source: 'fallback' };

function normalizeSocial(input: SanitySiteSettings['social']): Record<string, string> {
  const base = { ...(fallbackProfile.social) };
  if (!input) return base;
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === 'string') base[key] = value;
  }
  return base;
}

function mergeFromSanity(settings: SanitySiteSettings): SiteProfile {
  const business = {
    name: settings.businessName?.trim() || fallbackProfile.business.name,
    legalName: settings.legalName?.trim() || fallbackProfile.business.legalName,
    tagline: settings.tagline?.trim() || fallbackProfile.business.tagline,
    shortDescription: settings.shortDescription?.trim() || fallbackProfile.business.shortDescription,
    foundingYear: settings.foundingYear ?? fallbackProfile.business.foundingYear,
    logo: {
      light:
        imageUrl(settings.logo as never, { width: 400 }) ?? fallbackProfile.business.logo.light,
      dark: fallbackProfile.business.logo.dark,
      alt: settings.logo?.alt?.trim() || fallbackProfile.business.logo.alt,
    },
  };

  const address = {
    street: settings.address?.street ?? fallbackProfile.contact.address.street,
    locality: settings.address?.locality ?? fallbackProfile.contact.address.locality,
    region: settings.address?.region ?? fallbackProfile.contact.address.region,
    postalCode: settings.address?.postalCode ?? fallbackProfile.contact.address.postalCode,
    country: settings.address?.country ?? fallbackProfile.contact.address.country,
    mapUrl: settings.address?.mapUrl,
  };

  const nav = {
    primary:
      settings.primaryNav && settings.primaryNav.length > 0
        ? settings.primaryNav
        : fallbackProfile.nav.primary,
    footer: {
      columns:
        settings.footerNav?.columns && settings.footerNav.columns.length > 0
          ? settings.footerNav.columns
          : fallbackProfile.nav.footer.columns,
    },
  };

  const cta = {
    primary: settings.primaryCta
      ? { label: settings.primaryCta.label, href: settings.primaryCta.href, external: settings.primaryCta.external }
      : fallbackProfile.cta.primary,
    secondary: settings.secondaryCta
      ? { label: settings.secondaryCta.label, href: settings.secondaryCta.href, external: settings.secondaryCta.external }
      : fallbackProfile.cta.secondary,
  };

  return {
    business,
    contact: {
      email: settings.email?.trim() || fallbackProfile.contact.email,
      phone: settings.phone?.trim() || fallbackProfile.contact.phone,
      address,
      hours: settings.hours && settings.hours.length > 0 ? settings.hours : fallbackProfile.contact.hours,
    },
    social: normalizeSocial(settings.social),
    serviceArea: {
      scope: settings.serviceArea?.scope ?? fallbackProfile.serviceArea.scope,
      cities: settings.serviceArea?.cities ?? fallbackProfile.serviceArea.cities,
      regions: settings.serviceArea?.regions ?? fallbackProfile.serviceArea.regions,
    },
    seo: {
      defaultTitleFormat: fallbackProfile.seo.defaultTitleFormat,
      homeTitleFormat: fallbackProfile.seo.homeTitleFormat,
      defaultOgImage:
        imageUrl(settings.seo?.ogImage as never, { width: 1200, height: 630 }) ??
        fallbackProfile.seo.defaultOgImage,
      locale: fallbackProfile.seo.locale,
      twitterHandle: fallbackProfile.seo.twitterHandle,
    },
    nav,
    cta,
    features: { ...fallbackProfile.features, ...(settings.featureFlags ?? {}) },
    motionLevel: settings.motionLevel ?? fallbackProfile.motionLevel,
    source: 'sanity',
  };
}

let cached: SiteProfile | null = null;

/**
 * Load the site profile — Sanity when credentials are present, otherwise
 * the local fallback. The result is memoised for the lifetime of the build.
 */
export async function getSite(): Promise<SiteProfile> {
  if (cached) return cached;

  if (!isSanityConfigured()) {
    cached = fallbackProfile;
    return cached;
  }

  const settings = await fetchFromSanity<SanitySiteSettings | null>(siteSettingsQuery);
  cached = settings ? mergeFromSanity(settings) : fallbackProfile;
  return cached;
}

export function socialLinksFor(site: SiteProfile): { platform: string; url: string }[] {
  return Object.entries(site.social)
    .filter(([, url]) => typeof url === 'string' && url.length > 0)
    .map(([platform, url]) => ({ platform, url }));
}

export function formattedAddressFor(site: SiteProfile): string {
  const a = site.contact.address;
  return [a.street, `${a.locality}, ${a.region} ${a.postalCode}`, a.country]
    .filter(Boolean)
    .join(', ');
}
