import { defineField, defineType } from 'sanity';

/**
 * Per-document SEO overrides. All fields are optional; the front-end
 * falls back to the document title/summary and siteSettings.seo defaults.
 * Lengths follow content-seo-standards: title ≤ 65 chars, description
 * 120–160 chars.
 */
export default defineType({
  name: 'seoFields',
  title: 'SEO',
  type: 'object',
  fields: [
    defineField({
      name: 'title',
      title: 'SEO title',
      description: 'Overrides the <title> tag. Keep under 65 characters.',
      type: 'string',
      validation: (rule) => rule.max(70),
    }),
    defineField({
      name: 'description',
      title: 'Meta description',
      description: '120–160 characters. Shown in search results and social previews.',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.min(80).max(180),
    }),
    defineField({
      name: 'ogImage',
      title: 'Social image',
      description: 'Overrides the default OpenGraph image. Recommend 1200×630 px.',
      type: 'image',
      options: { hotspot: true },
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          validation: (rule) => rule.required(),
        }),
      ],
    }),
    defineField({
      name: 'robots',
      title: 'Robots',
      type: 'string',
      options: {
        list: [
          { title: 'Index (default)', value: 'index' },
          { title: 'No-index (hide from search)', value: 'noindex' },
        ],
        layout: 'radio',
      },
      initialValue: 'index',
    }),
    defineField({
      name: 'canonicalOverride',
      title: 'Canonical URL override',
      description: 'Rarely needed. Use only when this page intentionally duplicates another canonical URL.',
      type: 'url',
    }),
  ],
});
