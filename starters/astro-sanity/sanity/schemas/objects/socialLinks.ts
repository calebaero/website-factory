import { defineField, defineType } from 'sanity';

const urlRule = (rule: any) =>
  rule.uri({ allowRelative: false, scheme: ['http', 'https'] });

export default defineType({
  name: 'socialLinks',
  title: 'Social links',
  type: 'object',
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({ name: 'instagram', title: 'Instagram', type: 'url', validation: urlRule }),
    defineField({ name: 'facebook', title: 'Facebook', type: 'url', validation: urlRule }),
    defineField({ name: 'linkedin', title: 'LinkedIn', type: 'url', validation: urlRule }),
    defineField({ name: 'twitter', title: 'Twitter / X', type: 'url', validation: urlRule }),
    defineField({ name: 'youtube', title: 'YouTube', type: 'url', validation: urlRule }),
    defineField({ name: 'tiktok', title: 'TikTok', type: 'url', validation: urlRule }),
    defineField({ name: 'github', title: 'GitHub', type: 'url', validation: urlRule }),
    defineField({
      name: 'other',
      title: 'Other links',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'socialOther',
          fields: [
            defineField({ name: 'label', type: 'string', validation: (rule) => rule.required().max(40) }),
            defineField({ name: 'url', type: 'url', validation: urlRule }),
          ],
          preview: { select: { title: 'label', subtitle: 'url' } },
        },
      ],
    }),
  ],
});
