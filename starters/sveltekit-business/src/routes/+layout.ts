/**
 * Root universal load — passes the server payload through unchanged. Kept
 * as a thin pass-through so we can add client-side enrichment (analytics
 * opt-in, theme hydration) later without reshaping the data.
 */

import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ data }) => {
  return data;
};
