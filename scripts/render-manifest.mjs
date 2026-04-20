#!/usr/bin/env node
// Renders site-level artifacts from the current project state:
//   - site-manifest.json   — aggregated view of the site the plugin is
//                            building: business + contact + nav + features +
//                            starter metadata + workflow status. Machine-
//                            readable, consumed by later skills.
//   - content-seed.json    — per-page content scaffolds with TODO markers for
//                            the build-site skill. One entry per page in the
//                            brief.
//   - design-tokens.json   — normalized design-token object (brief-derived,
//                            falling back to starter defaults). Mirrors the
//                            shape of site-plan.designTokens so the later
//                            build-site skill can diff plan vs. applied.
//   - build-status.md      — human-readable summary of what was done and
//                            what's next. Safe to open in the repo.
//
// Runs after apply-brief. Always regenerates; cheap to re-run.
//
// Usage:
//   node scripts/render-manifest.mjs --project <project-dir> [--json]
//
// Exit codes:
//   0 — artifacts written
//   1 — required inputs missing (marker, site profile, starter)
//   2 — load error

import { existsSync, readFileSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import {
  parseArgs, die, repoRootFromScript, readJson, writeJson, writeMarker,
  readMarker, readStarterManifest, resolveSiteProfilePath,
  resolveDesignTokensPath, normalizeHex, resolvePackageManager,
  resolvePublishMode,
} from './lib/wf-common.mjs';
import { writeFileSync } from 'node:fs';

const repoRoot = repoRootFromScript(import.meta.url);

let args;
try {
  args = parseArgs(process.argv.slice(2), {
    flags: ['--json'],
    values: ['--project'],
  });
} catch (err) {
  die('render-manifest', err.message);
}

if (args.flags.help || !args.values.project) {
  process.stdout.write('Usage: node scripts/render-manifest.mjs --project <project-dir> [--json]\n');
  process.exit(args.flags.help ? 0 : 2);
}

const projectDir = resolve(args.values.project);
if (!existsSync(projectDir)) die('render-manifest', `Project directory not found: ${projectDir}`);

const marker = readMarker(projectDir);
if (!marker) die('render-manifest', `No marker file at ${projectDir}/.website-factory-project.json`);

const briefPath = resolve(marker.briefPath);
if (!existsSync(briefPath)) die('render-manifest', `Brief not found: ${briefPath}`);

let brief;
try { brief = readJson(briefPath); }
catch (err) { die('render-manifest', err.message); }

let starter;
try { starter = readStarterManifest(repoRoot, marker.chosenStarter); }
catch (err) { die('render-manifest', err.message); }

// Site profile is the trust boundary — everything in site-manifest.json reads
// current-state from the profile, NOT the brief, because apply-brief may have
// already overwritten starter defaults with brief values.
const profilePaths = resolveSiteProfilePath(starter.manifest, projectDir);
let profile = null;
if (profilePaths && existsSync(profilePaths.absPath)) {
  try { profile = readJson(profilePaths.absPath); }
  catch (err) { die('render-manifest', `Site profile unreadable: ${err.message}`, 1); }
}

// ---------- design tokens (derived) ----------

const tokens = deriveTokens(brief);

// ---------- content seed (per-page scaffolds) ----------

const seed = deriveContentSeed(brief);

// ---------- aggregated site manifest ----------

const manifest = {
  manifestVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  projectSlug: marker.projectSlug,
  archetype: {
    production: marker.productionArchetype || resolveProductionArchetype(starter.manifest),
    business: marker.archetype || null,
  },
  starter: {
    id: starter.manifest.id,
    displayName: starter.manifest.displayName,
    version: starter.manifest.version,
    stack: starter.manifest.stack,
  },
  briefRef: {
    path: relative(projectDir, briefPath),
    briefVersion: brief.briefVersion || null,
    hash: marker.briefHash || null,
  },
  business: profile && profile.business ? profile.business : fallbackBusiness(brief),
  contact: profile && profile.contact ? profile.contact : {},
  serviceArea: profile && profile.serviceArea ? profile.serviceArea : (brief.serviceArea || null),
  nav: profile && profile.nav ? profile.nav : { primary: [], footer: { columns: [] } },
  cta: profile && profile.cta ? profile.cta : {},
  features: profile && profile.features ? profile.features : {},
  motionLevel: (profile && profile.motionLevel) || brief.animationLevel || 'subtle',
  toneOfVoice: brief.toneOfVoice || null,
  designStyle: brief.designStyle || null,
  pagesRequired: Array.isArray(brief.pagesRequired) ? brief.pagesRequired : [],
  legalPages: Array.isArray(brief.legalPages) ? brief.legalPages : [],
  requiredFeatures: Array.isArray(brief.requiredFeatures) ? brief.requiredFeatures : [],
  hostingPlatform: brief.hostingPlatform || null,
  cmsPreference: brief.cmsPreference || null,
  publishMode: resolvePublishMode({ brief }),
  integrations: Array.isArray(brief.integrations) ? brief.integrations : [],
  workflowStatus: marker.workflowStatus || {},
  notes: brief.notes ? brief.notes.slice(0, 2000) : null,
};

writeJson(join(projectDir, 'site-manifest.json'), manifest);
writeJson(join(projectDir, 'content-seed.json'), seed);
writeJson(join(projectDir, 'design-tokens.json'), {
  $note: 'Derived from site-brief; consumed by build-site. Regenerate by re-running render-manifest.',
  ...tokens,
});

// ---------- build-status.md ----------

const statusMarkdown = renderBuildStatus({ marker, brief, starter: starter.manifest, manifest, seed });
writeFileSync(join(projectDir, 'build-status.md'), statusMarkdown, 'utf8');

// ---------- update marker workflowStatus ----------

writeMarker(projectDir, {
  ...marker,
  workflowStatus: {
    ...(marker.workflowStatus || {}),
    renderManifest: 'complete',
  },
  artifacts: {
    ...(marker.artifacts || {}),
    siteManifest: 'site-manifest.json',
    contentSeed: 'content-seed.json',
    designTokens: 'design-tokens.json',
    buildStatus: 'build-status.md',
  },
});

// ---------- output ----------

const written = ['site-manifest.json', 'content-seed.json', 'design-tokens.json', 'build-status.md'];
const result = {
  project: relative(process.cwd(), projectDir) || projectDir,
  written,
  pages: seed.pages.length,
  todoCount: (marker.todo || []).length,
};

if (args.flags.json) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} else {
  const out = [];
  out.push(`Project: ${result.project}`);
  out.push(`Wrote:   ${written.join(', ')}`);
  out.push(`Pages:   ${result.pages}`);
  out.push(`Todos:   ${result.todoCount}`);
  process.stdout.write(out.join('\n') + '\n');
}

