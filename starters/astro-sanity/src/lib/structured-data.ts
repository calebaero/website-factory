import type { SiteProfile } from './site';
import { formattedAddressFor, socialLinksFor } from './site';

interface OrganizationArgs {
  site: SiteProfile;
  siteUrl: URL;
}

export function organizationJsonLd({ site, siteUrl }: OrganizationArgs): Record<string, unknown> {
  const logo = new URL(site.business.logo.light, siteUrl).toString();

  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type':
      site.serviceArea.scope === 'local' || site.serviceArea.scope === 'regional'
        ? 'LocalBusiness'
        : 'Organization',
    name: site.business.name,
    url: siteUrl.toString(),
    logo,
    description: site.business.shortDescription,
  };

  const sameAs = socialLinksFor(site).map((l) => l.url);
  if (sameAs.length > 0) base.sameAs = sameAs;

  if (site.contact.email) base.email = site.contact.email;
  if (site.contact.phone) base.telephone = site.contact.phone;

  const a = site.contact.address;
  if (a.street && a.locality) {
    base.address = {
      '@type': 'PostalAddress',
      streetAddress: a.street,
      addressLocality: a.locality,
      addressRegion: a.region,
      postalCode: a.postalCode,
      addressCountry: a.country,
    };
  }

  if (site.contact.hours && site.contact.hours.length > 0) {
    const open = site.contact.hours.filter((h) => !h.closed && h.open && h.close);
    if (open.length > 0) {
      base.openingHoursSpecification = open.map((h) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: h.days,
        opens: h.open,
        closes: h.close,
      }));
    }
  }

  if (site.serviceArea.scope !== 'global' && (site.serviceArea.cities?.length || site.serviceArea.regions?.length)) {
    base.areaServed = [
      ...(site.serviceArea.cities ?? []).map((name) => ({ '@type': 'City', name })),
      ...(site.serviceArea.regions ?? []).map((name) => ({ '@type': 'AdministrativeArea', name })),
    ];
  }

  return base;
}

interface BreadcrumbArgs {
  siteUrl: URL;
  trail: { name: string; href: string }[];
}

export function breadcrumbJsonLd({ siteUrl, trail }: BreadcrumbArgs): Record<string, unknown> | null {
  if (trail.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: new URL(item.href, siteUrl).toString(),
    })),
  };
}

interface FaqArgs {
  items: { question: string; answer: string }[];
}

export function faqJsonLd({ items }: FaqArgs): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

interface ArticleArgs {
  siteUrl: URL;
  site: SiteProfile;
  title: string;
  description: string;
  pathname: string;
  publishedAt?: string;
  authorName?: string;
  imageUrl?: string | null;
}

export function articleJsonLd({
  siteUrl,
  site,
  title,
  description,
  pathname,
  publishedAt,
  authorName,
  imageUrl,
}: ArticleArgs): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    datePublished: publishedAt,
    author: authorName ? { '@type': 'Person', name: authorName } : undefined,
    publisher: {
      '@type': 'Organization',
      name: site.business.name,
      logo: new URL(site.business.logo.light, siteUrl).toString(),
    },
    mainEntityOfPage: new URL(pathname, siteUrl).toString(),
    image: imageUrl ?? new URL(site.seo.defaultOgImage, siteUrl).toString(),
  };
}

export { formattedAddressFor as addressDisplay };
