import { defineField, defineType } from 'sanity';

/**
 * A single row of opening hours. Multiple rows combine into the full
 * schedule used on the Contact page and in LocalBusiness structured data.
 * For "always open" use closed=false with empty open/close.
 */
export default defineType({
  name: 'openingHours',
  title: 'Opening hours row',
  type: 'object',
  fields: [
    defineField({
      name: 'days',
      title: 'Days',
      description: 'Human-readable label, e.g. "Mon–Fri", "Saturday", "Holidays".',
      type: 'string',
      validation: (rule) => rule.required().max(40),
    }),
    defineField({
      name: 'open',
      title: 'Opens at',
      description: '24-hour time, e.g. 09:00. Leave blank if closed.',
      type: 'string',
      validation: (rule) =>
        rule.regex(/^([01]\d|2[0-3]):[0-5]\d$/, { name: 'time', invert: false }),
    }),
    defineField({
      name: 'close',
      title: 'Closes at',
      description: '24-hour time, e.g. 17:30. Leave blank if closed.',
      type: 'string',
      validation: (rule) =>
        rule.regex(/^([01]\d|2[0-3]):[0-5]\d$/, { name: 'time', invert: false }),
    }),
    defineField({
      name: 'closed',
      title: 'Closed',
      description: 'Tick to mark these days as closed regardless of the times above.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'note',
      title: 'Note',
      description: 'Optional extra text, e.g. "By appointment only".',
      type: 'string',
      validation: (rule) => rule.max(120),
    }),
  ],
  preview: {
    select: { days: 'days', open: 'open', close: 'close', closed: 'closed' },
    prepare: ({ days, open, close, closed }) => ({
      title: days || '(no days)',
      subtitle: closed ? 'Closed' : open && close ? `${open} – ${close}` : 'Hours not set',
    }),
  },
});
