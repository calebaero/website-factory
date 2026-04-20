import type { SiteProfile } from './site';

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
  /** Absolute site URL (e.g. new URL(event.url.origin)). */
  siteUrl: URL;
  /** Request pathname, e.g. "/events/fall-concert". */
  pathname: string;
  title?: string;
  description?: string;
  ogImage?: string;
  ogType?: PageSeo['ogType'];
  robots?: PageSeo['robots'];
  /** Pre-formatted <title>; skips the formatter. */
  rawTitle?: string;
}

export const clampTitle = (title: string): string => {
  if (title.length <= 65) return title;
  return `${title.slice(0, 62).trimEnd()}…`;
};

export const clampDescription = (description: string): string => {
  const trimmed = description.trim();
  if (trimmed.length <= 160) return trimmed;
  return `${trimmed.slice(0, 157).trimEnd()}…`;
};

export function buildSeo(args: BuildArgs): PageSeo {
  const { site } = args;
  const isHome = args.pathname === '/' || args.pathname === '';

  const formattedTitle = (() => {
    if (args.rawTitle) return clampTitle(args.rawTitle);
    if (isHome) {
      return clampTitle(
        site.seo.homeTitleFormat
          .replace('{business}', site.business.name)
          .replace('{tagline}', site.business.tagline)
      );
    }
    const page = args.title ?? site.business.name;
    return clampTitle(
      site.seo.defaultTitleFormat
        .replace('{page}', page)
        .replace('{business}', site.business.name)
    );
  })();

  const rawDescription = args.description ?? site.business.shortDescription;
  const description = clampDescription(rawDescription);

  const canonical = new URL(args.pathname || '/', args.siteUrl);
  const ogImage = new URL(args.ogImage ?? site.seo.defaultOgImage, args.siteUrl);

  return {
    title: formattedTitle,
    description,
    canonical,
    ogImage,
    ogType: args.ogType ?? (isHome ? 'website' : 'article'),
    robots: args.robots ?? 'index',
    locale: site.seo.locale,
    twitterHandle: site.seo.twitterHandle
  };
}
