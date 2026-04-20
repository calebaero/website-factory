import { defineCliConfig } from 'sanity/cli';

const projectId = process.env.PUBLIC_SANITY_PROJECT_ID ?? process.env.SANITY_STUDIO_PROJECT_ID ?? '';
const dataset = process.env.PUBLIC_SANITY_DATASET ?? process.env.SANITY_STUDIO_DATASET ?? 'production';

/**
 * CLI config for `sanity dev`, `sanity build`, `sanity deploy`, and `sanity typegen`.
 *
 * The studio auto-reads `PUBLIC_SANITY_*` vars set by the parent Astro app when
 * running in workspace mode (`pnpm studio:dev` from the starter root). When run
 * as a standalone package (e.g. on a hosted-studio deploy), set the same vars
 * or the fallback `SANITY_STUDIO_*` names the Sanity CLI provides.
 */
export default defineCliConfig({
  api: {
    projectId,
    dataset,
  },
  autoUpdates: false,
});
