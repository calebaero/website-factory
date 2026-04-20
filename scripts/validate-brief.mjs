#!/usr/bin/env node
// Validates a site-brief against schemas/site-brief.schema.json (JSON Schema draft-07 subset).
// Node built-ins only — no npm dependencies.
//
// Usage:
//   node scripts/validate-brief.mjs <path/to/brief.json> [--json] [--fix] [--schema <path>]
//
// Exit codes:
//   0 — valid (after fixes if --fix)
//   1 — invalid (errors present)
//   2 — could not load input or schema

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

// ---------- args ----------

const args = process.argv.slice(2);
let path = null;
let asJson = false;
let doFix = false;
let schemaPath = resolve(repoRoot, 'schemas/site-brief.schema.json');

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json') asJson = true;
  else if (a === '--fix') doFix = true;
  else if (a === '--schema') { schemaPath = resolveSchemaPath(args[++i]); }
  else if (a === '--help' || a === '-h') { printHelp(); process.exit(0); }
  else if (a.startsWith('--')) { die(`Unknown flag: ${a}`); }
  else if (path === null) path = resolve(a);
  else die(`Unexpected positional arg: ${a}`);
}

if (!path) { printHelp(); process.exit(2); }

function resolveSchemaPath(input) {
  if (!input) return schemaPath;
  const cwdResolved = resolve(input);
  if (existsSync(cwdResolved)) return cwdResolved;
  const pluginResolved = resolve(repoRoot, input);
  if (existsSync(pluginResolved)) return pluginResolved;
  return cwdResolved;
}

function printHelp() {
  process.stdout.write(
    'Usage: node scripts/validate-brief.mjs <path> [--json] [--fix] [--schema <path>]\n'
  );
}

function die(msg) {
  process.stderr.write(`validate-brief: ${msg}\n`);
  process.exit(2);
}

// ---------- load ----------

if (!existsSync(path)) die(`Brief not found: ${path}`);
if (!existsSync(schemaPath)) die(`Schema not found: ${schemaPath}`);

let brief;
try {
  brief = JSON.parse(readFileSync(path, 'utf8'));
} catch (err) {
  die(`Brief is not valid JSON: ${err.message}`);
}

let schema;
try {
  schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
} catch (err) {
  die(`Schema is not valid JSON: ${err.message}`);
}

// ---------- fix (pre-validate normalization) ----------

const fixes = [];

