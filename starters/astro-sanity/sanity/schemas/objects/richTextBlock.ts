import { defineArrayMember, defineType } from 'sanity';

/**
 * Portable Text field used wherever long-form content is needed.
 * Keep the allowed marks and styles conservative — every new entry here
 * requires a matching branch in the front-end PortableText renderer.
 */
export default defineType({
  name: 'richTextBlock',
  title: 'Rich text',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [
        { title: 'Normal', value: 'normal' },
        { title: 'H2', value: 'h2' },
        { title: 'H3', value: 'h3' },
        { title: 'H4', value: 'h4' },
        { title: 'Quote', value: 'blockquote' },
      ],
      lists: [
        { title: 'Bullet', value: 'bullet' },
        { title: 'Numbered', value: 'number' },
      ],
      marks: {
        decorators: [
          { title: 'Strong', value: 'strong' },
          { title: 'Emphasis', value: 'em' },
          { title: 'Code', value: 'code' },
        ],
        annotations: [
          {
            type: 'object',
            name: 'link',
            title: 'Link',
            fields: [
              {
                name: 'href',
                title: 'URL',
                type: 'string',
                validation: (rule) =>
                  rule
                    .required()
                    .regex(/^(https?:\/\/|\/|mailto:|tel:)/, {
                      name: 'link',
                      invert: false,
                    }),
              },
              {
                name: 'newTab',
                title: 'Open in new tab',
                type: 'boolean',
                initialValue: false,
              },
            ],
          },
        ],
      },
    }),
    defineArrayMember({
      type: 'image',
      options: { hotspot: true },
      fields: [
        {
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          validation: (rule) => rule.required(),
        },
        {
          name: 'caption',
          title: 'Caption',
          type: 'string',
        },
      ],
    }),
  ],
});
