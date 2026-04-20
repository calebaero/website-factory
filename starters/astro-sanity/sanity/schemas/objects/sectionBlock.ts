import { defineField, defineType } from 'sanity';

/**
 * Discriminated section block used on home + page documents. `variant`
 * drives both the rendered component and which nested fields are shown.
 * Keep the variants small — new variants require both a schema field and
 * a matching branch in the section renderer.
 */
export default defineType({
  name: 'sectionBlock',
  title: 'Section',
  type: 'object',
  fields: [
    defineField({
      name: 'variant',
      title: 'Variant',
      type: 'string',
      options: {
        list: [
          { title: 'Feature grid', value: 'featureGrid' },
          { title: 'CTA banner', value: 'ctaBanner' },
          { title: 'Quote / pull-quote', value: 'quote' },
          { title: 'Logos / trust bar', value: 'logos' },
          { title: 'Media + copy', value: 'mediaCopy' },
          { title: 'Rich text', value: 'richText' },
        ],
        layout: 'radio',
      },
      initialValue: 'featureGrid',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'eyebrow',
      title: 'Eyebrow',
      type: 'string',
      validation: (rule) => rule.max(60),
    }),
    defineField({
      name: 'heading',
      title: 'Heading',
      type: 'string',
      validation: (rule) => rule.max(140),
    }),
    defineField({
      name: 'lead',
      title: 'Lead',
      type: 'text',
      rows: 2,
      validation: (rule) => rule.max(400),
    }),
    defineField({
      name: 'body',
      title: 'Body',
      description: 'Used by the rich-text and media+copy variants.',
      type: 'richTextBlock',
      hidden: ({ parent }) =>
        parent?.variant !== 'richText' && parent?.variant !== 'mediaCopy',
    }),
    defineField({
      name: 'image',
      title: 'Image',
      description: 'Used by media+copy, logos (as background), and quote variants.',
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
      hidden: ({ parent }) =>
        parent?.variant !== 'mediaCopy' &&
        parent?.variant !== 'quote' &&
        parent?.variant !== 'logos',
    }),
    defineField({
      name: 'features',
      title: 'Feature items',
      description: 'Used by the feature-grid variant.',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'featureItem',
          fields: [
            defineField({ name: 'title', type: 'string', validation: (rule) => rule.required().max(80) }),
            defineField({ name: 'description', type: 'text', rows: 2, validation: (rule) => rule.max(240) }),
            defineField({ name: 'icon', title: 'Icon name', type: 'string' }),
            defineField({ name: 'link', title: 'Learn-more link', type: 'navLink' }),
          ],
          preview: {
            select: { title: 'title', subtitle: 'description' },
          },
        },
      ],
      validation: (rule) => rule.max(12),
      hidden: ({ parent }) => parent?.variant !== 'featureGrid',
    }),
    defineField({
      name: 'quote',
      title: 'Quote text',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(400),
      hidden: ({ parent }) => parent?.variant !== 'quote',
    }),
    defineField({
      name: 'quoteAttribution',
      title: 'Quote attribution',
      type: 'string',
      hidden: ({ parent }) => parent?.variant !== 'quote',
    }),
    defineField({
      name: 'logos',
      title: 'Logos',
      description: 'Used by the logos variant.',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'logoItem',
          fields: [
            defineField({
              name: 'image',
              type: 'image',
              options: { hotspot: false },
              fields: [defineField({ name: 'alt', type: 'string', validation: (rule) => rule.required() })],
            }),
            defineField({ name: 'link', type: 'url' }),
          ],
        },
      ],
      hidden: ({ parent }) => parent?.variant !== 'logos',
    }),
    defineField({
      name: 'primaryCta',
      title: 'Primary CTA',
      type: 'ctaBlock',
    }),
    defineField({
      name: 'background',
      title: 'Background',
      type: 'string',
      options: {
        list: [
          { title: 'Default', value: 'default' },
          { title: 'Surface', value: 'surface' },
          { title: 'Primary', value: 'primary' },
          { title: 'Accent', value: 'accent' },
        ],
        layout: 'radio',
      },
      initialValue: 'default',
    }),
  ],
  preview: {
    select: { title: 'heading', variant: 'variant' },
    prepare: ({ title, variant }) => ({
      title: title ?? '(untitled section)',
      subtitle: variant ? `Variant: ${variant}` : undefined,
    }),
  },
});
