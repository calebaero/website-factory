// Shared helpers for the website-factory runtime scripts.
// Node built-ins only — no npm dependencies.
//
// Every runtime script under scripts/{create,copy,apply,render,smoke}-*.mjs
// imports from here. Keep this module deliberately small: utilities that are
// either reused across ≥2 scripts, or codify a cross-cutting convention
// (marker file shape, workspace root resolution, token substitution rules).
//
// Anything starter-specific lives in the starter's own starter.json, not here.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { resolve, dirname, join, relative, isAbsolute, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';

// ---------- constants ----------

export const MARKER_FILENAME = '.website-factory-project.json';
export const MARKER_VERSION = '1.0.0';

// Workflow phases, in the order the factory pipeline runs them. The marker
// file's workflowStatus object carries one key per phase with value
// 'pending' | 'running' | 'complete' | 'failed' | 'skipped'.
export const WORKFLOW_PHASES = [
  'createSite',
  'copyStarter',
  'applyBrief',
  'renderManifest',
  'smokeCheck',
  'build',
  'cms',
  'qa',
  'deploy',
];

// Files the copy step never brings into a new project.
export const COPY_EXCLUDE_DIRS = new Set([
  'node_modules',
  '.git',
  '.svelte-kit',
  '.astro',
  'dist',
  'build',
  '.next',
  '.vercel',
  '.turbo',
  '.cache',
]);
export const COPY_EXCLUDE_FILES = new Set([
  '.DS_Store',
  'Thumbs.db',
]);

// ---------- args / errors ----------

// Minimal argv parser shared by the runtime scripts. Each script passes its
// own schema: flags (boolean switches), values (flag + value), and
// acceptPositional (true to collect bare positional args). Unknown long flags
// throw. Short flags are not supported — matches the existing script style.
export function parseArgs(argv, schema = {}) {
  const flags = new Set(schema.flags || []);
  const values = new Set(schema.values || []);
  const acceptPositional = schema.acceptPositional !== false;
  const result = { flags: {}, values: {}, positionals: [] };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      result.flags.help = true;
      continue;
    }
    if (flags.has(token)) {
      result.flags[flagKey(token)] = true;
    } else if (values.has(token)) {
      const next = argv[++i];
      if (next === undefined) throw new Error(`${token} requires a value`);
      const key = flagKey(token);
      if (schema.multi && schema.multi.includes(token)) {
        if (!Array.isArray(result.values[key])) result.values[key] = [];
        result.values[key].push(next);
      } else {
        result.values[key] = next;
      }
    } else if (token.startsWith('--')) {
      throw new Error(`Unknown flag: ${token}`);
    } else if (acceptPositional) {
      result.positionals.push(token);
    } else {
      throw new Error(`Unexpected positional argument: ${token}`);
    }
  }

  return result;
}

