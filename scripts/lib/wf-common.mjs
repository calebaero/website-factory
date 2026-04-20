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
// Bumped 1.0.0 → 1.1.0 when the optional `starter` block (id/version/hash/copiedAt)
// was added so `/run --resume` can detect starter drift. Existing 1.0.0 markers
// stay valid — the schema accepts any 1.x.y.
export const MARKER_VERSION = '1.1.0';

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

// ---------- json schema validator ----------

// Hand-rolled draft-07 validator sufficient for every schema in schemas/.
// Supports: type, enum, const, $ref (#/path), allOf/anyOf/oneOf/not, string
// constraints (minLength/maxLength/pattern/format), numeric (minimum/maximum),
// arrays (minItems/maxItems/uniqueItems/items), objects (required/properties/
// additionalProperties/patternProperties/definitions).
//
// Intentionally NOT supported: if/then/else, dependencies, propertyNames,
// multipleOf, exclusiveMinimum/Maximum, content*. None of these appear in our
// schemas or in the draft-07 metaschema subset we validate against.
//
// Returns { valid, errors }. `errors` is an array of { path, code, message }.
// Pass `{ root }` only when validating against a foreign schema (e.g. when
// validating one schema file against the draft-07 metaschema); otherwise the
// validator uses the schema itself as the $ref root.
export function validateAgainstSchema(value, schema, { root = schema, path = '' } = {}) {
  const errors = [];
  _validateNode(value, schema, root, path, errors);
  return { valid: errors.length === 0, errors };
}

