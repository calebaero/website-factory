import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { visionTool } from '@sanity/vision';
import { schemaTypes } from './schemas';
import { deskStructure } from './structure';

const projectId =
  process.env.PUBLIC_SANITY_PROJECT_ID ??
  process.env.SANITY_STUDIO_PROJECT_ID ??
  '';
const dataset =
  process.env.PUBLIC_SANITY_DATASET ??
  process.env.SANITY_STUDIO_DATASET ??
  'production';
const basePath = process.env.PUBLIC_SANITY_STUDIO_BASE_PATH ?? '/studio';

/**
 * Studio config.
 *
 * This file is loaded both by the standalone Sanity CLI (`sanity dev`,
 * `sanity deploy`) and by `@sanity/astro` when the studio is embedded
 * on /studio. The same schemas are used in either deployment mode.
 */
export default defineConfig({
  name: 'default',
  title: '[REPLACE_WITH_BUSINESS_NAME] Studio',
  projectId,
  dataset,
  basePath,
  plugins: [
    structureTool({ structure: deskStructure }),
    visionTool(),
  ],
  schema: {
    types: schemaTypes,
  },
  document: {
    // Hide document types that should not be created ad-hoc from the global
    // "Create new" menu — singletons must be edited from their fixed entry
    // in the structure tree.
    newDocumentOptions: (prev, { creationContext }) => {
      if (creationContext.type === 'global') {
        return prev.filter(
          (template) =>
            template.templateId !== 'siteSettings' &&
            template.templateId !== 'homePage',
        );
      }
      return prev;
    },
    actions: (prev, { schemaType }) => {
      if (schemaType === 'siteSettings' || schemaType === 'homePage') {
        return prev.filter(({ action }) => action !== 'duplicate' && action !== 'delete');
      }
      return prev;
    },
  },
});
