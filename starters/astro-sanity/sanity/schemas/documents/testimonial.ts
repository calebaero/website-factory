import { defineField, defineType } from 'sanity';

export default defineType({
  name: 'testimonial',
  title: 'Testimonial',
  type: 'document',
  fields: [
    defineField({
      name: 'quote',
      title: 'Quote',
      type: 'text',
      rows: 4,
      validation: (rule) => rule.required().min(20).max(600),
    }),
    defineField({
      name: 'author',
      title: 'Author name',
      type: 'string',
      validation: (rule) => rule.required().min(2).max(120),
    }),
    defineField({
      name: 'role',
      title: 'Role / title',
      type: 'string',
    }),
    defineField({
      name: 'org',
      title: 'Organization',
      type: 'string',
    }),
    defineField({
      name: 'avatar',
      title: 'Author photo',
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
      name: 'featured',
      title: 'Featured',
      description: 'Shown on the home page and in prominent testimonial sections.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'order',
      title: 'Order',
      type: 'number',
      initialValue: 0,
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
    select: { title: 'author', subtitle: 'quote', media: 'avatar' },
    prepare: ({ title, subtitle, media }) => ({
      title,
      subtitle:
        subtitle && subtitle.length > 80
          ? `${(subtitle as string).slice(0, 80)}…`
          : subtitle,
      media,
    }),
  },
});
