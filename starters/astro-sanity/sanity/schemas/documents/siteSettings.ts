import { defineField, defineType } from 'sanity';

/**
 * Singleton — the global site profile. Exactly one document of this type
 * should exist (enforced by the desk structure in ../../structure.ts).
 * Field shape mirrors the local `src/content/site.fallback.json` so a build
 * can fall back to the static profile when credentials are absent.
 */
export default defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  groups: [
    { name: 'identity', title: 'Identity' },
    { name: 'contact', title: 'Contact' },
    { name: 'nav', title: 'Navigation' },
    { name: 'seo', title: 'SEO' },
    { name: 'presentation', title: 'Presentation' },
  ],
  fields: [
    // ── Identity ──────────────────────────────────────────────────
    defineField({
      name: 'businessName',
      title: 'Business name',
      type: 'string',
      group: 'identity',
      validation: (rule) => rule.required().min(2).max(80),
    }),
    defineField({
      name: 'legalName',
      title: 'Legal name',
      description: 'Used in footer copyright; falls back to business name.',
      type: 'string',
      group: 'identity',
    }),
    defineField({
      name: 'tagline',
      title: 'Tagline',
      type: 'string',
      group: 'identity',
      validation: (rule) => rule.required().max(120),
    }),
    defineField({
      name: 'shortDescription',
      title: 'Short description',
      description: '120–160 chars. Used as the default meta description.',
      type: 'text',
      rows: 3,
      group: 'identity',
      validation: (rule) => rule.required().min(80).max(180),
    }),
    defineField({
      name: 'foundingYear',
      title: 'Founding year',
      type: 'number',
      group: 'identity',
      validation: (rule) => rule.integer().min(1800).max(new Date().getFullYear()),
    }),
    defineField({
      name: 'logo',
      title: 'Logo',
      description: 'Primary logo. Upload at least 2× intended display size.',
      type: 'image',
      options: { hotspot: true },
      group: 'identity',
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          validation: (rule) => rule.required(),
        }),
      ],
    }),

    // ── Contact ───────────────────────────────────────────────────
    defineField({
      name: 'email',
      title: 'Email',
      type: 'string',
      group: 'contact',
      validation: (rule) =>
        rule.required().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { name: 'email' }),
    }),
    defineField({
      name: 'phone',
      title: 'Phone',
      type: 'string',
      group: 'contact',
    }),
    defineField({
      name: 'address',
      title: 'Address',
      type: 'addressObject',
      group: 'contact',
    }),
    defineField({
      name: 'hours',
      title: 'Opening hours',
      type: 'array',
      of: [{ type: 'openingHours' }],
      group: 'contact',
    }),
    defineField({
      name: 'serviceArea',
      title: 'Service area',
      type: 'object',
      group: 'contact',
      fields: [
        defineField({
          name: 'scope',
          title: 'Scope',
          type: 'string',
          options: {
            list: [
              { title: 'Local', value: 'local' },
              { title: 'Regional', value: 'regional' },
              { title: 'National', value: 'national' },
              { title: 'Global', value: 'global' },
            ],
            layout: 'radio',
          },
          initialValue: 'local',
          validation: (rule) => rule.required(),
        }),
        defineField({
          name: 'cities',
          title: 'Cities',
          type: 'array',
          of: [{ type: 'string' }],
        }),
        defineField({
          name: 'regions',
          title: 'Regions',
          type: 'array',
          of: [{ type: 'string' }],
        }),
      ],
    }),
    defineField({
      name: 'social',
      title: 'Social links',
      type: 'socialLinks',
      group: 'contact',
    }),

    // ── Navigation ────────────────────────────────────────────────
    defineField({
      name: 'primaryNav',
      title: 'Primary navigation',
      description: 'Header links. Drag to reorder.',
      type: 'array',
      of: [{ type: 'navLink' }],
      group: 'nav',
      validation: (rule) => rule.max(8),
    }),
    defineField({
      name: 'footerNav',
      title: 'Footer columns',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'footerColumn',
          fields: [
            defineField({
              name: 'heading',
              type: 'string',
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'links',
              type: 'array',
              of: [{ type: 'navLink' }],
            }),
          ],
        },
      ],
      group: 'nav',
    }),
    defineField({
      name: 'primaryCta',
      title: 'Primary call to action',
      description: 'Header button + home-page primary CTA.',
      type: 'ctaBlock',
      group: 'nav',
    }),
    defineField({
      name: 'secondaryCta',
      title: 'Secondary call to action',
      type: 'ctaBlock',
      group: 'nav',
    }),

    // ── SEO ───────────────────────────────────────────────────────
    defineField({
      name: 'seo',
      title: 'SEO defaults',
      type: 'seoFields',
      group: 'seo',
    }),

    // ── Presentation ──────────────────────────────────────────────
    defineField({
      name: 'motionLevel',
      title: 'Motion level',
      description: 'How expressive page transitions and hover effects are.',
      type: 'string',
      options: {
        list: [
          { title: 'None', value: 'none' },
          { title: 'Subtle (default)', value: 'subtle' },
          { title: 'Moderate', value: 'moderate' },
          { title: 'Expressive', value: 'expressive' },
        ],
        layout: 'radio',
      },
      initialValue: 'subtle',
      group: 'presentation',
    }),
    defineField({
      name: 'featureFlags',
      title: 'Feature flags',
      description: 'Turn on/off optional sections across the site.',
      type: 'object',
      group: 'presentation',
      fields: [
        defineField({ name: 'gallery', type: 'boolean', initialValue: true }),
        defineField({ name: 'faq', type: 'boolean', initialValue: true }),
        defineField({ name: 'testimonials', type: 'boolean', initialValue: true }),
        defineField({ name: 'team', type: 'boolean', initialValue: true }),
        defineField({ name: 'blog', type: 'boolean', initialValue: true }),
        defineField({ name: 'newsletter', type: 'boolean', initialValue: false }),
        defineField({ name: 'map', type: 'boolean', initialValue: true }),
      ],
    }),
  ],
  preview: {
    select: { title: 'businessName', subtitle: 'tagline' },
  },
});
