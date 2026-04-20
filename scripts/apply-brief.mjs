#!/usr/bin/env node
// Applies core site-brief data to an already-copied project workspace.
// Reads the marker file to know which starter was copied, then patches the
// starter's site profile, design tokens, and package.json with values from
// the brief. Idempotent — the same brief applied twice is a no-op.
//
// Deeper customization (component content, copy rewriting, image placement)
// is not this script's job — that work lives in the later build-site skill.
// This script leaves a machine-readable todo list in the marker so the build
// skill can pick up from exactly where this script stopped.
//
// Usage:
//   node scripts/apply-brief.mjs --project <project-dir> [--brief <path>] [--json] [--dry-run]
//
// Exit codes:
//   0 — applied (or no-op because brief hash unchanged)
//   1 — could not apply (missing site profile, invalid brief values)
//   2 — load error

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import {
  parseArgs, die, repoRootFromScript, readJson, writeJson, readMarker,
  writeMarker, readStarterManifest, resolveSiteProfilePath,
  resolveDesignTokensPath, replaceCssVar, normalizeHex, buildPrimaryNav,
  buildFooterColumns, truncate, kebab, sha256,
} from './lib/wf-common.mjs';

const repoRoot = repoRootFromScript(import.meta.url);

let args;
try {
  args = parseArgs(process.argv.slice(2), {
    flags: ['--json', '--dry-run'],
    values: ['--project', '--brief'],
  });
} catch (err) {
  die('apply-brief', err.message);
}

if (args.flags.help || !args.values.project) {
  process.stdout.write(
    'Usage: node scripts/apply-brief.mjs --project <project-dir> [--brief <path>] [--json] [--dry-run]\n'
  );
  process.exit(args.flags.help ? 0 : 2);
}

const projectDir = resolve(args.values.project);
const dryRun = Boolean(args.flags.dryRun);
const asJson = Boolean(args.flags.json);

if (!existsSync(projectDir)) die('apply-brief', `Project directory not found: ${projectDir}`);

// ---------- load marker + brief + starter ----------

const marker = readMarker(projectDir);
if (!marker) die('apply-brief', `No marker file at ${projectDir}/.website-factory-project.json — run copy-starter first.`);

const briefPath = args.values.brief
  ? resolve(args.values.brief)
  : resolve(marker.briefPath);
if (!existsSync(briefPath)) die('apply-brief', `Brief not found: ${briefPath}`);

let brief;
try { brief = readJson(briefPath); }
catch (err) { die('apply-brief', err.message); }

const starterId = marker.chosenStarter;
if (!starterId) die('apply-brief', `Marker is missing chosenStarter`);

let starter;
try { starter = readStarterManifest(repoRoot, starterId); }
catch (err) { die('apply-brief', err.message); }

// ---------- idempotency check ----------

const briefHash = sha256(readFileSync(briefPath));
if (
  !dryRun &&
  marker.briefHash === briefHash &&
  marker.workflowStatus &&
  marker.workflowStatus.applyBrief === 'complete'
) {
  const msg = `Brief unchanged (hash ${briefHash.slice(0, 12)}…). Nothing to do.`;
  emitResult({ status: 'no-op', reason: 'brief-unchanged', projectDir, briefPath, changes: [] });
  process.stderr.write(`apply-brief: ${msg}\n`);
  process.exit(0);
}

// ---------- apply ----------

const changes = []; // { file, kind, detail }
const todos = [];   // machine-readable handoff items for the build skill

try {
  patchSiteProfile();
  patchDesignTokens();
  patchPackageJson();
  collectTodos();
} catch (err) {
  die('apply-brief', err.message, 1);
}

// ---------- update marker ----------

if (!dryRun) {
  writeMarker(projectDir, {
    ...marker,
    briefPath,
    briefHash,
    workflowStatus: {
      ...(marker.workflowStatus || {}),
      applyBrief: 'complete',
    },
    todo: dedupeTodos([...(marker.todo || []), ...todos]),
  });
}

emitResult({
  status: dryRun ? 'dry-run' : 'applied',
  projectDir,
  briefPath: relative(process.cwd(), briefPath),
  changes,
  todoAdded: todos.length,
});

process.exit(0);

// ---------- patch the site profile (JSON) ----------

