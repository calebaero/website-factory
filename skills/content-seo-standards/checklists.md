# Content & SEO — pre-flight checklists

Run these before QA. Each route in `site-plan.routes` must pass its applicable list.

## Every page

- [ ] `<title>` present, 45–65 characters, unique across the site.
- [ ] `<meta name="description">` present, 120–160 characters, ends in a period.
- [ ] `<link rel="canonical">` present and absolute.
- [ ] `<meta name="robots">` present; defaults to `index, follow`.
- [ ] `<meta name="viewport" content="width=device-width, initial-scale=1">` present.
- [ ] Open Graph: `og:title`, `og:description`, `og:image`, `og:type`, `og:url` all set.
- [ ] Twitter card: `twitter:card`, plus `twitter:title` / `twitter:description` / `twitter:image` if the OG image isn't 1:1 → 16:9 suitable.
- [ ] Favicon set linked (32×32, 180×180 apple-touch, 512×512 maskable).
- [ ] Exactly one `<h1>`.
- [ ] No heading-level skips.
- [ ] Every `<img>` has an `alt` attribute (even if `alt=""` for decorative).
- [ ] Above-the-fold images: explicit `width` + `height`, `loading="eager"`, `fetchpriority="high"`.
- [ ] Below-the-fold images: `loading="lazy"`.
- [ ] Internal links use descriptive text, not "click here" / "read more".
- [ ] Page renders without JavaScript for content visibility (brochure/editable_brochure) — progressive enhancement only.

## Home page

- [ ] `<title>` format: `{Business name}: {Tagline or primary keyword}`.
- [ ] Primary keyword from `seoKeywords[0]` appears in `<h1>` or first paragraph.
- [ ] City/region from `serviceArea` appears in `<title>`, footer, and structured data if `serviceArea.scope` is local/regional.
- [ ] JSON-LD `Organization` block present.
- [ ] If local business: JSON-LD `LocalBusiness` (or specific subtype) block present.
- [ ] Featured sections link out to their list pages (e.g. home → /shows, home → /listings).

## Listing / index pages (shows, listings, posts)

- [ ] `<title>` names the collection + business: e.g. `Upcoming Shows — Stillwater Hall`.
- [ ] Canonical points to the unfiltered URL; filtered variants `noindex`.
- [ ] Each item card has an `<h2>` or `<h3>` with the item title, not a generic "Read more" header.
- [ ] Pagination uses `<link rel="next">` / `<link rel="prev">` if paginated.
- [ ] If empty (no items), render a meaningful empty state — not a blank page.

## Detail pages (show, listing, post, event)

- [ ] `<title>` format: `{Item name} — {Collection} — {Business}` or `{Item name} · {Date/Price} · {Business}` for events/listings.
- [ ] Canonical is specific to this item.
- [ ] JSON-LD matches type:
  - event → `Event` with dates, location, offers.
  - listing (real-estate) → `RealEstateListing` with address, price, photos.
  - blog post → `Article` with datePublished, author, image.
- [ ] Breadcrumb rendered on page AND in `BreadcrumbList` JSON-LD.
- [ ] "Back to {collection}" link in the detail layout.
- [ ] Two or more related-item links in-body or in a related section.
- [ ] OG image is item-specific (not the site-wide default).

## Legal pages (privacy, terms, accessibility)

- [ ] Plain English summary at the top.
- [ ] "Last updated" date visible on page.
- [ ] Linked from the footer on every page.
- [ ] `noindex` is NOT set — these should index (Google ranks them for trust signals on some query types).

## Site-wide

- [ ] `/sitemap.xml` present, references every route in `site-plan.routes`.
- [ ] `/robots.txt` present, references sitemap, disallows `/admin`, `/_cms`, `/api`.
- [ ] 404 page exists and is helpful (links back to home and top sections).
- [ ] 301 redirects configured for any known-old URLs (from migration notes in the brief).
- [ ] `hreflang` tags present if `requiredFeatures` includes `multi-language`.
- [ ] Every route URL is lowercase, kebab-case, no trailing slash (except `/`).

## Performance (set by SEO because LCP/CLS affect ranking)

- [ ] LCP image has explicit `sizes` attr and correct `srcset`.
- [ ] No layout shift on initial paint (CLS ≤ 0.05 for brochure/editable_brochure; ≤ 0.1 for app_lite).
- [ ] Fonts: `font-display: swap` and preloaded for the primary face.
- [ ] CSS is critical-path inlined on the home and marketing routes.

## Structured-data snippets — catalogue

Use these exact shapes. Validate against schema.org before shipping.

### `Organization` (every site)

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "{{businessName}}",
  "url": "{{productionUrl}}",
  "logo": "{{productionUrl}}/brand/logo.png",
  "sameAs": ["{{socialUrl1}}", "{{socialUrl2}}"]
}
```

### `LocalBusiness` (serviceArea.scope ∈ local/regional)

```json
{
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "name": "{{businessName}}",
  "url": "{{productionUrl}}",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "{{street}}",
    "addressLocality": "{{city}}",
    "addressRegion": "{{region}}",
    "postalCode": "{{postal}}",
    "addressCountry": "{{country}}"
  },
  "geo": { "@type": "GeoCoordinates", "latitude": 0, "longitude": 0 },
  "telephone": "{{phone}}",
  "openingHoursSpecification": []
}
```

Specialize when possible: `MusicVenue`, `Restaurant`, `RealEstateAgent`.

### `Event`

```json
{
  "@context": "https://schema.org",
  "@type": "Event",
  "name": "{{eventName}}",
  "startDate": "{{iso}}",
  "endDate": "{{iso}}",
  "eventStatus": "https://schema.org/EventScheduled",
  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
  "location": { "@type": "Place", "name": "{{venueName}}", "address": { "@type": "PostalAddress" } },
  "image": ["{{imageUrl}}"],
  "offers": {
    "@type": "Offer",
    "url": "{{ticketUrl}}",
    "price": "{{price}}",
    "priceCurrency": "USD",
    "availability": "https://schema.org/InStock"
  }
}
```

### `RealEstateListing`

```json
{
  "@context": "https://schema.org",
  "@type": "RealEstateListing",
  "name": "{{address}}",
  "url": "{{canonicalUrl}}",
  "image": ["{{heroImage}}"],
  "datePosted": "{{iso}}",
  "offers": { "@type": "Offer", "price": "{{price}}", "priceCurrency": "USD" }
}
```

### `Article` (blog posts)

```json
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "{{title}}",
  "image": ["{{heroImage}}"],
  "datePublished": "{{iso}}",
  "dateModified": "{{iso}}",
  "author": { "@type": "Person", "name": "{{authorName}}" },
  "publisher": { "@type": "Organization", "name": "{{businessName}}", "logo": { "@type": "ImageObject", "url": "{{logoUrl}}" } }
}
```
