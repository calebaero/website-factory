import type { SiteProfile } from './site';
import type { Event, Listing } from './domain/models';
import { socialLinks } from './site';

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
    description: site.business.shortDescription
  };

  const sameAs = socialLinks(site).map((l) => l.url);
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
      addressCountry: a.country
    };
  }

  if (site.contact.hours && site.contact.hours.length > 0) {
    base.openingHoursSpecification = site.contact.hours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days,
      opens: h.open,
      closes: h.close
    }));
  }

  if (
    site.serviceArea.scope !== 'global' &&
    (site.serviceArea.cities?.length || site.serviceArea.regions?.length)
  ) {
    base.areaServed = [
      ...(site.serviceArea.cities ?? []).map((name) => ({ '@type': 'City', name })),
      ...(site.serviceArea.regions ?? []).map((name) => ({ '@type': 'AdministrativeArea', name }))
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
      item: new URL(item.href, siteUrl).toString()
    }))
  };
}

interface EventJsonLdArgs {
  event: Event;
  site: SiteProfile;
  siteUrl: URL;
}

export function eventJsonLd({ event, site, siteUrl }: EventJsonLdArgs): Record<string, unknown> {
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    startDate: event.startsAt,
    eventStatus: statusToSchemaUrl(event.status),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    organizer: {
      '@type': 'Organization',
      name: site.business.name,
      url: siteUrl.toString()
    }
  };

  if (event.endsAt) base.endDate = event.endsAt;
  if (event.description) base.description = event.description;
  if (event.heroImageUrl) base.image = [event.heroImageUrl];

  if (event.venueName || event.venueAddress) {
    base.location = {
      '@type': 'Place',
      name: event.venueName ?? site.business.name,
      ...(event.venueAddress && { address: event.venueAddress })
    };
  }

  if (event.ticketUrl) {
    base.offers = {
      '@type': 'Offer',
      url: event.ticketUrl,
      availability: 'https://schema.org/InStock',
      ...(event.priceLabel && { price: event.priceLabel })
    };
  }

  return base;
}

function statusToSchemaUrl(status: Event['status']): string {
  switch (status) {
    case 'cancelled':
      return 'https://schema.org/EventCancelled';
    case 'postponed':
      return 'https://schema.org/EventPostponed';
    case 'moved-online':
      return 'https://schema.org/EventMovedOnline';
    default:
      return 'https://schema.org/EventScheduled';
  }
}

interface ListingJsonLdArgs {
  listing: Listing;
  site: SiteProfile;
  siteUrl: URL;
}

export function listingJsonLd({ listing, site, siteUrl }: ListingJsonLdArgs): Record<string, unknown> {
  // Generic Product shape — specialize in a per-domain helper if listings are
  // real-estate (RealEstateListing) or directory entries (LocalBusiness).
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    url: new URL(`/listings/${listing.slug}`, siteUrl).toString(),
    description: listing.summary ?? ''
  };

  if (listing.heroImageUrl) base.image = [listing.heroImageUrl];
  if (listing.priceLabel) {
    base.offers = {
      '@type': 'Offer',
      priceSpecification: {
        '@type': 'PriceSpecification',
        price: listing.priceLabel
      }
    };
  }
  if (listing.location) {
    base.areaServed = { '@type': 'Place', name: listing.location };
  }
  base.brand = { '@type': 'Brand', name: site.business.name };

  return base;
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
        text: item.answer
      }
    }))
  };
}
