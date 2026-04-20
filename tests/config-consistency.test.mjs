// Cross-check the three config sources of truth against each other and
// against the shipped starters. These files must agree or the planner and
// scaffold pipeline start emitting contradictory results:
//
//   config/archetypes.json         — archetype definitions + selection rules
//   config/stack-policies.json     — per-archetype framework/library policy
//   config/feature-matrix.json     — feature/archetype support map
//   starters/*/starter.json        — per-starter manifest
//   schemas/site-brief.schema.json — brief field vocabulary
//
// Node built-ins only. Same no-runtime-deps rule as the rest of tests/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const archetypes = JSON.parse(readFileSync(resolve(repoRoot, 'config/archetypes.json'), 'utf8'));
const stackPolicies = JSON.parse(readFileSync(resolve(repoRoot, 'config/stack-policies.json'), 'utf8'));
const featureMatrix = JSON.parse(readFileSync(resolve(repoRoot, 'config/feature-matrix.json'), 'utf8'));
const briefSchema = JSON.parse(readFileSync(resolve(repoRoot, 'schemas/site-brief.schema.json'), 'utf8'));

const archetypeNames = Object.keys(archetypes.archetypes);

function listStarterManifests() {
  const dir = resolve(repoRoot, 'starters');
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name, 'starter.json');
    if (existsSync(p) && statSync(p).isFile()) {
      out.push({ name, path: p, manifest: JSON.parse(readFileSync(p, 'utf8')) });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const starters = listStarterManifests();

// ---------- archetypes ↔ stack-policies ----------

test('every archetype has a matching stack policy', () => {
  for (const name of archetypeNames) {
    assert.ok(stackPolicies.policies[name],
      `stack-policies.json missing policies.${name}`);
  }
});

test('archetypes.json and stack-policies.json agree on framework + package manager', () => {
  for (const name of archetypeNames) {
    const a = archetypes.archetypes[name].stack;
    const p = stackPolicies.policies[name];
    assert.equal(p.framework, a.framework,
      `${name}: archetypes stack.framework=${a.framework} ≠ stack-policies framework=${p.framework}`);
    assert.equal(p.packageManager, a.packageManager,
      `${name}: archetypes stack.packageManager=${a.packageManager} ≠ stack-policies packageManager=${p.packageManager}`);
    assert.equal(p.language, a.language,
      `${name}: language drift (${a.language} vs ${p.language})`);
    assert.equal(p.styling, a.styling,
      `${name}: styling drift (${a.styling} vs ${p.styling})`);
    assert.equal(p.nodeVersion, a.nodeVersion,
      `${name}: nodeVersion drift (${a.nodeVersion} vs ${p.nodeVersion})`);
  }
});

// ---------- archetypes ↔ starters ----------

test('every archetype.starter points at an existing starter manifest', () => {
  const starterIds = new Set(starters.map((s) => s.manifest.id));
  for (const name of archetypeNames) {
    const id = archetypes.archetypes[name].starter;
    assert.ok(starterIds.has(id),
      `archetypes.${name}.starter = "${id}" but no starters/${id}/starter.json`);
  }
});

test('every starter.archetype maps back to a declared archetype', () => {
  for (const { name, manifest } of starters) {
    assert.ok(archetypeNames.includes(manifest.archetype),
      `${name}/starter.json archetype "${manifest.archetype}" not in archetypes.json`);
  }
});

test('starter.features.supported ⊆ archetypes.allowedFeatures for its archetype', () => {
  for (const { name, manifest } of starters) {
    const allowed = new Set(archetypes.archetypes[manifest.archetype].allowedFeatures || []);
    for (const f of manifest.features?.supported || []) {
      assert.ok(allowed.has(f),
        `${name}: feature "${f}" supported by starter but not in archetypes.${manifest.archetype}.allowedFeatures`);
    }
  }
});

test('archetype.disallowedFeatures ⊆ starter.features.disallowed for its archetype', () => {
  // Starters may be MORE restrictive than their archetype (e.g. sveltekit
  // disallows multi-language even though app_lite permits it in principle).
  // But starters MUST forbid at least what the archetype forbids — otherwise
  // a starter would be advertising support for a feature the archetype bans.
  for (const { name, manifest } of starters) {
    const archDisallowed = archetypes.archetypes[manifest.archetype].disallowedFeatures || [];
    const starterDisallowed = new Set(manifest.features?.disallowed || []);
    for (const f of archDisallowed) {
      assert.ok(starterDisallowed.has(f),
        `${name}: archetypes.${manifest.archetype}.disallowedFeatures has "${f}" but starter.features.disallowed does not`);
    }
  }
});

// ---------- feature-matrix coverage ----------

test('every allowedFeatures entry exists in feature-matrix', () => {
  const known = new Set(Object.keys(featureMatrix.features));
  for (const name of archetypeNames) {
    for (const f of archetypes.archetypes[name].allowedFeatures || []) {
      assert.ok(known.has(f),
        `archetypes.${name}.allowedFeatures references unknown feature "${f}"`);
    }
  }
});

test('every feature in feature-matrix has a support entry for every archetype', () => {
  for (const [feat, def] of Object.entries(featureMatrix.features)) {
    for (const name of archetypeNames) {
      assert.ok(def.support && def.support[name],
        `feature-matrix.features.${feat}.support missing "${name}"`);
      assert.ok(def.support[name].level,
        `feature-matrix.features.${feat}.support.${name}.level missing`);
      assert.ok(['supported', 'supported-with-caveat', 'unsupported'].includes(def.support[name].level),
        `feature-matrix.features.${feat}.support.${name}.level "${def.support[name].level}" not a valid level`);
    }
  }
});

test('feature-matrix unsupported ↔ archetype.disallowedFeatures are consistent', () => {
  for (const [feat, def] of Object.entries(featureMatrix.features)) {
    for (const name of archetypeNames) {
      const mx = def.support[name].level === 'unsupported';
      const arch = (archetypes.archetypes[name].disallowedFeatures || []).includes(feat);
      // An archetype's disallowedFeatures is the authoritative denial list.
      // The matrix may only mark a feature unsupported when the archetype
      // explicitly disallows it (and vice versa) — otherwise one of the two
      // files is lying.
      assert.equal(mx, arch,
        `${feat} / ${name}: matrix.unsupported=${mx} but archetypes.disallowedFeatures has it = ${arch}`);
    }
  }
});

test('feature-matrix forcingRules reference known features and archetypes', () => {
  const knownFeatures = new Set(Object.keys(featureMatrix.features));
  for (const rule of featureMatrix.forcingRules || []) {
    assert.ok(knownFeatures.has(rule.feature),
      `forcingRules references unknown feature "${rule.feature}"`);
    assert.ok(archetypeNames.includes(rule.archetype),
      `forcingRules references unknown archetype "${rule.archetype}"`);
  }
});

// ---------- starter briefFields ↔ site-brief schema ----------

test('starter.briefFields.siteBrief keys all exist in site-brief schema', () => {
  const known = new Set(Object.keys(briefSchema.properties || {}));
  for (const { name, manifest } of starters) {
    const fields = manifest.briefFields?.siteBrief;
    if (!Array.isArray(fields)) continue; // briefFields is optional
    for (const key of fields) {
      assert.ok(known.has(key),
        `${name}/starter.json briefFields.siteBrief references unknown brief field "${key}"`);
    }
  }
});

// ---------- refusalRules reference known archetypes ----------

test('archetypes.refusalRules reference known archetypes only', () => {
  for (const rule of archetypes.refusalRules || []) {
    const m = rule.match || {};
    const candidates = [];
    if (m.archetype) candidates.push(m.archetype);
    if (Array.isArray(m.archetypeIn)) candidates.push(...m.archetypeIn);
    for (const a of candidates) {
      assert.ok(archetypeNames.includes(a),
        `refusalRules.${rule.id} references unknown archetype "${a}"`);
    }
  }
});

test('archetypes.selectionRules reference known archetypes only', () => {
  for (const rule of archetypes.selectionRules || []) {
    assert.ok(archetypeNames.includes(rule.archetype),
      `selectionRules.${rule.id} references unknown archetype "${rule.archetype}"`);
  }
});