process.exit(0);

// ---------- helpers ----------

// Production archetype is one of brochure | editable_brochure | app_lite and
// is fixed per starter. When the marker doesn't carry it (older marker files),
// infer from the starter manifest.
function resolveProductionArchetype(manifest) {
  return manifest.archetype || null;
}

function fallbackBusiness(brief) {
  return {
    name: brief.businessName || null,
    shortDescription: brief.businessDescription || null,
  };
}

function deriveTokens(brief) {
  const bc = brief.brandColors || {};
  const colors = {};

  for (const key of ['primary', 'secondary', 'accent', 'background', 'text']) {
    const hex = bc[key] ? normalizeHex(bc[key]) : null;
    if (hex) colors[key] = hex;
  }

  // Minimum anchor set: primary / background / text. The plan-site skill is
  // authoritative for filling the full token set — this script only emits
  // what the brief actually declares, so later skills can diff unambiguously.
  const missing = ['primary', 'background', 'text'].filter((k) => !(k in colors));

  const typography = brief.typographyPreferences || {};

  return {
    source: 'brief',
    colors,
    missingColorAnchors: missing,
    typography: {
      heading: typography.heading || null,
      body: typography.body || null,
      mono: typography.mono || null,
      scale: typography.scale || 'comfortable',
    },
    motionLevel: brief.animationLevel || 'subtle',
    designStyle: brief.designStyle || null,
  };
}

function deriveContentSeed(brief) {
  const pages = (brief.pagesRequired || []).map((p) => {
    const sections = (brief.contentSectionsPerPage && brief.contentSectionsPerPage[p.slug]) || defaultSectionsFor(p.slug);
    return {
      slug: p.slug,
      title: p.title,
      priority: p.priority || 'must-have',
      purpose: p.purpose || null,
      route: p.slug === 'home' ? '/' : `/${p.slug}`,
      sections: sections.map((s, i) => ({
        id: `${p.slug}-${s}-${i + 1}`,
        type: s,
        status: 'todo',
        placeholder: placeholderFor(s, p, brief),
      })),
    };
  });

  return {
    seedVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    tone: brief.toneOfVoice || null,
    designStyle: brief.designStyle || null,
    cta: brief.primaryCTA || null,
    pages,
  };
}

