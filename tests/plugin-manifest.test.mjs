import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const manifestPath = resolve(repoRoot, '.claude-plugin/plugin.json');

test('plugin.json exists', () => {
  assert.ok(existsSync(manifestPath), 'plugin.json should exist');
});

test('plugin.json parses as JSON', () => {
  const raw = readFileSync(manifestPath, 'utf8');
  assert.doesNotThrow(() => JSON.parse(raw));
});

test('plugin.json has required top-level fields', () => {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  for (const key of ['name', 'description', 'version']) {
    assert.ok(key in manifest, `missing ${key}`);
  }
  assert.equal(manifest.name, 'website-factory');
});

test('plugin.json has the four required userConfig keys', () => {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const required = [
    'default_workspace_root',
    'default_package_manager',
    'default_preview_platform',
    'default_publish_mode',
  ];
  for (const key of required) {
    assert.ok(manifest.userConfig && key in manifest.userConfig, `userConfig.${key} missing`);
    assert.equal(typeof manifest.userConfig[key], 'object');
    assert.ok(manifest.userConfig[key].type, `userConfig.${key}.type missing`);
  }
});

test('expected directories all exist', () => {
  const dirs = [
    'skills', 'agents', 'hooks', 'bin', 'scripts',
    'schemas', 'templates', 'config', 'starters',
    'docs', 'examples', 'tests',
  ];
  for (const d of dirs) {
    assert.ok(existsSync(resolve(repoRoot, d)), `missing directory: ${d}/`);
  }
});
