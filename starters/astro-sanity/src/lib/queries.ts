/**
 * GROQ queries — one place to edit when a document schema gains a field.
 * Projections shape Sanity documents into the types the front-end expects,
 * keeping every page/component free of GROQ syntax.
 *
 * Reference helpers use `->` to dereference, and slugs use
 * `"slug": slug.current` so callers get a plain string.
 */

const navLinkProjection = `
  label,
  href,
  external,
  description
`;

const imageProjection = `
  asset,
  alt,
  caption,
  hotspot,
  crop
`;

const ctaProjection = `
  label,
  href,
  variant,
  external
`;

const seoProjection = `
  title,
  description,
  robots,
  canonicalOverride,
  "ogImage": ogImage{${imageProjection}}
`;

export const siteSettingsQuery = `
*[_type == "siteSettings"][0]{
  businessName,
  legalName,
  tagline,
  shortDescription,
  foundingYear,
  "logo": logo{${imageProjection}},
  email,
  phone,
  "address": address{
    street, locality, region, postalCode, country, mapUrl
  },
  "hours": hours[]{
    days, open, close, closed, note
  },
  "serviceArea": serviceArea{
    scope, cities, regions
  },
  "social": social{
    instagram, facebook, linkedin, twitter, youtube, tiktok, github,
    "other": other[]{label, url}
  },
  "primaryNav": primaryNav[]{${navLinkProjection}},
  "footerNav": footerNav{
    columns[]{
      heading,
      "links": links[]{${navLinkProjection}}
    }
  },
  "primaryCta": primaryCta{${ctaProjection}},
  "secondaryCta": secondaryCta{${ctaProjection}},
  "seo": seo{${seoProjection}},
  motionLevel,
  featureFlags
}
`;

export const homePageQuery = `
*[_type == "homePage"][0]{
  "hero": hero{
    eyebrow, title, lead,
    "image": image{${imageProjection}},
    "primaryCta": primaryCta{${ctaProjection}},
    "secondaryCta": secondaryCta{${ctaProjection}}
  },
  "sections": sections[]{
    variant, eyebrow, heading, lead, background,
    body,
    "image": image{${imageProjection}},
    "features": features[]{
      title, description, icon,
      "link": link{${navLinkProjection}}
    },
    quote, quoteAttribution,
    "logos": logos[]{
      "image": image{${imageProjection}},
      link
    },
    "primaryCta": primaryCta{${ctaProjection}}
  },
  "featuredServices": featuredServices[]->{
    _id,
    title,
    "slug": slug.current,
    summary,
    icon,
    "heroImage": heroImage{${imageProjection}},
    priceLabel,
    "cta": cta{${ctaProjection}}
  },
  showTestimonials,
  "seo": seo{${seoProjection}}
}
`;

export const pagesQuery = `
*[_type == "page" && !(_id in path("drafts.**"))]{
  _id,
  title,
  "slug": slug.current,
  summary,
  "heroImage": heroImage{${imageProjection}},
  body,
  "sections": sections[]{
    variant, eyebrow, heading, lead, background,
    body,
    "image": image{${imageProjection}},
    "features": features[]{
      title, description, icon,
      "link": link{${navLinkProjection}}
    },
    quote, quoteAttribution,
    "logos": logos[]{
      "image": image{${imageProjection}},
      link
    },
    "primaryCta": primaryCta{${ctaProjection}}
  },
  showInPrimaryNav,
  navLabel,
  navOrder,
  "seo": seo{${seoProjection}}
} | order(navOrder asc, title asc)
`;

export const pageBySlugQuery = `
*[_type == "page" && slug.current == $slug][0]{
  _id,
  title,
  "slug": slug.current,
  summary,
  "heroImage": heroImage{${imageProjection}},
  body,
  "sections": sections[]{
    variant, eyebrow, heading, lead, background,
    body,
    "image": image{${imageProjection}},
    "features": features[]{
      title, description, icon,
      "link": link{${navLinkProjection}}
    },
    quote, quoteAttribution,
    "logos": logos[]{
      "image": image{${imageProjection}},
      link
    },
    "primaryCta": primaryCta{${ctaProjection}}
  },
  "seo": seo{${seoProjection}}
}
`;

export const servicesQuery = `
*[_type == "service" && draft != true]{
  _id,
  title,
  "slug": slug.current,
  summary,
  icon,
  "heroImage": heroImage{${imageProjection}},
  body,
  priceLabel,
  "cta": cta{${ctaProjection}},
  order,
  "seo": seo{${seoProjection}}
} | order(order asc, title asc)
`;

export const serviceBySlugQuery = `
*[_type == "service" && slug.current == $slug && draft != true][0]{
  _id,
  title,
  "slug": slug.current,
  summary,
  icon,
  "heroImage": heroImage{${imageProjection}},
  body,
  priceLabel,
  "cta": cta{${ctaProjection}},
  "seo": seo{${seoProjection}}
}
`;

export const postsQuery = `
*[_type == "post" && !(_id in path("drafts.**")) && draft != true && defined(publishedAt) && publishedAt <= now()]{
  _id,
  title,
  "slug": slug.current,
  excerpt,
  "heroImage": heroImage{${imageProjection}},
  publishedAt,
  tags,
  featured,
  "author": author->{
    name,
    "slug": slug.current,
    role,
    "avatar": avatar{${imageProjection}}
  }
} | order(publishedAt desc)
`;

export const postBySlugQuery = `
*[_type == "post" && slug.current == $slug && draft != true][0]{
  _id,
  title,
  "slug": slug.current,
  excerpt,
  "heroImage": heroImage{${imageProjection}},
  body,
  publishedAt,
  tags,
  "author": author->{
    name,
    "slug": slug.current,
    role,
    bio,
    "avatar": avatar{${imageProjection}}
  },
  "seo": seo{${seoProjection}}
}
`;

export const testimonialsQuery = `
*[_type == "testimonial"]{
  _id,
  quote,
  author,
  role,
  org,
  "avatar": avatar{${imageProjection}},
  featured,
  order
} | order(order asc, author asc)
`;

export const faqItemsQuery = `
*[_type == "faqItem"]{
  _id,
  question,
  answer,
  tag,
  order
} | order(order asc, question asc)
`;

export const galleryQuery = `
*[_type == "galleryImage"]{
  _id,
  "image": image{${imageProjection}},
  caption,
  category,
  featured,
  order
} | order(order asc)
`;

export const teamQuery = `
*[_type == "teamMember"]{
  _id,
  name,
  "slug": slug.current,
  role,
  bio,
  "photo": photo{${imageProjection}},
  social,
  featured,
  order
} | order(order asc, name asc)
`;
