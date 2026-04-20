import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { fetchFromSanity } from '../lib/sanity';
import { postsQuery } from '../lib/queries';
import { getSite } from '../lib/site';

interface PostSummary {
  title: string;
  slug: string;
  excerpt?: string;
  publishedAt: string;
}

export const GET: APIRoute = async ({ site }) => {
  const profile = await getSite();
  const posts = (await fetchFromSanity<PostSummary[] | null>(postsQuery)) ?? [];
  const siteUrl = site ?? new URL('https://example.com');

  return rss({
    title: `${profile.business.name} — Blog`,
    description: profile.business.shortDescription,
    site: siteUrl,
    items: posts.map((post) => ({
      title: post.title,
      description: post.excerpt ?? '',
      link: `/blog/${post.slug}`,
      pubDate: new Date(post.publishedAt),
    })),
    customData: `<language>${profile.seo.locale?.replace('_', '-') ?? 'en-US'}</language>`,
  });
};
