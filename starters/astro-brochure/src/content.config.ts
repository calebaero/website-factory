import { defineCollection, z } from 'astro:content';
import { file, glob } from 'astro/loaders';

const services = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/services' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(3).max(90),
      slug: z.string().regex(/^[a-z0-9-]+$/).optional(),
      summary: z.string().min(40).max(200),
      order: z.number().int().nonnegative().default(0),
      icon: z.string().optional(),
      image: image().optional(),
      imageAlt: z.string().optional(),
      cta: z
        .object({
          label: z.string(),
          href: z.string(),
        })
        .optional(),
      seoTitle: z.string().max(70).optional(),
      seoDescription: z.string().min(80).max(180).optional(),
      draft: z.boolean().default(false),
    }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/pages' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(3).max(90),
      slug: z.string().regex(/^[a-z0-9-]+$/).optional(),
      summary: z.string().min(40).max(200).optional(),
      heroImage: image().optional(),
      heroImageAlt: z.string().optional(),
      seoTitle: z.string().max(70).optional(),
      seoDescription: z.string().min(80).max(180).optional(),
      robots: z.enum(['index', 'noindex']).default('index'),
      showInNav: z.boolean().default(false),
      navLabel: z.string().optional(),
      order: z.number().int().nonnegative().default(0),
    }),
});

const faqs = defineCollection({
  loader: file('./src/content/faqs/default-faqs.json'),
  schema: z.object({
    question: z.string().min(5).max(240),
    answer: z.string().min(5).max(2000),
    order: z.number().int().nonnegative().default(0),
    tag: z.string().optional(),
  }),
});

const gallery = defineCollection({
  loader: file('./src/content/gallery/gallery.json'),
  schema: ({ image }) =>
    z.object({
      caption: z.string().min(1).max(240),
      alt: z.string().min(1).max(240),
      image: image().optional(),
      src: z.string().optional(),
      order: z.number().int().nonnegative().default(0),
      featured: z.boolean().default(false),
    }),
});

const testimonials = defineCollection({
  loader: file('./src/content/testimonials/testimonials.json'),
  schema: z.object({
    quote: z.string().min(20).max(600),
    author: z.string().min(2).max(120),
    role: z.string().optional(),
    org: z.string().optional(),
    featured: z.boolean().default(false),
    order: z.number().int().nonnegative().default(0),
  }),
});

export const collections = {
  services,
  pages,
  faqs,
  gallery,
  testimonials,
};
