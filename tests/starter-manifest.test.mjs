// Sanity tests for schemas/starter-manifest.schema.json and the three
// shipped starters' starter.json files. We:
//   - assert the schema parses, has draft-07 metadata, $id, title, required[]
//   - assert every required key is defined in properties
//   - validate each starters/<id>/starter.json against the schema using a
//     tiny inline JSON-Schema subset validator (same subset as
//     scripts/validate-brief.mjs).
//
// Node built-ins only — matches the plugin's no-runtime-deps rule.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const schemaPath = resolve(repoRoot, 'schemas/starter-manifest.schema.json');
const startersDir = resolve(repoRoot, 'starters');

// ---------- schema smoke ----------

test('starter-manifest schema parses + has draft-07 metadata', () => {
  assert.ok(existsSync(schemaPath), `schema must exist: ${schemaPath}`);
  const text = readFileSync(schemaPath, 'utf8');
  let schema;
  try { schema = JSON.parse(text); }
  catch (err) { throw new Error(`schema is not valid JSON: ${err.message}`); }

  assert.equal(schema.$schema, 'http://json-schema.org/draft-07/schema#',
    '$schema must be draft-07');
  assert.ok(schema.$id, '$id should be set');
  assert.ok(schema.title, 'title should be set');
  assert.equal(schema.type, 'object', 'root type must be object');
  assert.ok(Array.isArray(schema.required) && schema.required.length > 0,
    'required[] must be non-empty');
  assert.ok(schema.properties && typeof schema.properties === 'object',
    'properties{} must be defined');

  for (const key of schema.required) {
    assert.ok(schema.properties[key],
      `required key "${key}" has no property definition`);
  }

  assert.ok(!text.includes('additonalProperties'), 'typo "additonalProperties"');
  assert.ok(!text.includes('"requried"'), 'typo "requried"');
  assert.ok(!text.includes('"enum":[]'), 'empty enum[] is meaningless');
});

test('starter-manifest schema includes the expected top-level required keys', () => {
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  for (const key of ['id', 'displayName', 'archetype', 'version', 'summary',
    'stack', 'commands', 'envVars', 'customizationContract',
    'features', 'hosting']) {
    assert.ok(schema.required.includes(key),
      `starter-manifest must require "${key}"`);
  }
});

test('starter-manifest archetype enum matches brochure / editable_brochure / app_lite', () => {
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  assert.deepEqual(schema.properties.archetype.enum.slice().sort(),
    ['app_lite', 'brochure', 'editable_brochure'].sort());
});

// ---------- validate each shipped starter ----------

function listStarterManifests() {
  if (!existsSync(startersDir)) return [];
  const out = [];
  for (const name of readdirSync(startersDir)) {
    const manifest = join(startersDir, name, 'starter.json');
    if (existsSync(manifest) && statSync(manifest).isFile()) out.push(manifest);
  }
  return out.sort();
}

// Minimal draft-07 subset validator — mirrors scripts/validate-brief.mjs.
function makeValidator(schema) {
  const errors = [];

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

  function deepEqual(a, b) {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a && b && typeof a === 'object') return JSON.stringify(a) === JSON.stringify(b);
    return false;
  }

  function validate(value, sub, path) {
    if (!sub || typeof sub !== 'object') return;
    if (sub.$ref) {
      const target = resolveRef(sub.$ref);
      if (!target) errors.push({ path, code: '$ref', message: `unresolvable ${sub.$ref}` });
      else validate(value, target, path);
      return;
    }

    if (sub.type) {
      const actual = typeOf(value);
      const types = Array.isArray(sub.type) ? sub.type : [sub.type];
      const ok = types.some((t) => {
        if (t === 'number') return actual === 'number' || actual === 'integer';
        if (t === 'integer') return actual === 'integer';
        return actual === t;
      });
      if (!ok) {
        errors.push({ path, code: 'type', message: `expected ${types.join(' | ')}, got ${actual}` });
        return;
      }
    }

    if (Array.isArray(sub.enum)) {
      if (!sub.enum.some((e) => deepEqual(e, value))) {
        errors.push({ path, code: 'enum', message: `value ${JSON.stringify(value)} not in enum` });
      }
    }

    if (typeof value === 'string') {
      if (typeof sub.minLength === 'number' && value.length < sub.minLength) {
        errors.push({ path, code: 'minLength', message: `length ${value.length} < ${sub.minLength}` });
      }
      if (typeof sub.maxLength === 'number' && value.length > sub.maxLength) {
        errors.push({ path, code: 'maxLength', message: `length ${value.length} > ${sub.maxLength}` });
      }
      if (sub.pattern) {
        let re;
        try { re = new RegExp(sub.pattern); } catch { re = null; }
        if (re && !re.test(value)) {
          errors.push({ path, code: 'pattern', message: `does not match /${sub.pattern}/` });
        }
      }
    }

    if (typeof value === 'number') {
      if (typeof sub.minimum === 'number' && value < sub.minimum) {
        errors.push({ path, code: 'minimum', message: `${value} < ${sub.minimum}` });
      }
    }

    if (Array.isArray(value)) {
      if (sub.uniqueItems === true) {
        const seen = new Set();
        for (let i = 0; i < value.length; i++) {
          const k = JSON.stringify(value[i]);
          if (seen.has(k)) errors.push({ path: `${path}[${i}]`, code: 'uniqueItems', message: 'duplicate' });
          seen.add(k);
        }
      }
      if (sub.items) {
        for (let i = 0; i < value.length; i++) {
          validate(value[i], sub.items, `${path}[${i}]`);
        }
      }
    }

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (Array.isArray(sub.required)) {
        for (const key of sub.required) {
          if (!(key in value) || value[key] === undefined) {
            errors.push({ path, code: 'required', message: `missing "${key}"` });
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
            errors.push({ path, code: 'additionalProperties', message: `unknown key "${key}"` });
          }
        }
      } else if (sub.additionalProperties && typeof sub.additionalProperties === 'object') {
        const known = sub.properties ? new Set(Object.keys(sub.properties)) : new Set();
        for (const key of Object.keys(value)) {
          if (!known.has(key)) {
            validate(value[key], sub.additionalProperties, path ? `${path}.${key}` : key);
          }
        }
      }
    }
  }

  return {
    run(value) {
      errors.length = 0;
      validate(value, schema, '');
      return errors.slice();
    },
  };
}

const manifestPaths = listStarterManifests();

test('at least one shipped starter.json exists', () => {
  assert.ok(manifestPaths.length > 0,
    'expected starters/<id>/starter.json to exist for at least one starter');
});

for (const manifestPath of manifestPaths) {
  const label = manifestPath.split('/').slice(-2).join('/');
  test(`starter validates against starter-manifest schema: ${label}`, () => {
    const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const validator = makeValidator(schema);
    const errs = validator.run(manifest);
    assert.equal(errs.length, 0,
      `expected zero validation errors, got:\n${errs.map((e) => `  - ${e.path || '(root)'}: ${e.code} — ${e.message}`).join('\n')}`);
  });

  test(`starter.id matches directory name: ${label}`, () => {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const dirName = manifestPath.split('/').slice(-2, -1)[0];
    assert.equal(manifest.id, dirName,
      `starter.json "id" must match the directory name`);
  });
}
