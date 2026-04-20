import createImageUrlBuilder from '@sanity/image-url';
import type { SanityImageSource } from '@sanity/image-url/lib/types/types';
import { getSanityConfig } from './sanity';

const config = getSanityConfig();

const builder = config.configured
  ? createImageUrlBuilder({ projectId: config.projectId, dataset: config.dataset })
  : null;

export interface SanityImageAsset {
  _type?: 'image';
  asset?: { _ref?: string; _id?: string };
  alt?: string;
  caption?: string;
  hotspot?: { x: number; y: number };
  crop?: { top: number; bottom: number; left: number; right: number };
}

export interface ImageSize {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'auto' | 'webp' | 'jpg' | 'png';
}

/**
 * Build a CDN URL for a Sanity image asset. Returns `null` when Sanity is
 * not configured or the image lacks an asset reference — callers should
 * check and either skip the <img> or render a static fallback.
 */
export function imageUrl(source: SanityImageSource | null | undefined, size: ImageSize = {}): string | null {
  if (!builder || !source) return null;
  if (typeof source === 'object' && 'asset' in source && !source.asset) return null;

  let url = builder.image(source).auto('format').fit('max');
  if (size.width) url = url.width(size.width);
  if (size.height) url = url.height(size.height);
  if (size.quality) url = url.quality(size.quality);
  if (size.format && size.format !== 'auto') url = url.format(size.format);
  return url.url();
}

/**
 * Generate a srcset covering common breakpoints. Returns the empty string
 * when Sanity is unavailable, so components can safely drop it into the
 * `srcset` attribute.
 */
export function imageSrcSet(
  source: SanityImageSource | null | undefined,
  widths: number[] = [480, 768, 1024, 1440, 1920],
  quality = 75,
): string {
  if (!builder || !source) return '';
  return widths
    .map((w) => {
      const url = builder.image(source).width(w).quality(quality).auto('format').fit('max').url();
      return `${url} ${w}w`;
    })
    .join(', ');
}

/**
 * Extract the alt text for an image, with a readable default when editors
 * leave it empty. Alt is REQUIRED in the schema so this should be rare.
 */
export function imageAlt(source: SanityImageAsset | null | undefined, fallback = ''): string {
  return source?.alt?.trim() || fallback;
}
