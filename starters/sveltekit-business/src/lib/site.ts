import fallback from './content/site.fallback.json';

export interface NavLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface FooterColumn {
  heading: string;
  links: NavLink[];
}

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
    };
    hours?: { days: string; open: string; close: string }[];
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
}

export const fallbackSite: SiteProfile = fallback as SiteProfile;

export function socialLinks(site: SiteProfile): { platform: string; url: string }[] {
  return Object.entries(site.social)
    .filter(([, url]) => typeof url === 'string' && url.length > 0)
    .map(([platform, url]) => ({ platform, url }));
}

export function formattedAddress(site: SiteProfile): string {
  const a = site.contact.address;
  return [a.street, `${a.locality}, ${a.region} ${a.postalCode}`, a.country]
    .filter(Boolean)
    .join(', ');
}
