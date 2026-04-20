// Sanity tests for the two canonical JSON Schemas shipped with the plugin:
//   schemas/site-brief.schema.json
//   schemas/site-plan.schema.json
//
// We don't try to validate the schemas against the Draft-07 metaschema (that
// would require pulling in a validator). We DO assert that they:
//   - parse as JSON
//   - declare $schema + $id + type=object
//   - have a non-empty `required` array
//   - have defined properties for every key in `required`
//   - have no typos like `additonalProperties` or `requried`

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const schemaPaths = [
  resolve(repoRoot, 'schemas/site-brief.schema.json'),
  resolve(repoRoot, 'schemas/site-plan.schema.json'),
];

function assertSchemaBasics(path) {
  assert.ok(existsSync(path), `schema file must exist: ${path}`);
  const text = readFileSync(path, 'utf8');
  let schema;
  try { schema = JSON.parse(text); }
  catch (err) { throw new Error(`schema is not valid JSON (${path}): ${err.message}`); }

  // Metadata
  assert.equal(
    schema.$schema, 'http://json-schema.org/draft-07/schema#',
    `${path}: $schema must be draft-07`,
  );
  assert.ok(schema.$id, `${path}: $id should be set`);
  assert.ok(schema.title, `${path}: title should be set`);
  assert.equal(schema.type, 'object', `${path}: root type must be object`);
  assert.equal(schema.additionalProperties, false, `${path}: additionalProperties must be false`);
  assert.ok(Array.isArray(schema.required) && schema.required.length > 0,
    `${path}: required[] must be non-empty`);
  assert.ok(schema.properties && typeof schema.properties === 'object',
    `${path}: properties{} must be defined`);

  // Every required key must be defined in properties.
  for (const key of schema.required) {
    assert.ok(schema.properties[key],
      `${path}: required key "${key}" has no property definition`);
  }

  // Guard against common typos in the raw text.
  assert.ok(!text.includes('additonalProperties'), `${path}: typo "additonalProperties"`);
  assert.ok(!text.includes('"requried"'), `${path}: typo "requried"`);
  assert.ok(!text.includes('"enum":[]'), `${path}: empty enum[] is meaningless`);
  return schema;
}

// ---------- smoke ----------

for (const path of schemaPaths) {
  test(`schema parses cleanly: ${path.split('/').slice(-2).join('/')}`, () => {
    assertSchemaBasics(path);
  });
}

// ---------- site-brief specifics ----------

test('site-brief: required minimum field set is present', () => {
  const s = assertSchemaBasics(schemaPaths[0]);
  for (const key of ['briefVersion', 'businessName', 'businessDescription',
    'targetAudience', 'websiteGoal', 'pagesRequired',
    'designStyle', 'toneOfVoice', 'technologyStackPreference',
    'hostingPlatform', 'publishMode']) {
    assert.ok(s.required.includes(key), `site-brief must require "${key}"`);
  }
});

test('site-brief: publishMode enum includes preview/staging/production', () => {
  const s = JSON.parse(readFileSync(schemaPaths[0], 'utf8'));
  assert.deepEqual(s.properties.publishMode.enum.sort(),
    ['preview', 'staging', 'production'].sort());
});

test('site-brief: technologyStackPreference enum includes astro + sveltekit + no-preference', () => {
  const s = JSON.parse(readFileSync(schemaPaths[0], 'utf8'));
  for (const v of ['no-preference', 'astro', 'sveltekit']) {
    assert.ok(s.properties.technologyStackPreference.enum.includes(v),
      `technologyStackPreference must accept "${v}"`);
  }
});

test('site-brief: pagesRequired.items requires slug + title', () => {
  const s = JSON.parse(readFileSync(schemaPaths[0], 'utf8'));
  const item = s.properties.pagesRequired.items;
  assert.equal(item.type, 'object');
  assert.ok(item.required.includes('slug'));
  assert.ok(item.required.includes('title'));
});

// ---------- site-plan specifics ----------

test('site-plan: required minimum field set is present', () => {
  const s = assertSchemaBasics(schemaPaths[1]);
  for (const key of ['planVersion', 'projectSlug', 'archetype',
    'chosenStarter', 'chosenStack', 'cmsMode',
    'hostingPlan', 'sitemap', 'routes',
    'sectionMap', 'contentModel', 'designTokens',
    'featureFlags', 'qaChecklist', 'deploymentChecklist',
    'risks', 'openQuestions']) {
    assert.ok(s.required.includes(key), `site-plan must require "${key}"`);
  }
});
