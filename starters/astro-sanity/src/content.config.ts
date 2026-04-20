import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * In the astro-sanity starter, most content lives in Sanity. We still keep a
 * small local MDX collection for legal pages (Privacy, Terms) because they
 * should not be editable through the CMS — content owners routinely rewrite
 * anything they can click, and legal text must be version-controlled.
 *
 * Add MDX files to src/content/pages/ to create more always-local pages.
 */
const localPages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/pages' }),
  schema: z.object({
    title: z.string().min(3).max(90),
    slug: z.string().regex(/^[a-z0-9-]+$/).optional(),
    summary: z.string().min(40).max(200).optional(),
    seoTitle: z.string().max(70).optional(),
    seoDescription: z.string().min(80).max(180).optional(),
    robots: z.enum(['index', 'noindex']).default('index'),
    order: z.number().int().nonnegative().default(0),
  }),
});

export const collections = {
  localPages,
};
