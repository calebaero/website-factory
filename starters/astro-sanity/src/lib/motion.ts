import type { SiteProfile } from './site';

export type MotionLevel = 'none' | 'subtle' | 'moderate' | 'expressive';

/**
 * The effective motion level for rendered HTML.
 * Written as a data-motion attribute on <html> by BaseLayout.
 * CSS in tokens.css maps levels to a motion-scale variable and
 * respects prefers-reduced-motion.
 */
export function effectiveMotionLevel(site: SiteProfile): MotionLevel {
  const level = site.motionLevel ?? 'subtle';
  if (level === 'none' || level === 'subtle' || level === 'moderate' || level === 'expressive') {
    return level;
  }
  return 'subtle';
}

/**
 * Classes components can opt into for simple reveal animations.
 * Maps semantic intent to the stylesheet's .motion-* utilities.
 */
export const motionClass = {
  fadeIn: 'motion-fade-in',
  rise: 'motion-rise',
} as const;
