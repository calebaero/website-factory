// Tests for schemas/project-marker.schema.json and validateMarker() in
// scripts/lib/wf-common.mjs.
//
// The marker file is the single source of truth for pipeline state — every
// /run --resume reads it, every stage after copy-starter writes it. A
// malformed marker silently corrupts downstream stages, so we gate reads on
// schema validity.
//
// Node built-ins only.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateMarker } from '../scripts/lib/wf-common.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

// Minimal marker that satisfies all required top-level fields. Individual
// tests mutate clones to cover drift/malformed cases.
function baseMarker(overrides = {}) {
  return {
    markerVersion: '1.1.0',
    projectSlug: 'acme-widgets',
    productionArchetype: 'brochure',
    chosenStarter: 'astro-brochure',
    createdAt: new Date().toISOString(),
    workflowStatus: { createSite: 'complete' },
    ...overrides,
  };
}

test('validateMarker: clean marker validates', () => {
  const { valid, errors } = validateMarker(baseMarker(), { repoRoot });
  assert.equal(valid, true, `expected valid; errors: ${JSON.stringify(errors)}`);
});

test('validateMarker: accepts 1.0.0 markers (backward-compat)', () => {
  const marker = baseMarker({ markerVersion: '1.0.0' });
  delete marker.starter; // 1.0.0 markers had no starter block
  const { valid } = validateMarker(marker, { repoRoot });
  assert.equal(valid, true);
});

test('validateMarker: rejects markerVersion not matching 1.x.y', () => {
  const { valid, errors } = validateMarker(baseMarker({ markerVersion: '2.0.0' }), { repoRoot });
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.path === 'markerVersion' && e.code === 'pattern'),
    `expected markerVersion/pattern error; got ${JSON.stringify(errors)}`);
});

test('validateMarker: rejects non-kebab projectSlug', () => {
  const { valid, errors } = validateMarker(baseMarker({ projectSlug: 'NotKebabCase' }), { repoRoot });
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.path === 'projectSlug' && e.code === 'pattern'));
});

test('validateMarker: rejects unknown productionArchetype', () => {
  const { valid, errors } = validateMarker(baseMarker({ productionArchetype: 'saas' }), { repoRoot });
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.path === 'productionArchetype' && e.code === 'enum'));
});

test('validateMarker: rejects missing required field', () => {
  const marker = baseMarker();
  delete marker.chosenStarter;
  const { valid, errors } = validateMarker(marker, { repoRoot });
  assert.equal(valid, false);
  assert.ok(errors.some((e) => e.code === 'required' && /chosenStarter/.test(e.message)));
});

test('validateMarker: rejects unknown phase status', () => {
  const { valid, errors } = validateMarker(
    baseMarker({ workflowStatus: { createSite: 'complete', build: 'exploding' } }),
    { repoRoot },
  );
  assert.equal(valid, false);
  assert.ok(errors.some((e) => /workflowStatus\.build/.test(e.path) && e.code === 'enum'));
});

test('validateMarker: rejects starter.hash of wrong length', () => {
  const { valid, errors } = validateMarker(baseMarker({
    starter: {
      id: 'astro-brochure',
      hash: 'notasha',
      copiedAt: new Date().toISOString(),
    },
  }), { repoRoot });
  assert.equal(valid, false);
  assert.ok(errors.some((e) => /starter\.hash/.test(e.path) && e.code === 'pattern'));
});

test('validateMarker: accepts full starter block (id, version, hash, copiedAt)', () => {
  const { valid } = validateMarker(baseMarker({
    starter: {
      id: 'astro-brochure',
      version: '1.2.3',
      hash: 'a'.repeat(64),
      copiedAt: new Date().toISOString(),
    },
  }), { repoRoot });
  assert.equal(valid, true);
});

test('validateMarker: history entries require at + event', () => {
  const { valid, errors } = validateMarker(baseMarker({
    history: [{ at: new Date().toISOString() }],
  }), { repoRoot });
  assert.equal(valid, false);
  assert.ok(errors.some((e) => /history\[0\]/.test(e.path) && e.code === 'required' && /event/.test(e.message)));
});

test('validateMarker: tolerates additional top-level keys (forwards-compat)', () => {
  const { valid } = validateMarker(baseMarker({ cms: { provider: 'sanity' }, qa: { status: 'pass' } }), { repoRoot });
  assert.equal(valid, true);
});
