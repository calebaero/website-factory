import { defineField, defineType } from 'sanity';

/**
 * Physical mailing address. Also emitted as PostalAddress structured data
 * by the front-end LocalBusiness JSON-LD helper.
 */
export default defineType({
  name: 'addressObject',
  title: 'Address',
  type: 'object',
  fields: [
    defineField({
      name: 'street',
      title: 'Street address',
      type: 'string',
      validation: (rule) => rule.max(160),
    }),
    defineField({
      name: 'locality',
      title: 'City / locality',
      type: 'string',
      validation: (rule) => rule.max(80),
    }),
    defineField({
      name: 'region',
      title: 'State / region',
      description: 'Two-letter code where applicable (e.g. CA, NY).',
      type: 'string',
      validation: (rule) => rule.max(40),
    }),
    defineField({
      name: 'postalCode',
      title: 'Postal code',
      type: 'string',
      validation: (rule) => rule.max(20),
    }),
    defineField({
      name: 'country',
      title: 'Country',
      description: 'ISO 3166-1 alpha-2 code (e.g. US, CA, GB).',
      type: 'string',
      initialValue: 'US',
      validation: (rule) => rule.max(2),
    }),
    defineField({
      name: 'mapUrl',
      title: 'Map link',
      description: 'Optional Google Maps / Apple Maps URL used by the Contact page.',
      type: 'url',
      validation: (rule) => rule.uri({ scheme: ['http', 'https'] }),
    }),
  ],
  preview: {
    select: { street: 'street', locality: 'locality', region: 'region' },
    prepare: ({ street, locality, region }) => ({
      title: street || '(no street address)',
      subtitle: [locality, region].filter(Boolean).join(', ') || undefined,
    }),
  },
});
