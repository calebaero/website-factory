import { site } from './site';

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

  const formattedTitle = (() => {
    if (args.rawTitle) return clampTitle(args.rawTitle);
    if (isHome) {
      return clampTitle(
        site.seo.homeTitleFormat
          .replace('{business}', site.business.name)
          .replace('{tagline}', site.business.tagline),
      );
    }
    const page = args.title ?? site.business.name;
    return clampTitle(
      site.seo.defaultTitleFormat
        .replace('{page}', page)
        .replace('{business}', site.business.name),
    );
  })();

  const rawDescription = args.description ?? site.business.shortDescription;
  const description = clampDescription(rawDescription);

  const canonicalUrl = new URL(args.pathname || '/', args.siteUrl);
  const ogImageUrl = new URL(
    args.ogImage ?? site.seo.defaultOgImage,
    args.siteUrl,
  );

  return {
    title: formattedTitle,
    description,
    canonical: canonicalUrl,
    ogImage: ogImageUrl,
    ogType: args.ogType ?? (isHome ? 'website' : 'article'),
    robots: args.robots ?? 'index',
    locale: site.seo.locale,
    twitterHandle: site.seo.twitterHandle,
  };
}

export function describeTitleForHeading(pageTitle: string): string {
  // Used where the page h1 text differs from the <title> — keep primary phrase first.
  return pageTitle.split('—')[0]?.trim() ?? pageTitle;
}