function kebab(str) {
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function normalizeHex(value) {
  if (typeof value !== 'string') return value;
  const v = value.trim();
  const m3 = v.match(/^#([0-9a-fA-F]{3})$/);
  if (m3) {
    const [r, g, b] = m3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const m6 = v.match(/^#([0-9a-fA-F]{6})$/);
  if (m6) return `#${m6[1].toLowerCase()}`;
  return value;
}

function trimStringsDeep(obj, path = '') {
  if (typeof obj === 'string') {
    const trimmed = obj.trim();
    if (trimmed !== obj) fixes.push({ path: path || '(root)', action: 'trim-whitespace' });
    return trimmed;
  }
  if (Array.isArray(obj)) return obj.map((v, i) => trimStringsDeep(v, `${path}[${i}]`));
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = trimStringsDeep(obj[k], path ? `${path}.${k}` : k);
    return out;
  }
  return obj;
}

if (doFix) {
  brief = trimStringsDeep(brief);

  if (!brief.briefVersion) {
    brief.briefVersion = '1.0.0';
    fixes.push({ path: 'briefVersion', action: 'set-default', value: '1.0.0' });
  }
  if (!brief.createdAt) {
    brief.createdAt = new Date().toISOString();
    fixes.push({ path: 'createdAt', action: 'set-default', value: brief.createdAt });
  }
  if (typeof brief.clientSlug === 'string' && brief.clientSlug.length) {
    const k = kebab(brief.clientSlug);
    if (k !== brief.clientSlug) {
      fixes.push({ path: 'clientSlug', action: 'kebab-case', from: brief.clientSlug, to: k });
      brief.clientSlug = k;
    }
  }
  if (brief.brandColors && typeof brief.brandColors === 'object') {
    for (const key of ['primary', 'secondary', 'accent', 'background', 'text']) {
      if (typeof brief.brandColors[key] === 'string' && brief.brandColors[key].length) {
        const normalized = normalizeHex(brief.brandColors[key]);
        if (normalized !== brief.brandColors[key]) {
          fixes.push({ path: `brandColors.${key}`, action: 'normalize-hex', from: brief.brandColors[key], to: normalized });
          brief.brandColors[key] = normalized;
        }
      }
    }
    if (Array.isArray(brief.brandColors.neutrals)) {
      brief.brandColors.neutrals = brief.brandColors.neutrals.map((v, i) => {
        const n = normalizeHex(v);
        if (n !== v) fixes.push({ path: `brandColors.neutrals[${i}]`, action: 'normalize-hex', from: v, to: n });
        return n;
      });
    }
  }
  if (Array.isArray(brief.pagesRequired)) {
    for (let i = 0; i < brief.pagesRequired.length; i++) {
      const page = brief.pagesRequired[i];
      if (page && typeof page.slug === 'string' && page.slug.length) {
        const k = kebab(page.slug);
        if (k !== page.slug) {
          fixes.push({ path: `pagesRequired[${i}].slug`, action: 'kebab-case', from: page.slug, to: k });
          page.slug = k;
        }
      }
    }
  }
}

// ---------- validate ----------

const errors = [];
const warnings = [];

function addError(path, code, message) { errors.push({ path: path || '(root)', code, message }); }
function addWarn(path, code, message, suggestedFix) {
  warnings.push({ path: path || '(root)', code, message, ...(suggestedFix !== undefined ? { suggestedFix } : {}) });
}

function resolveRef(ref) {
  if (!ref.startsWith('#/')) return null;
  const parts = ref.slice(2).split('/');
  let node = schema;
  for (const p of parts) {
    if (node && typeof node === 'object' && p in node) node = node[p];
    else return null;
  }
  return node;
}

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (Number.isInteger(v)) return 'integer';
  return typeof v;
}

function validate(value, sub, path) {
  if (!sub || typeof sub !== 'object') return;
  if (sub.$ref) {
    const target = resolveRef(sub.$ref);
    if (!target) addError(path, '$ref', `Unresolvable $ref: ${sub.$ref}`);
    else validate(value, target, path);
    return;
  }

  // type
  if (sub.type) {
    const actual = typeOf(value);
    const types = Array.isArray(sub.type) ? sub.type : [sub.type];
    const ok = types.some((t) => {
      if (t === 'number') return actual === 'number' || actual === 'integer';
      if (t === 'integer') return actual === 'integer';
      return actual === t;
    });
    if (!ok) {
      addError(path, 'type', `expected ${types.join(' | ')}, got ${actual}`);
      return; // downstream checks are meaningless
    }
  }

  // enum
  if (Array.isArray(sub.enum)) {
    if (!sub.enum.some((e) => deepEqual(e, value))) {
      addError(path, 'enum', `value ${JSON.stringify(value)} not in [${sub.enum.map((v) => JSON.stringify(v)).join(', ')}]`);
    }
  }

  // string constraints
  if (typeof value === 'string') {
    if (typeof sub.minLength === 'number' && value.length < sub.minLength) {
      addError(path, 'minLength', `length ${value.length} < minLength ${sub.minLength}`);
    }
    if (typeof sub.maxLength === 'number' && value.length > sub.maxLength) {
      addError(path, 'maxLength', `length ${value.length} > maxLength ${sub.maxLength}`);
    }
    if (sub.pattern) {
      let re;
      try { re = new RegExp(sub.pattern); } catch { re = null; }
      if (re && !re.test(value)) {
        addError(path, 'pattern', `does not match /${sub.pattern}/`);
      }
    }
    if (sub.format) {
      const fmtMsg = checkFormat(sub.format, value);
      if (fmtMsg) addError(path, 'format', fmtMsg);
    }
  }

  // number constraints
  if (typeof value === 'number') {
    if (typeof sub.minimum === 'number' && value < sub.minimum) addError(path, 'minimum', `${value} < minimum ${sub.minimum}`);
    if (typeof sub.maximum === 'number' && value > sub.maximum) addError(path, 'maximum', `${value} > maximum ${sub.maximum}`);
  }

  // array constraints
  if (Array.isArray(value)) {
    if (typeof sub.minItems === 'number' && value.length < sub.minItems) addError(path, 'minItems', `items ${value.length} < minItems ${sub.minItems}`);
    if (typeof sub.maxItems === 'number' && value.length > sub.maxItems) addError(path, 'maxItems', `items ${value.length} > maxItems ${sub.maxItems}`);
    if (sub.uniqueItems === true) {
      const seen = new Set();
      for (let i = 0; i < value.length; i++) {
        const k = JSON.stringify(value[i]);
        if (seen.has(k)) addError(`${path}[${i}]`, 'uniqueItems', `duplicate item`);
        seen.add(k);
      }
    }
    if (sub.items) {
      for (let i = 0; i < value.length; i++) {
        validate(value[i], sub.items, `${path}[${i}]`);
      }
    }
  }

  // object constraints
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if (Array.isArray(sub.required)) {
      for (const key of sub.required) {
        if (!(key in value) || value[key] === undefined) {
          addError(path, 'required', `missing required key "${key}"`);
        }
      }
    }
    if (sub.properties) {
      for (const key of Object.keys(sub.properties)) {
        if (key in value) validate(value[key], sub.properties[key], path ? `${path}.${key}` : key);
      }
    }
    if (sub.additionalProperties === false && sub.properties) {
      const known = new Set(Object.keys(sub.properties));
      for (const key of Object.keys(value)) {
        if (!known.has(key) && key !== '$schema') {
          addError(path, 'additionalProperties', `unknown key "${key}"`);
        }
      }
    } else if (sub.additionalProperties && typeof sub.additionalProperties === 'object') {
      const knownProps = sub.properties ? new Set(Object.keys(sub.properties)) : new Set();
      for (const key of Object.keys(value)) {
        if (!knownProps.has(key)) {
          validate(value[key], sub.additionalProperties, path ? `${path}.${key}` : key);
        }
      }
    }
  }
}

function checkFormat(format, value) {
  if (format === 'date-time') {
    // Accepts ISO 8601 date-time; Date.parse is permissive but good enough.
    const n = Date.parse(value);
    if (Number.isNaN(n)) return `not a valid date-time`;
    return null;
  }
  if (format === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return `not a valid YYYY-MM-DD date`;
    return null;
  }
  if (format === 'uri') {
    try { new URL(value); return null; }
    catch { return `not a valid URI`; }
  }
  if (format === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `not a valid email`;
    return null;
  }
  return null;
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a && b && typeof a === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return false;
}

validate(brief, schema, '');

// ---------- write fixes ----------

let fixesApplied = 0;
if (doFix && fixes.length && errors.length === 0) {
  const pretty = JSON.stringify(brief, null, 2) + '\n';
  writeFileSync(path, pretty, 'utf8');
  fixesApplied = fixes.length;
}

// ---------- output ----------

const result = {
  path: relative(repoRoot, path),
  schema: relative(repoRoot, schemaPath),
  briefVersion: brief.briefVersion || null,
  valid: errors.length === 0,
  errors,
  warnings,
  fixes,
  fixesApplied,
  summary: {
    errors: errors.length,
    warnings: warnings.length,
    fixesApplied,
  },
};

if (asJson) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} else {
  const out = [];
  out.push(`Validating: ${result.path}`);
  out.push(`Schema:     ${result.schema}${result.briefVersion ? ` (brief v${result.briefVersion})` : ''}`);
  out.push('');
  if (errors.length) {
    out.push(`ERRORS (${errors.length}):`);
    for (const e of errors) out.push(`  - ${e.path}: ${e.code} — ${e.message}`);
    out.push('');
  }
  if (warnings.length) {
    out.push(`WARNINGS (${warnings.length}):`);
    for (const w of warnings) out.push(`  - ${w.path}: ${w.code} — ${w.message}`);
    out.push('');
  }
  if (fixes.length) {
    let label;
    if (!doFix) label = `SUGGESTED FIXES (${fixes.length}, run with --fix to apply)`;
    else if (fixesApplied > 0) label = `FIXES APPLIED (${fixesApplied})`;
    else label = `FIXES NOT APPLIED (${fixes.length} — errors remain, re-run --fix after content errors are resolved)`;
    out.push(`${label}:`);
    for (const f of fixes) {
      const detail = f.from !== undefined ? ` ${JSON.stringify(f.from)} → ${JSON.stringify(f.to)}` : (f.value !== undefined ? ` ${JSON.stringify(f.value)}` : '');
      out.push(`  - ${f.path}: ${f.action}${detail}`);
    }
    out.push('');
  }
  out.push(`Result: ${errors.length ? 'INVALID' : 'VALID'} — ${errors.length} errors, ${warnings.length} warnings, ${fixesApplied} fixes applied.`);
  process.stdout.write(out.join('\n') + '\n');
}

process.exit(errors.length > 0 ? 1 : 0);
