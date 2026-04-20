import type { SiteProfile } from './site';
import type { SanityImageAsset } from './images';
import { imageUrl } from './images';

export interface PageSeo {
  title: string;
  description: string;
  canonical: URL;
  ogImage: URL;
  ogType?: 'website' | 'article' | 'event' | 'product';
  robots?: 'index' | 'noindex';
  locale?: string;
  twitterHandle?: string;
}

interface BuildArgs {
  site: SiteProfile;
  /** Absolute site URL (Astro.site in pages). */
  siteUrl: URL;
  /** Request pathname, e.g. "/about". */
  pathname: string;
  /** Page-specific title clause (omit business name — helper adds it). */
  title?: string;
  /** 120–160 char description. */
  description?: string;
  /** Path (from /) or absolute URL for the OG image. */
  ogImage?: string;
  ogType?: PageSeo['ogType'];
  robots?: PageSeo['robots'];
  /** Force-use a pre-formatted <title>; skips the formatter. */
  rawTitle?: string;
  /** Per-page SEO overrides from Sanity (seoFields shape). */
  seoOverrides?: {
    title?: string;
    description?: string;
    ogImage?: SanityImageAsset;
    robots?: PageSeo['robots'];
    canonicalOverride?: string;
  };
}

const clampTitle = (title: string): string => {
  if (title.length <= 65) return title;
  return `${title.slice(0, 62).trimEnd()}…`;
};

const clampDescription = (description: string): string => {
  const trimmed = description.trim();
  if (trimmed.length <= 160) return trimmed;
  return `${trimmed.slice(0, 157).trimEnd()}…`;
};

export function buildSeo(args: BuildArgs): PageSeo {
  const isHome = args.pathname === '/' || args.pathname === '';
  const overrides = args.seoOverrides ?? {};

  const formattedTitle = (() => {
    if (overrides.title) return clampTitle(overrides.title);
    if (args.rawTitle) return clampTitle(args.rawTitle);
    if (isHome) {
      return clampTitle(
        args.site.seo.homeTitleFormat
          .replace('{business}', args.site.business.name)
          .replace('{tagline}', args.site.business.tagline),
      );
    }
    const page = args.title ?? args.site.business.name;
    return clampTitle(
      args.site.seo.defaultTitleFormat
        .replace('{page}', page)
        .replace('{business}', args.site.business.name),
    );
  })();

  const rawDescription =
    overrides.description ?? args.description ?? args.site.business.shortDescription;
  const description = clampDescription(rawDescription);

  const canonicalUrl = overrides.canonicalOverride
    ? new URL(overrides.canonicalOverride)
    : new URL(args.pathname || '/', args.siteUrl);

  const overrideOg = imageUrl(overrides.ogImage as never, { width: 1200, height: 630 });
  const ogImageUrl = overrideOg
    ? new URL(overrideOg)
    : new URL(args.ogImage ?? args.site.seo.defaultOgImage, args.siteUrl);

  return {
    title: formattedTitle,
    description,
    canonical: canonicalUrl,
    ogImage: ogImageUrl,
    ogType: args.ogType ?? (isHome ? 'website' : 'article'),
    robots: overrides.robots ?? args.robots ?? 'index',
    locale: args.site.seo.locale,
    twitterHandle: args.site.seo.twitterHandle,
  };
}

export function describeTitleForHeading(pageTitle: string): string {
  return pageTitle.split('—')[0]?.trim() ?? pageTitle;
}
