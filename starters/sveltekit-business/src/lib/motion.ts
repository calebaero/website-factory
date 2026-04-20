import type { SiteProfile } from './site';

export type MotionLevel = SiteProfile['motionLevel'];

export function effectiveMotionLevel(site: SiteProfile): MotionLevel {
  const value = site.motionLevel;
  if (value === 'none' || value === 'subtle' || value === 'moderate' || value === 'expressive') {
    return value;
  }
  return 'subtle';
}
