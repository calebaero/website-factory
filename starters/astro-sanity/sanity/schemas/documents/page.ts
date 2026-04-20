import { defineField, defineType } from 'sanity';

/**
 * Flexible marketing page composed of section blocks.
 * Seed content typically ships with: about, services (as a static index),
 * contact, faq, gallery, privacy, terms. Additional pages are created
 * here by the editor.
 */
export default defineType({
  name: 'page',
  title: 'Page',
  type: 'document',
  groups: [
    { name: 'content', title: 'Content' },
    { name: 'settings', title: 'Settings' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Page title',
      type: 'string',
      group: 'content',
      validation: (rule) => rule.required().min(2).max(90),
    }),
    defineField({
      name: 'slug',
      title: 'URL slug',
      type: 'slug',
      group: 'content',
      options: { source: 'title', maxLength: 80 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'summary',
      title: 'Summary',
      description: 'Shown beneath the page title. 40–200 chars.',
      type: 'text',
      rows: 2,
      group: 'content',
      validation: (rule) => rule.min(40).max(200),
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
      group: 'content',
    }),
    defineField({
      name: 'body',
      title: 'Body',
      description: 'Long-form content. Use sections for marketing-style pages; use body for legal/long-form copy.',
      type: 'richTextBlock',
      group: 'content',
    }),
    defineField({
      name: 'sections',
      title: 'Sections',
      description: 'Composable marketing sections. Pairs well with body — use both if you need prose plus feature blocks.',
      type: 'array',
      of: [{ type: 'sectionBlock' }],
      group: 'content',
    }),

    // Settings
    defineField({
      name: 'showInPrimaryNav',
      title: 'Show in primary nav',
      type: 'boolean',
      initialValue: false,
      group: 'settings',
    }),
    defineField({
      name: 'navLabel',
      title: 'Nav label override',
      description: 'Defaults to the page title.',
      type: 'string',
      group: 'settings',
    }),
    defineField({
      name: 'navOrder',
      title: 'Nav order',
      type: 'number',
      initialValue: 0,
      group: 'settings',
    }),

    // SEO
    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'seoFields',
      group: 'seo',
    }),
  ],
  orderings: [
    {
      title: 'Nav order',
      name: 'navOrderAsc',
      by: [{ field: 'navOrder', direction: 'asc' }],
    },
    {
      title: 'Title A–Z',
      name: 'titleAsc',
      by: [{ field: 'title', direction: 'asc' }],
    },
  ],
  preview: {
    select: { title: 'title', subtitle: 'slug.current' },
    prepare: ({ title, subtitle }) => ({
      title,
      subtitle: subtitle ? `/${subtitle}` : undefined,
    }),
  },
});
