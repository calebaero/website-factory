#!/usr/bin/env node
// Validates .claude-plugin/plugin.json structurally.
// Node built-ins only — no npm dependencies.

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const manifestPath = resolve(repoRoot, '.claude-plugin/plugin.json');

const errors = [];
const warnings = [];

function fail(msg) { errors.push(msg); }
function warn(msg) { warnings.push(msg); }

if (!existsSync(manifestPath)) {
  fail(`Missing manifest: ${manifestPath}`);
  report();
  process.exit(1);
}

let raw;
try {
  raw = readFileSync(manifestPath, 'utf8');
} catch (err) {
  fail(`Cannot read manifest: ${err.message}`);
  report();
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(raw);
} catch (err) {
  fail(`Manifest is not valid JSON: ${err.message}`);
  report();
  process.exit(1);
}

const requiredTopLevel = ['name', 'description', 'version'];
for (const key of requiredTopLevel) {
  if (!(key in manifest)) fail(`Missing required top-level key: "${key}"`);
}

if (manifest.name && manifest.name !== 'website-factory') {
  warn(`Plugin name is "${manifest.name}", expected "website-factory" for this repo.`);
}

if (manifest.version && !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(manifest.version)) {
  warn(`Version "${manifest.version}" does not look like semver.`);
}

const expectedUserConfigKeys = [
  'default_workspace_root',
  'default_package_manager',
  'default_preview_platform',
  'default_publish_mode',
];

if (!manifest.userConfig || typeof manifest.userConfig !== 'object') {
  fail('Missing or non-object "userConfig".');
} else {
  for (const key of expectedUserConfigKeys) {
    if (!(key in manifest.userConfig)) {
      fail(`userConfig is missing expected key: "${key}"`);
    } else {
      const entry = manifest.userConfig[key];
      if (!entry || typeof entry !== 'object') {
        fail(`userConfig.${key} must be an object.`);
        continue;
      }
      if (!entry.type) fail(`userConfig.${key} is missing "type".`);
      if (!entry.description) warn(`userConfig.${key} has no "description".`);
    }
  }
  for (const key of Object.keys(manifest.userConfig)) {
    if (!expectedUserConfigKeys.includes(key)) {
      warn(`userConfig has unexpected key: "${key}" (not wrong, just not in the agency-default list).`);
    }
  }
}

const expectedDirs = [
  'skills', 'agents', 'hooks', 'bin', 'scripts',
  'schemas', 'templates', 'config', 'starters',
  'docs', 'examples', 'tests',
];
for (const dir of expectedDirs) {
  if (!existsSync(resolve(repoRoot, dir))) {
    warn(`Expected directory missing: ${dir}/`);
  }
}

report();
process.exit(errors.length > 0 ? 1 : 0);

function report() {
  if (errors.length === 0 && warnings.length === 0) {
    console.log('plugin.json OK — all required fields present, userConfig complete.');
    return;
  }
  if (errors.length > 0) {
    console.error('ERRORS:');
    for (const e of errors) console.error('  - ' + e);
  }
  if (warnings.length > 0) {
    console.warn('WARNINGS:');
    for (const w of warnings) console.warn('  - ' + w);
  }
  if (errors.length === 0) {
    console.log('plugin.json OK (with warnings above).');
  }
}
