/**
 * Sanity schema types (documents + object blocks).
 *
 * Document types (top-level, editable as their own entries):
 *   - siteSettings   — singleton; global site profile
 *   - homePage       — singleton; home-page hero + sections
 *   - page           — flexible marketing page with section blocks
 *   - service        — service offering
 *   - post           — blog post
 *   - author         — blog author
 *   - teamMember     — team / staff profile
 *   - testimonial    — quote + attribution
 *   - faqItem        — question + answer
 *   - galleryImage   — image + alt + caption
 *
 * Object types (reusable blocks inside documents):
 *   - heroBlock, sectionBlock, richTextBlock, ctaBlock,
 *     seoFields, socialLinks, navLink, addressObject, openingHours
 *
 * When adding a new schema: import it here, add it to `schemaTypes`, and
 * register it in structure.ts if it needs a top-level list item.
 */

import siteSettings from './documents/siteSettings';
import homePage from './documents/homePage';
import page from './documents/page';
import service from './documents/service';
import post from './documents/post';
import author from './documents/author';
import teamMember from './documents/teamMember';
import testimonial from './documents/testimonial';
import faqItem from './documents/faqItem';
import galleryImage from './documents/galleryImage';

import heroBlock from './objects/heroBlock';
import sectionBlock from './objects/sectionBlock';
import richTextBlock from './objects/richTextBlock';
import ctaBlock from './objects/ctaBlock';
import seoFields from './objects/seoFields';
import socialLinks from './objects/socialLinks';
import navLink from './objects/navLink';
import addressObject from './objects/addressObject';
import openingHours from './objects/openingHours';

export const schemaTypes = [
  // Documents
  siteSettings,
  homePage,
  page,
  service,
  post,
  author,
  teamMember,
  testimonial,
  faqItem,
  galleryImage,
  // Objects
  heroBlock,
  sectionBlock,
  richTextBlock,
  ctaBlock,
  seoFields,
  socialLinks,
  navLink,
  addressObject,
  openingHours,
];
