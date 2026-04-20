// Metaschema validation: every schema we ship under schemas/*.schema.json
// must validate against schemas/draft-07-subset.schema.json. That subset is
// the slice of draft-07 our runtime validator actually understands — if a
// schema author writes a keyword the validator can't enforce, we'd ship a
// contract that silently passes unrelated inputs. This test catches it.
//
// Also: the subset metaschema itself validates against itself (reflexive —
// every feature the metaschema uses, the validator can check).
//
// Node built-ins only.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAgainstSchema } from '../scripts/lib/wf-common.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const schemasDir = resolve(repoRoot, 'schemas');

const metaschema = JSON.parse(readFileSync(resolve(schemasDir, 'draft-07-subset.schema.json'), 'utf8'));

// All shipped schemas — excludes the subset metaschema itself (tested
// separately below) and any non-schema files (e.g. README.md).
const schemaFiles = readdirSync(schemasDir)
  .filter((f) => f.endsWith('.schema.json') && f !== 'draft-07-subset.schema.json')
  .sort();

test('metaschema: discovered at least the four shipped contracts', () => {
  // Regression: if we ever delete schemas/ accidentally or rename the glob,
  // the loop below would pass vacuously. Nail down the minimum floor.
  assert.ok(schemaFiles.length >= 4, `expected ≥4 schema files, got ${schemaFiles.join(',') || 'none'}`);
  for (const expected of ['site-brief.schema.json', 'site-plan.schema.json', 'starter-manifest.schema.json', 'project-marker.schema.json']) {
    assert.ok(schemaFiles.includes(expected), `missing expected schema: ${expected}`);
  }
});

for (const file of schemaFiles) {
  test(`metaschema: ${file} validates against draft-07 subset`, () => {
    const schemaPath = join(schemasDir, file);
    let schema;
    try {
      schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
    } catch (err) {
      assert.fail(`${file}: invalid JSON — ${err.message}`);
    }

    assert.equal(
      schema.$schema,
      'http://json-schema.org/draft-07/schema#',
      `${file}: $schema must be the draft-07 URI`,
    );
    assert.ok(typeof schema.$id === 'string' && schema.$id.length > 0, `${file}: $id is required`);

    const { valid, errors } = validateAgainstSchema(schema, metaschema);
    if (!valid) {
      const detail = errors.slice(0, 10).map((e) => `  ${e.path}: ${e.code} — ${e.message}`).join('\n');
      assert.fail(`${file} failed metaschema validation:\n${detail}`);
    }
  });
}

test('metaschema: draft-07-subset validates against itself (reflexive)', () => {
  const { valid, errors } = validateAgainstSchema(metaschema, metaschema);
  if (!valid) {
    const detail = errors.slice(0, 10).map((e) => `  ${e.path}: ${e.code} — ${e.message}`).join('\n');
    assert.fail(`draft-07-subset does not validate against itself:\n${detail}`);
  }
});
