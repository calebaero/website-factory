import { defineField, defineType } from 'sanity';

export default defineType({
  name: 'service',
  title: 'Service',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required().min(3).max(90),
    }),
    defineField({
      name: 'slug',
      title: 'URL slug',
      type: 'slug',
      options: { source: 'title', maxLength: 60 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'summary',
      title: 'One-line summary',
      description: '40–200 chars. Shown on the services list and cards.',
      type: 'text',
      rows: 2,
      validation: (rule) => rule.required().min(40).max(200),
    }),
    defineField({
      name: 'icon',
      title: 'Icon name',
      description: 'Optional shortcode (e.g. "compass", "hammer"). Rendered client-side.',
      type: 'string',
    }),
    defineField({
      name: 'heroImage',
      title: 'Hero image',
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
      name: 'body',
      title: 'Description',
      type: 'richTextBlock',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'priceLabel',
      title: 'Price label',
      description: 'Plain text — e.g. "$500 / session", "From $2,500", "Contact for quote".',
      type: 'string',
    }),
    defineField({
      name: 'cta',
      title: 'Call to action',
      type: 'ctaBlock',
    }),
    defineField({
      name: 'order',
      title: 'Order',
      type: 'number',
      initialValue: 0,
    }),
    defineField({
      name: 'draft',
      title: 'Draft',
      description: 'If true, the service is excluded from the site.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'seoFields',
    }),
  ],
  orderings: [
    {
      title: 'Order',
      name: 'orderAsc',
      by: [{ field: 'order', direction: 'asc' }],
    },
  ],
  preview: {
    select: { title: 'title', subtitle: 'summary', media: 'heroImage' },
  },
});