function patchSiteProfile() {
  const paths = resolveSiteProfilePath(starter.manifest, projectDir);
  if (!paths) {
    throw new Error(`Starter ${starterId} declares no siteProfile / siteFallback in customizationContract.`);
  }
  if (!existsSync(paths.absPath)) {
    throw new Error(`Site profile missing: ${paths.relPath} (expected from starter ${starterId}).`);
  }

  const before = readFileSync(paths.absPath, 'utf8');
  const profile = JSON.parse(before);
  const prev = JSON.stringify(profile);

  profile.business = profile.business || {};

  if (brief.businessName) profile.business.name = brief.businessName;

  if (brief.businessDescription) {
    profile.business.shortDescription = truncate(brief.businessDescription, 160);
  }

  // Tagline from websiteGoal only when the starter exposes a tagline slot —
  // the three shipped starters do.
  if (brief.websiteGoal && 'tagline' in profile.business) {
    profile.business.tagline = truncate(brief.websiteGoal, 80);
  }

  // primary nav ← brief.pagesRequired (ordered)
  if (Array.isArray(brief.pagesRequired) && brief.pagesRequired.length && profile.nav) {
    const nextPrimary = buildPrimaryNav(brief.pagesRequired);
    if (nextPrimary.length) profile.nav.primary = nextPrimary;

    // footer columns: regenerate Explore + Legal; preserve any non-default columns
    const existingFooter = profile.nav.footer || {};
    const preserved = Array.isArray(existingFooter.columns)
      ? existingFooter.columns.filter((c) => c && !['Explore', 'Legal'].includes(String(c.heading)))
      : [];
    const generated = buildFooterColumns({
      primary: nextPrimary,
      legalPages: Array.isArray(brief.legalPages) ? brief.legalPages : [],
    });
    profile.nav.footer = { ...existingFooter, columns: [...generated, ...preserved] };
  }

  // primary CTA
  if (brief.primaryCTA && profile.cta) {
    const label = (brief.primaryCTA.label || '').trim();
    const target = brief.primaryCTA.target || ctaKindToTarget(brief.primaryCTA.kind);
    if (label) {
      profile.cta.primary = profile.cta.primary || {};
      profile.cta.primary.label = label;
      if (target) profile.cta.primary.href = target;
    }
  }

  // motion / animation level
  if (brief.animationLevel && ['none', 'subtle', 'moderate', 'expressive'].includes(brief.animationLevel)) {
    profile.motionLevel = brief.animationLevel;
  }

  // service area
  if (brief.serviceArea && profile.serviceArea) {
    if (brief.serviceArea.scope) profile.serviceArea.scope = brief.serviceArea.scope;
    if (Array.isArray(brief.serviceArea.regions) && brief.serviceArea.regions.length) {
      profile.serviceArea.regions = brief.serviceArea.regions.slice();
    }
  }

  // seo locale — derived: if businessName matches a non-English pattern, don't guess.
  // Only patch twitterHandle if brief declares one in integrations (future hook).

  // base metadata — SEO default title format stays starter-supplied; only override twitter when provided
  // (left as-is; build-site skill handles deeper SEO)

  // Tone — write a top-level toneOfVoice so the build skill can read it. Keeps
  // the starter's original profile intact when a starter already has its own
  // tone slot (we only set if absent or unchanged from default).
  if (brief.toneOfVoice && !profile.toneOfVoice) {
    profile.toneOfVoice = brief.toneOfVoice;
  }

  const next = JSON.stringify(profile);
  if (next === prev) {
    changes.push({ file: paths.relPath, kind: 'site-profile', detail: 'no-change' });
    return;
  }

  if (!dryRun) writeJson(paths.absPath, profile);
  changes.push({ file: paths.relPath, kind: 'site-profile', detail: 'patched' });
}

// Only kinds whose target is stable across every shipped starter + business
// vertical get a hardcoded fallback. Archetype-dependent kinds
// (ARCHETYPE_DEPENDENT_CTA_KINDS below) require either an explicit
// brief.primaryCTA.target or a human pass in the build-site skill — a wrong
// guess (buy-tickets → /events for a music venue that actually wants /shows)
// is worse than no guess.
function ctaKindToTarget(kind) {
  switch (kind) {
    case 'contact':
    case 'book':
    case 'rsvp':
    case 'request-quote': return '/contact';
    case 'subscribe': return '/#newsletter';
    case 'directions': return '/contact#map';
    default: return null;
  }
}