function _validateNode(value, sub, root, path, errors) {
  if (sub === true) return;
  if (sub === false) {
    errors.push({ path: path || '(root)', code: 'false-schema', message: 'schema is `false` — no value is valid here' });
    return;
  }
  if (!sub || typeof sub !== 'object') return;

  if (sub.$ref) {
    const target = _resolveRef(sub.$ref, root);
    if (target === undefined) {
      errors.push({ path: path || '(root)', code: '$ref', message: `Unresolvable $ref: ${sub.$ref}` });
    } else {
      _validateNode(value, target, root, path, errors);
    }
    return;
  }

  // type check — fail-fast so downstream checks don't explode.
  if (sub.type) {
    const actual = _typeOf(value);
    const types = Array.isArray(sub.type) ? sub.type : [sub.type];
    const ok = types.some((t) => {
      if (t === 'number') return actual === 'number' || actual === 'integer';
      if (t === 'integer') return actual === 'integer';
      return actual === t;
    });
    if (!ok) {
      errors.push({ path: path || '(root)', code: 'type', message: `expected ${types.join(' | ')}, got ${actual}` });
      return;
    }
  }

  if (Array.isArray(sub.enum)) {
    if (!sub.enum.some((e) => _deepEqual(e, value))) {
      errors.push({ path: path || '(root)', code: 'enum', message: `value ${JSON.stringify(value)} not in [${sub.enum.map((v) => JSON.stringify(v)).join(', ')}]` });
    }
  }
  if ('const' in sub) {
    if (!_deepEqual(sub.const, value)) {
      errors.push({ path: path || '(root)', code: 'const', message: `value ${JSON.stringify(value)} !== const ${JSON.stringify(sub.const)}` });
    }
  }

  if (Array.isArray(sub.allOf)) {
    for (let i = 0; i < sub.allOf.length; i++) {
      _validateNode(value, sub.allOf[i], root, path, errors);
    }
  }
  if (Array.isArray(sub.anyOf)) {
    const branchErrors = [];
    let anyOk = false;
    for (const branch of sub.anyOf) {
      const local = [];
      _validateNode(value, branch, root, path, local);
      if (local.length === 0) { anyOk = true; break; }
      branchErrors.push(local);
    }
    if (!anyOk) {
      errors.push({ path: path || '(root)', code: 'anyOf', message: `no anyOf branch matched (${branchErrors.length} branches failed)` });
    }
  }
  if (Array.isArray(sub.oneOf)) {
    let okCount = 0;
    for (const branch of sub.oneOf) {
      const local = [];
      _validateNode(value, branch, root, path, local);
      if (local.length === 0) okCount++;
    }
    if (okCount !== 1) {
      errors.push({ path: path || '(root)', code: 'oneOf', message: `expected exactly one oneOf branch to match, ${okCount} did` });
    }
  }
  if (sub.not !== undefined) {
    const local = [];
    _validateNode(value, sub.not, root, path, local);
    if (local.length === 0) {
      errors.push({ path: path || '(root)', code: 'not', message: 'value matched `not` schema' });
    }
  }

  if (typeof value === 'string') {
    if (typeof sub.minLength === 'number' && value.length < sub.minLength) {
      errors.push({ path: path || '(root)', code: 'minLength', message: `length ${value.length} < minLength ${sub.minLength}` });
    }
    if (typeof sub.maxLength === 'number' && value.length > sub.maxLength) {
      errors.push({ path: path || '(root)', code: 'maxLength', message: `length ${value.length} > maxLength ${sub.maxLength}` });
    }
    if (sub.pattern) {
      let re;
      try { re = new RegExp(sub.pattern); } catch { re = null; }
      if (re && !re.test(value)) {
        errors.push({ path: path || '(root)', code: 'pattern', message: `does not match /${sub.pattern}/` });
      }
    }
    if (sub.format) {
      const fmtMsg = _checkFormat(sub.format, value);
      if (fmtMsg) errors.push({ path: path || '(root)', code: 'format', message: fmtMsg });
    }
  }

  if (typeof value === 'number') {
    if (typeof sub.minimum === 'number' && value < sub.minimum) {
      errors.push({ path: path || '(root)', code: 'minimum', message: `${value} < minimum ${sub.minimum}` });
    }
    if (typeof sub.maximum === 'number' && value > sub.maximum) {
      errors.push({ path: path || '(root)', code: 'maximum', message: `${value} > maximum ${sub.maximum}` });
    }
  }

  if (Array.isArray(value)) {
    if (typeof sub.minItems === 'number' && value.length < sub.minItems) {
      errors.push({ path: path || '(root)', code: 'minItems', message: `items ${value.length} < minItems ${sub.minItems}` });
    }
    if (typeof sub.maxItems === 'number' && value.length > sub.maxItems) {
      errors.push({ path: path || '(root)', code: 'maxItems', message: `items ${value.length} > maxItems ${sub.maxItems}` });
    }
    if (sub.uniqueItems === true) {
      const seen = new Set();
      for (let i = 0; i < value.length; i++) {
        const k = JSON.stringify(value[i]);
        if (seen.has(k)) errors.push({ path: `${path}[${i}]`, code: 'uniqueItems', message: 'duplicate item' });
        seen.add(k);
      }
    }
    if (sub.items) {
      for (let i = 0; i < value.length; i++) {
        _validateNode(value[i], sub.items, root, `${path}[${i}]`, errors);
      }
    }
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if (Array.isArray(sub.required)) {
      for (const key of sub.required) {
        if (!(key in value) || value[key] === undefined) {
          errors.push({ path: path || '(root)', code: 'required', message: `missing required key "${key}"` });
        }
      }
    }
    if (sub.properties) {
      for (const key of Object.keys(sub.properties)) {
        if (key in value) _validateNode(value[key], sub.properties[key], root, path ? `${path}.${key}` : key, errors);
      }
    }
    if (sub.patternProperties) {
      for (const patternKey of Object.keys(sub.patternProperties)) {
        let re;
        try { re = new RegExp(patternKey); } catch { re = null; }
        if (!re) continue;
        for (const key of Object.keys(value)) {
          if (re.test(key)) _validateNode(value[key], sub.patternProperties[patternKey], root, path ? `${path}.${key}` : key, errors);
        }
      }
    }
    if (sub.additionalProperties === false && sub.properties) {
      const known = new Set(Object.keys(sub.properties));
      const patternRes = Object.keys(sub.patternProperties || {}).map((p) => {
        try { return new RegExp(p); } catch { return null; }
      }).filter(Boolean);
      for (const key of Object.keys(value)) {
        if (known.has(key) || key === '$schema') continue;
        if (patternRes.some((re) => re.test(key))) continue;
        errors.push({ path: path || '(root)', code: 'additionalProperties', message: `unknown key "${key}"` });
      }
    } else if (sub.additionalProperties && typeof sub.additionalProperties === 'object') {
      const knownProps = sub.properties ? new Set(Object.keys(sub.properties)) : new Set();
      for (const key of Object.keys(value)) {
        if (knownProps.has(key)) continue;
        _validateNode(value[key], sub.additionalProperties, root, path ? `${path}.${key}` : key, errors);
      }
    }
  }
}

