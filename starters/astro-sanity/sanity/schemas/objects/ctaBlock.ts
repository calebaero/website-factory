import { defineField, defineType } from 'sanity';

export default defineType({
  name: 'ctaBlock',
  title: 'Call to action',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      title: 'Label',
      type: 'string',
      validation: (rule) => rule.required().max(60),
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
      name: 'variant',
      title: 'Variant',
      type: 'string',
      options: {
        list: [
          { title: 'Primary', value: 'primary' },
          { title: 'Accent', value: 'accent' },
          { title: 'Ghost (outlined)', value: 'ghost' },
        ],
        layout: 'radio',
      },
      initialValue: 'accent',
    }),
    defineField({
      name: 'external',
      title: 'Opens in a new tab',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  preview: {
    select: { title: 'label', subtitle: 'href' },
  },
});
