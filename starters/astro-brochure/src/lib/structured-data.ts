import { site, formattedAddress, socialLinks } from './site';

interface OrganizationArgs {
  siteUrl: URL;
}

export function organizationJsonLd({ siteUrl }: OrganizationArgs): Record<string, unknown> {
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

  const sameAs = socialLinks().map((l) => l.url);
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
    base.openingHoursSpecification = site.contact.hours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days,
      opens: h.open,
      closes: h.close,
    }));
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

export const addressDisplay = formattedAddress;
