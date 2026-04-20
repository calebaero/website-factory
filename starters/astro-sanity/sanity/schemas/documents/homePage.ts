import { defineField, defineType } from 'sanity';

/**
 * Singleton — the home page. Exactly one document.
 * Home pages are composed of a hero plus N sections; the layout renders
 * sections in the order they appear in the array.
 */
export default defineType({
  name: 'homePage',
  title: 'Home page',
  type: 'document',
  fields: [
    defineField({
      name: 'hero',
      title: 'Hero',
      type: 'heroBlock',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'sections',
      title: 'Sections',
      type: 'array',
      of: [{ type: 'sectionBlock' }],
      validation: (rule) => rule.max(10),
    }),
    defineField({
      name: 'featuredServices',
      title: 'Featured services',
      description: 'Up to three services to highlight on the home page.',
      type: 'array',
      of: [{ type: 'reference', to: [{ type: 'service' }] }],
      validation: (rule) => rule.max(3),
    }),
    defineField({
      name: 'showTestimonials',
      title: 'Show testimonials section',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'seo',
      title: 'SEO overrides (home)',
      description: 'Optional. Falls back to siteSettings.seo + businessName.',
      type: 'seoFields',
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Home page' }),
  },
});