const ARCHETYPE_DEPENDENT_CTA_KINDS = new Set([
  'buy-tickets',
  'browse-listings',
  'donate',
]);

// ---------- patch the tokens.css brand colors ----------

function patchDesignTokens() {
  const paths = resolveDesignTokensPath(starter.manifest, projectDir);
  if (!paths) return; // starter doesn't ship a tokens file — nothing to do

  if (!existsSync(paths.absPath)) {
    throw new Error(`Design tokens missing: ${paths.relPath} (expected from starter ${starterId}).`);
  }

  const bc = brief.brandColors || {};
  const mapping = {
    primary:    ['--color-primary'],
    secondary:  ['--color-secondary'],
    accent:     ['--color-accent'],
    background: ['--color-background'],
    // Some starters use `--color-text`, some use `--color-ink` as the primary ink var.
    // Write both when the brief provides a text color — replaceCssVar is a no-op for
    // vars the starter doesn't declare.
    text:       ['--color-text', '--color-ink'],
  };

  let css = readFileSync(paths.absPath, 'utf8');
  const before = css;
  const applied = [];

  for (const [briefKey, cssVars] of Object.entries(mapping)) {
    const raw = bc[briefKey];
    if (!raw) continue;
    const hex = normalizeHex(raw);
    if (!hex) continue;
    for (const v of cssVars) {
      const result = replaceCssVar(css, v, hex);
      if (result.replaced) {
        css = result.css;
        applied.push({ var: v, value: hex, from: briefKey });
      }
    }
  }

  if (css === before) {
    changes.push({ file: paths.relPath, kind: 'design-tokens', detail: 'no-change' });
    return;
  }

  if (!dryRun) writeFileSync(paths.absPath, css, 'utf8');
  changes.push({
    file: paths.relPath,
    kind: 'design-tokens',
    detail: `patched ${applied.length} css var(s)`,
    applied,
  });
}

// ---------- patch package.json name ----------

function patchPackageJson() {
  const pkgPath = resolve(projectDir, 'package.json');
  if (!existsSync(pkgPath)) return;
  const pkg = readJson(pkgPath);
  const wantName = `${kebab(marker.projectSlug || brief.clientSlug || 'site')}-site`;
  if (pkg.name === wantName) {
    changes.push({ file: 'package.json', kind: 'package', detail: 'no-change' });
    return;
  }
  pkg.name = wantName;
  if (!dryRun) writeJson(pkgPath, pkg);
  changes.push({ file: 'package.json', kind: 'package', detail: `name → ${wantName}` });
}

// ---------- collect todos for the build-site skill ----------

