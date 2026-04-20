import { toHTML, type PortableTextHtmlComponents } from '@portabletext/to-html';
import { imageAlt, imageUrl, type SanityImageAsset } from './images';

/**
 * Design-system serializers for Portable Text.
 * Everything here must have a matching style/decorator/annotation in the
 * `richTextBlock` schema so editors cannot create content the renderer
 * silently drops.
 */
const components: Partial<PortableTextHtmlComponents> = {
  block: {
    normal: ({ children }) => `<p>${children}</p>`,
    h2: ({ children }) => `<h2>${children}</h2>`,
    h3: ({ children }) => `<h3>${children}</h3>`,
    h4: ({ children }) => `<h4>${children}</h4>`,
    blockquote: ({ children }) => `<blockquote>${children}</blockquote>`,
  },
  marks: {
    strong: ({ children }) => `<strong>${children}</strong>`,
    em: ({ children }) => `<em>${children}</em>`,
    code: ({ children }) => `<code>${children}</code>`,
    link: ({ value, children }) => {
      const href = value?.href ?? '#';
      const newTab = Boolean(value?.newTab);
      const rel = newTab ? 'noopener noreferrer' : undefined;
      const target = newTab ? '_blank' : undefined;
      const attrs = [
        `href="${escapeAttr(href)}"`,
        target ? `target="${target}"` : '',
        rel ? `rel="${rel}"` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<a ${attrs}>${children}</a>`;
    },
  },
  types: {
    image: ({ value }) => {
      const img = value as SanityImageAsset;
      const url = imageUrl(img as never, { width: 1600, quality: 80 });
      if (!url) return '';
      const alt = escapeAttr(imageAlt(img, ''));
      const caption = img.caption ? `<figcaption>${escapeHtml(img.caption)}</figcaption>` : '';
      return `<figure><img src="${url}" alt="${alt}" loading="lazy" decoding="async" />${caption}</figure>`;
    },
  },
  list: {
    bullet: ({ children }) => `<ul>${children}</ul>`,
    number: ({ children }) => `<ol>${children}</ol>`,
  },
  listItem: {
    bullet: ({ children }) => `<li>${children}</li>`,
    number: ({ children }) => `<li>${children}</li>`,
  },
};

/**
 * Render a Portable Text array to HTML using the starter's component map.
 * Returns an empty string for nullish/empty input.
 */
export function renderPortableText(value: unknown): string {
  if (!value || !Array.isArray(value) || value.length === 0) return '';
  return toHTML(value as never, { components });
}

/**
 * Project a Portable Text array down to plain text. Handy for meta
 * descriptions or FAQ structured data.
 */
export function portableTextToPlain(value: unknown, maxLength = 240): string {
  if (!Array.isArray(value)) return '';
  const parts: string[] = [];
  for (const block of value) {
    if (block?._type !== 'block') continue;
    const text = (block.children ?? [])
      .map((child: { _type?: string; text?: string }) => (child._type === 'span' ? child.text ?? '' : ''))
      .join('');
    if (text.trim().length > 0) parts.push(text.trim());
    if (parts.join(' ').length > maxLength) break;
  }
  const combined = parts.join(' ');
  if (combined.length <= maxLength) return combined;
  return `${combined.slice(0, maxLength - 1).trimEnd()}…`;
}

function escapeAttr(value: string): string {
  return value.replace(/["<>&]/g, (char) =>
    char === '"' ? '&quot;' : char === '<' ? '&lt;' : char === '>' ? '&gt;' : '&amp;',
  );
}

function escapeHtml(value: string): string {
  return value.replace(/[<>&]/g, (char) => (char === '<' ? '&lt;' : char === '>' ? '&gt;' : '&amp;'));
}