function _resolveRef(ref, root) {
  if (!ref || !ref.startsWith('#')) return undefined;
  const frag = ref.slice(1);
  if (frag === '' || frag === '/') return root;
  const parts = frag.startsWith('/') ? frag.slice(1).split('/') : frag.split('/');
  let node = root;
  for (const raw of parts) {
    const p = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (node && typeof node === 'object' && p in node) node = node[p];
    else return undefined;
  }
  return node;
}

function _typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number' && Number.isInteger(v)) return 'integer';
  return typeof v;
}

function _deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a && b && typeof a === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return false;
}

function _checkFormat(format, value) {
  if (format === 'date-time') {
    const n = Date.parse(value);
    if (Number.isNaN(n)) return 'not a valid date-time';
    return null;
  }
  if (format === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'not a valid YYYY-MM-DD date';
    return null;
  }
  if (format === 'uri') {
    try { new URL(value); return null; } catch { return 'not a valid URI'; }
  }
  if (format === 'uri-reference') {
    // Accepts absolute URIs and relative references (including fragment-only).
    if (typeof value !== 'string' || value.length === 0) return 'not a valid URI reference';
    return null;
  }
  if (format === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'not a valid email';
    return null;
  }
  if (format === 'regex') {
    try { new RegExp(value); return null; } catch { return 'not a valid regex'; }
  }
  return null;
}

// ---------- marker validation ----------

let _markerSchemaCache = null;

export function loadMarkerSchema(repoRoot) {
  if (_markerSchemaCache) return _markerSchemaCache;
  const p = resolve(repoRoot, 'schemas/project-marker.schema.json');
  if (!existsSync(p)) throw new Error(`Marker schema not found: ${p}`);
  _markerSchemaCache = readJson(p);
  return _markerSchemaCache;
}

// Validate a marker object against schemas/project-marker.schema.json.
// Returns { valid, errors }. Does NOT throw on malformed markers — the caller
// decides whether to continue, prompt for --force, or refuse.
export function validateMarker(marker, { repoRoot } = {}) {
  const root = repoRoot || resolvePluginRoot();
  const schema = loadMarkerSchema(root);
  return validateAgainstSchema(marker, schema);
}

// ---------- starter directory hashing ----------

// Deterministic hash of a starter's shipped contents. Walks the directory in
// sorted order, hashes each file's content, then hashes the concatenated
// `path:filehash\n` lines. Skips the same exclusion set copy-starter uses so
// the hash in the marker stays stable against dev-only artifacts (.svelte-kit/,
// node_modules/, etc.).
//
// Used by the marker's `starter.hash` field for drift detection across
// create-site --resume runs.
export function hashStarterDir(starterDir) {
  if (!existsSync(starterDir) || !statSync(starterDir).isDirectory()) {
    throw new Error(`Starter directory not found: ${starterDir}`);
  }
  const entries = [];
  _walkForHash(starterDir, starterDir, entries);
  entries.sort((a, b) => a.rel.localeCompare(b.rel));
  const lines = entries.map((e) => `${e.rel}:${e.hash}`).join('\n');
  return sha256(lines);
}

function _walkForHash(root, dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name;
    const abs = join(dir, name);
    if (entry.isDirectory()) {
      if (COPY_EXCLUDE_DIRS.has(name)) continue;
      _walkForHash(root, abs, out);
    } else if (entry.isFile()) {
      if (COPY_EXCLUDE_FILES.has(name)) continue;
      const rel = relPosix(root, abs);
      out.push({ rel, hash: sha256(readFileSync(abs)) });
    }
  }
}

export { basename };