function collectTodos() {
  // Per-page content scaffolding — one todo per non-home page.
  const pages = Array.isArray(brief.pagesRequired) ? brief.pagesRequired : [];
  for (const page of pages) {
    if (!page || !page.slug || !page.title) continue;
    todos.push({
      id: `content-${page.slug}`,
      phase: 'build',
      category: 'content',
      priority: page.priority || 'must-have',
      summary: `Draft content for "${page.title}" (/${page.slug === 'home' ? '' : page.slug}).`,
      source: { kind: 'brief', field: `pagesRequired[slug=${page.slug}]` },
    });
  }

  // Logo
  const logoStatus = brief.imagesLogoAvailability && brief.imagesLogoAvailability.logo && brief.imagesLogoAvailability.logo.status;
  if (logoStatus && logoStatus !== 'provided') {
    todos.push({
      id: 'brand-logo',
      phase: 'build',
      category: 'brand',
      priority: 'must-have',
      summary: `Logo is "${logoStatus}" — place files at /logo-light.svg and /logo-dark.svg before launch.`,
      source: { kind: 'brief', field: 'imagesLogoAvailability.logo.status' },
    });
  }

  // Imagery
  const imgStatus = brief.imagesLogoAvailability && brief.imagesLogoAvailability.images && brief.imagesLogoAvailability.images.status;
  if (imgStatus && imgStatus !== 'provided') {
    todos.push({
      id: 'brand-images',
      phase: 'build',
      category: 'brand',
      priority: 'should-have',
      summary: `Imagery is "${imgStatus}" — source or generate hero/gallery images.`,
      source: { kind: 'brief', field: 'imagesLogoAvailability.images.status' },
    });
  }

  // Required features the starter doesn't natively enable at copy time
  const supported = ((starter.manifest.features || {}).supported) || [];
  const required = Array.isArray(brief.requiredFeatures) ? brief.requiredFeatures : [];
  for (const f of required) {
    if (!supported.includes(f)) continue; // disallowed features are a plan-time concern
    todos.push({
      id: `feature-${f}`,
      phase: 'build',
      category: 'feature',
      priority: 'must-have',
      summary: `Wire the "${f}" feature: flip the flag, add the UI, and confirm it renders under the chosen starter.`,
      source: { kind: 'brief', field: `requiredFeatures[${f}]` },
    });
  }

  // Legal pages that aren't already in the starter tree
  const legal = Array.isArray(brief.legalPages) ? brief.legalPages : [];
  for (const id of legal) {
    todos.push({
      id: `legal-${id}`,
      phase: 'build',
      category: 'legal',
      priority: 'must-have',
      summary: `Author /${legalHrefFromId(id)} content per the required "${id}" policy.`,
      source: { kind: 'brief', field: `legalPages[${id}]` },
    });
  }

  // Tokens that need hand review when brief didn't provide them
  const bc = brief.brandColors || {};
  if (!bc.primary || !bc.background) {
    todos.push({
      id: 'brand-tokens-review',
      phase: 'build',
      category: 'brand',
      priority: 'should-have',
      summary: 'Brand colors were only partially supplied — confirm derived tokens in design-tokens.json and tokens.css.',
      source: { kind: 'brief', field: 'brandColors' },
    });
  }

  // CTA target review — the script only auto-resolves kinds whose target is
  // stable across every starter (contact / subscribe / directions). For
  // kind='other' or archetype-dependent kinds without an explicit target, the
  // build skill picks a vertical-appropriate route (music-venue → /shows,
  // e-comm → /shop, etc.).
  if (brief.primaryCTA) {
    const kind = brief.primaryCTA.kind;
    const hasExplicitTarget = typeof brief.primaryCTA.target === 'string' && brief.primaryCTA.target.trim();
    if (kind === 'other') {
      todos.push({
        id: 'cta-review',
        phase: 'build',
        category: 'content',
        priority: 'must-have',
        summary: `Primary CTA kind is "other" — choose an explicit target route before launch.`,
        source: { kind: 'brief', field: 'primaryCTA.kind' },
      });
    } else if (ARCHETYPE_DEPENDENT_CTA_KINDS.has(kind) && !hasExplicitTarget) {
      todos.push({
        id: 'cta-review',
        phase: 'build',
        category: 'content',
        priority: 'must-have',
        summary: `Primary CTA kind "${kind}" has no explicit target — pick an archetype-appropriate route (e.g. /shows, /shop, /donate) before launch.`,
        source: { kind: 'brief', field: 'primaryCTA.target' },
      });
    }
  }
}

function legalHrefFromId(id) {
  if (id === 'privacy-policy') return 'privacy';
  if (id === 'terms-of-service') return 'terms';
  return id;
}

function dedupeTodos(list) {
  const seen = new Map();
  for (const t of list) {
    if (!t || !t.id) continue;
    seen.set(t.id, t); // last write wins — newest todo replaces older entry with same id
  }
  return Array.from(seen.values());
}

// ---------- output ----------

function emitResult(data) {
  if (asJson) {
    process.stdout.write(JSON.stringify(data, null, 2) + '\n');
    return;
  }
  const out = [];
  out.push(`Project:    ${relative(process.cwd(), projectDir) || projectDir}`);
  out.push(`Brief:      ${data.briefPath || briefPath}`);
  out.push(`Status:     ${data.status}${data.reason ? ` (${data.reason})` : ''}`);
  out.push(`Changes:    ${data.changes.length}`);
  for (const c of data.changes || []) {
    out.push(`  - ${c.file} — ${c.kind}: ${c.detail}`);
  }
  if (typeof data.todoAdded === 'number') {
    out.push(`Todo items added: ${data.todoAdded}`);
  }
  process.stdout.write(out.join('\n') + '\n');
}