function defaultSectionsFor(slug) {
  if (slug === 'home') return ['hero', 'intro', 'primary-cta'];
  if (slug === 'about') return ['story', 'team'];
  if (slug === 'contact') return ['form', 'location'];
  if (slug === 'services' || slug === 'what-we-do') return ['hero', 'service-list', 'primary-cta'];
  if (slug === 'events' || slug === 'shows') return ['hero', 'upcoming-events', 'primary-cta'];
  if (slug === 'listings') return ['hero', 'listing-grid', 'primary-cta'];
  return ['hero', 'content', 'primary-cta'];
}

function placeholderFor(sectionType, page, brief) {
  switch (sectionType) {
    case 'hero':
      return `Hero headline for ${page.title} — keep to ≤8 words. Support line: ${brief.websiteGoal || 'describe the outcome the visitor wants.'}`;
    case 'intro':
      return brief.businessDescription || `1–2 sentences introducing ${brief.businessName || 'the business'}.`;
    case 'primary-cta':
      return `CTA: "${(brief.primaryCTA && brief.primaryCTA.label) || 'Contact us'}" → ${(brief.primaryCTA && brief.primaryCTA.target) || '/contact'}`;
    case 'form':
      return `Contact form — fields: name, email, message. Honeypot enabled.`;
    case 'location':
      return `Address + map. Service area: ${(brief.serviceArea && brief.serviceArea.scope) || 'local'}.`;
    default:
      return `Section "${sectionType}" — copy/content goes here.`;
  }
}

function renderBuildStatus({ marker, brief, starter, manifest, seed }) {
  const lines = [];
  const ws = marker.workflowStatus || {};
  const todos = marker.todo || [];

  lines.push(`# Build status — ${brief.businessName || marker.projectSlug}`);
  lines.push('');
  lines.push(`- **Project slug:** \`${marker.projectSlug}\``);
  lines.push(`- **Starter:** ${starter.displayName} (\`${starter.id}\`)`);
  lines.push(`- **Production archetype:** ${starter.archetype}`);
  lines.push(`- **Business archetype:** ${manifest.archetype.business || '(not set)'}`);
  lines.push(`- **Tone:** ${brief.toneOfVoice || '(not set)'} · **Design style:** ${brief.designStyle || '(not set)'} · **Motion:** ${manifest.motionLevel}`);
  lines.push(`- **Brief:** \`${relative(process.cwd(), resolve(marker.briefPath))}\``);
  lines.push(`- **Created:** ${marker.createdAt || '(unknown)'} · **Updated:** ${marker.updatedAt || '(unknown)'}`);
  lines.push('');

  lines.push('## Workflow');
  lines.push('');
  lines.push('| Phase | Status |');
  lines.push('| --- | --- |');
  for (const key of Object.keys(ws)) {
    lines.push(`| ${key} | ${ws[key]} |`);
  }
  lines.push('');

  lines.push('## Pages');
  lines.push('');
  if (seed.pages.length === 0) {
    lines.push('_No pages in the brief._');
  } else {
    for (const page of seed.pages) {
      lines.push(`- **${page.title}** — \`${page.route}\` · ${page.sections.length} section(s) · priority: ${page.priority}`);
    }
  }
  lines.push('');

  lines.push('## Todo (for build-site)');
  lines.push('');
  if (todos.length === 0) {
    lines.push('_No outstanding todos captured yet._');
  } else {
    for (const t of todos) {
      lines.push(`- [ ] **${t.id}** _(${t.phase}/${t.category}, ${t.priority})_ — ${t.summary}`);
    }
  }
  lines.push('');

  const pm = resolvePackageManager({ starterCommand: starter.commands && starter.commands.install });
  lines.push('## Next steps');
  lines.push('');
  lines.push(`1. Run \`${pm} install\` in this project directory.`);
  lines.push('2. Run the project\'s dev command (see the starter `README.md`).');
  lines.push('3. When ready, invoke the build-site skill to customize components and content.');
  lines.push('');

  return lines.join('\n');
}