function flagKey(flag) {
  return flag.replace(/^--/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

export function die(scope, msg, code = 2) {
  process.stderr.write(`${scope}: ${msg}\n`);
  process.exit(code);
}

// ---------- paths ----------

export function repoRootFromScript(importMetaUrl) {
  const here = dirname(fileURLToPath(importMetaUrl));
  // scripts/foo.mjs  or  scripts/lib/foo.mjs — climb until we see schemas/ + config/.
  let dir = here;
  for (let i = 0; i < 5; i++) {
    if (existsSync(resolve(dir, 'schemas')) && existsSync(resolve(dir, 'config'))) return dir;
    dir = resolve(dir, '..');
  }
  return resolve(here, '..'); // best effort
}

export function expandTilde(p) {
  if (!p) return p;
  if (p === '~' || p.startsWith('~/')) return resolve(homedir(), p.slice(2));
  return p;
}

// Resolve the workspace root the factory will create site dirs under.
// Order: explicit flag → WEBSITE_FACTORY_WORKSPACE_ROOT env → plugin.json
// userConfig `default_workspace_root` → hard fallback `~/websites`.
// Returns an absolute path. Does NOT require the directory to exist.
export function resolveWorkspaceRoot({ flagValue } = {}) {
  const raw = flagValue
    || process.env.WEBSITE_FACTORY_WORKSPACE_ROOT
    || readUserConfigDefault('default_workspace_root')
    || '~/websites';
  const expanded = expandTilde(raw);
  return isAbsolute(expanded) ? expanded : resolve(process.cwd(), expanded);
}

// Resolve the package manager the factory should recommend for install/dev
// commands. Priority:
//   1. starter-pinned PM (starterCommand "pnpm install" → pnpm) — starters
//      pin their PM because lockfiles are PM-specific; overriding breaks
//      reproducibility.
//   2. explicit flag (rare — only for starters that declare flexibility)
//   3. userConfig `default_package_manager`
//   4. hard fallback 'pnpm'.
// Pass `starterPinned=true` to force step 1 when the starter's commands
// declare a PM, so callers don't have to re-parse.
export function resolvePackageManager({ starterCommand, flagValue, starterPinned = true } = {}) {
  if (starterPinned && starterCommand) {
    const m = String(starterCommand).match(/^(pnpm|npm|yarn|bun)\b/);
    if (m) return m[1];
  }
  return flagValue
    || readUserConfigDefault('default_package_manager')
    || 'pnpm';
}

// Resolve the preview / hosting platform for deploy phase. Priority:
//   1. explicit flag (--platform)
//   2. brief.hostingPlatform when not 'no-preference'
//   3. plan.hostingPlan.platform
//   4. userConfig `default_preview_platform`
//   5. starter hosting.default
//   6. hard fallback 'vercel'.
// Returns one of 'vercel' | 'netlify' | 'cloudflare' | 'local' when wired
// correctly. Caller is responsible for validating against starter support.
export function resolvePreviewPlatform({ flagValue, brief, plan, starterHosting } = {}) {
  if (flagValue) return flagValue;
  if (plan && plan.hostingPlan && plan.hostingPlan.platform) return plan.hostingPlan.platform;
  if (brief && brief.hostingPlatform && brief.hostingPlatform !== 'no-preference') return brief.hostingPlatform;
  const agency = readUserConfigDefault('default_preview_platform');
  if (agency) return agency;
  if (starterHosting && starterHosting.default) return starterHosting.default;
  return 'vercel';
}

// Resolve the publish-lifecycle mode (preview | staging | production).
// Priority: explicit flag → brief.publishMode → userConfig → 'preview'.
// The site-brief schema's `publishMode` field is a per-brief override of
// the agency default; when it's absent, fall through to the plugin's
// userConfig. This function is read at render-manifest time.
export function resolvePublishMode({ flagValue, brief } = {}) {
  if (flagValue) return flagValue;
  if (brief && typeof brief.publishMode === 'string' && brief.publishMode) return brief.publishMode;
  return readUserConfigDefault('default_publish_mode') || 'preview';
}

// Read a `default` from plugin.json#userConfig.<key>. Cached; returns null
// (not a string) on any miss so callers can fall through. Source of truth is
// the plugin manifest, so userConfig defaults can't drift from what ships.
let pluginManifestCache = null;
export function readUserConfigDefault(key) {
  if (!key) return null;
  if (pluginManifestCache === null) {
    const root = process.env.CLAUDE_PLUGIN_ROOT
      ? resolve(process.env.CLAUDE_PLUGIN_ROOT)
      : resolvePluginRoot();
    const manifestPath = resolve(root, '.claude-plugin/plugin.json');
    try {
      pluginManifestCache = existsSync(manifestPath)
        ? JSON.parse(readFileSync(manifestPath, 'utf8'))
        : {};
    } catch {
      pluginManifestCache = {};
    }
  }
  const entry = pluginManifestCache.userConfig && pluginManifestCache.userConfig[key];
  return entry && typeof entry.default === 'string' ? entry.default : null;
}

// Locate the plugin repo root when CLAUDE_PLUGIN_ROOT is not set — used by
// tests and direct `node scripts/*.mjs` invocations from the repo.
function resolvePluginRoot() {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i++) {
    if (existsSync(resolve(dir, '.claude-plugin/plugin.json'))) return dir;
    dir = resolve(dir, '..');
  }
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
}

export function ensureDir(dirPath) {
  if (!existsSync(dirPath)) mkdirSync(dirPath, { recursive: true });
}

// ---------- json io ----------

export function readJson(path) {
  const raw = readFileSync(path, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    const relErr = relative(process.cwd(), path);
    throw new Error(`${relErr}: invalid JSON — ${err.message}`);
  }
}

export function writeJson(path, value, { indent = 2, trailingNewline = true } = {}) {
  ensureDir(dirname(path));
  const body = JSON.stringify(value, null, indent) + (trailingNewline ? '\n' : '');
  writeFileSync(path, body, 'utf8');
}

// ---------- directory copy ----------

export function copyDir(src, dest, { exclude = null, onCopy = null, force = false } = {}) {
  if (!existsSync(src)) throw new Error(`Source not found: ${src}`);
  const stats = statSync(src);
  if (!stats.isDirectory()) throw new Error(`Source is not a directory: ${src}`);

  ensureDir(dest);
  let files = 0;
  let dirs = 0;

  function recurse(srcDir, destDir) {
    dirs++;
    for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
      const name = entry.name;
      if (entry.isDirectory()) {
        if (COPY_EXCLUDE_DIRS.has(name)) continue;
        if (exclude && exclude(name, 'dir')) continue;
        const nextSrc = join(srcDir, name);
        const nextDest = join(destDir, name);
        ensureDir(nextDest);
        recurse(nextSrc, nextDest);
      } else if (entry.isFile()) {
        if (COPY_EXCLUDE_FILES.has(name)) continue;
        if (exclude && exclude(name, 'file')) continue;
        const srcFile = join(srcDir, name);
        const destFile = join(destDir, name);
        if (existsSync(destFile) && !force) continue; // idempotent: skip existing
        copyFileSync(srcFile, destFile);
        files++;
        if (onCopy) onCopy(destFile);
      }
    }
  }

  recurse(src, dest);
  return { files, dirs };
}

// ---------- marker file ----------

