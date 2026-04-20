import { defineField, defineType } from 'sanity';

export default defineType({
  name: 'navLink',
  title: 'Navigation link',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      title: 'Label',
      type: 'string',
      validation: (rule) => rule.required().max(40),
    }),
    defineField({
      name: 'href',
      title: 'URL',
      description: 'Internal path (starts with /) or absolute URL.',
      type: 'string',
      validation: (rule) =>
        rule
          .required()
          .regex(/^(https?:\/\/|\/|mailto:|tel:|#)/, { name: 'href' }),
    }),
    defineField({
      name: 'external',
      title: 'Opens in a new tab',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'description',
      title: 'Short description',
      description: 'Optional tooltip / subtitle shown in mega-menu layouts.',
      type: 'string',
      validation: (rule) => rule.max(120),
    }),
  ],
  preview: {
    select: { title: 'label', subtitle: 'href' },
  },
});