export function markerPath(projectDir) {
  return join(projectDir, MARKER_FILENAME);
}

export function readMarker(projectDir) {
  const p = markerPath(projectDir);
  if (!existsSync(p)) return null;
  return readJson(p);
}

export function writeMarker(projectDir, marker) {
  const withTimestamps = {
    ...marker,
    updatedAt: new Date().toISOString(),
  };
  writeJson(markerPath(projectDir), withTimestamps);
  return withTimestamps;
}

export function defaultWorkflowStatus() {
  const status = {};
  for (const phase of WORKFLOW_PHASES) status[phase] = 'pending';
  return status;
}

// ---------- starter manifest ----------

export function readStarterManifest(repoRoot, starterId) {
  const p = resolve(repoRoot, 'starters', starterId, 'starter.json');
  if (!existsSync(p)) throw new Error(`Starter manifest not found: starters/${starterId}/starter.json`);
  return { manifest: readJson(p), path: p, starterDir: dirname(p) };
}

// Resolve the starter's site-profile file. Two naming conventions exist across
// the shipped starters: siteProfile (astro-brochure) and siteFallback
// (astro-sanity, sveltekit-business).
export function resolveSiteProfilePath(manifest, projectDir) {
  const cc = manifest.customizationContract || {};
  const rel = cc.siteProfile || cc.siteFallback || null;
  if (!rel) return null;
  return { relPath: rel, absPath: join(projectDir, rel), key: cc.siteProfile ? 'siteProfile' : 'siteFallback' };
}

export function resolveDesignTokensPath(manifest, projectDir) {
  const rel = (manifest.customizationContract || {}).designTokens;
  if (!rel) return null;
  return { relPath: rel, absPath: join(projectDir, rel) };
}

// ---------- hashing / normalization ----------

export function sha256(input) {
  return createHash('sha256').update(input).digest('hex');
}

export function hashFile(path) {
  if (!existsSync(path)) return null;
  return sha256(readFileSync(path));
}

export function normalizeHex(value) {
  if (typeof value !== 'string') return value;
  const v = value.trim();
  const m3 = v.match(/^#([0-9a-fA-F]{3})$/);
  if (m3) {
    const [r, g, b] = m3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const m6 = v.match(/^#([0-9a-fA-F]{6})$/);
  if (m6) return `#${m6[1].toLowerCase()}`;
  return null; // invalid hex → caller decides how to handle
}

export function kebab(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

// ---------- css var replacement ----------

// Replace a single `--var-name: <value>;` declaration. Preserves indentation
// and anything after the value up to and including the semicolon (comments).
// Returns { css, replaced }. replaced=false means the variable wasn't present.
export function replaceCssVar(css, varName, newValue) {
  const re = new RegExp(`(^[ \\t]*${escapeReg(varName)}\\s*:\\s*)([^;\\n]+)(;)`, 'm');
  let replaced = false;
  const next = css.replace(re, (_m, prefix, _old, semi) => {
    replaced = true;
    return `${prefix}${newValue}${semi}`;
  });
  return { css: next, replaced };
}

function escapeReg(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// ---------- feature / nav helpers ----------

// Build a nav primary list from brief.pagesRequired. Always includes home as
// root ('/') if present; all other pages use /<slug> as href. Preserves order.
export function buildPrimaryNav(pagesRequired = []) {
  return pagesRequired
    .filter((p) => p && typeof p.slug === 'string' && typeof p.title === 'string')
    .map((p) => ({ label: p.title, href: p.slug === 'home' ? '/' : `/${p.slug}` }));
}

// Build a default footer given primary nav + legal pages (from brief).
export function buildFooterColumns({ primary = [], legalPages = [] } = {}) {
  const explore = primary.length
    ? [{ heading: 'Explore', links: primary.slice(0, 6) }]
    : [];
  const legal = legalPages.length
    ? [{
        heading: 'Legal',
        links: legalPages.map((id) => ({
          label: legalLabel(id),
          href: `/${legalHref(id)}`,
        })),
      }]
    : [];
  return [...explore, ...legal];
}

function legalLabel(id) {
  switch (id) {
    case 'privacy-policy': return 'Privacy';
    case 'terms-of-service': return 'Terms';
    case 'cookie-policy': return 'Cookies';
    case 'accessibility-statement': return 'Accessibility';
    case 'dmca': return 'DMCA';
    case 'code-of-conduct': return 'Code of Conduct';
    case 'ada-compliance': return 'ADA Compliance';
    default: return id;
  }
}
function legalHref(id) {
  if (id === 'privacy-policy') return 'privacy';
  if (id === 'terms-of-service') return 'terms';
  return id;
}

// Truncate a string to a hard max with mid-string ellipsis-safe behavior.
// Used for SEO shortDescription (≤160 chars per content-seo-standards).
export function truncate(str, max = 160) {
  if (!str || typeof str !== 'string') return str;
  const s = str.trim();
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + '…';
}

// Relative path, always POSIX-style for artifact fields (journal-safe).
export function relPosix(from, to) {
  return relative(from, to).split(/\\|\//).join('/');
}

export { basename };
