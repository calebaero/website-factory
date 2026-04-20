// Tests for scripts/validate-brief.mjs: schema validation, --fix normalization,
// --json output, --schema override, and exit-code contract (0 valid / 1 invalid / 2 load error).
//
// Uses the shipped fixtures under tests/fixtures/ and temp copies for mutation tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const script = resolve(repoRoot, 'scripts/validate-brief.mjs');
const validFixture = resolve(repoRoot, 'tests/fixtures/brief-valid.json');
const invalidFixture = resolve(repoRoot, 'tests/fixtures/brief-invalid.json');
const schemaPath = resolve(repoRoot, 'schemas/site-brief.schema.json');

function run(args, { input } = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    input,
  });
}

function withTempCopy(source, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'wf-brief-'));
  const dest = join(dir, 'brief.json');
  try {
    writeFileSync(dest, readFileSync(source, 'utf8'));
    return fn(dest, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------- valid fixture ----------

test('validate-brief: valid fixture exits 0 with --json and valid=true', () => {
  const r = run([validFixture, '--json']);
  assert.equal(r.status, 0, `exited ${r.status}: ${r.stderr}`);
  const out = JSON.parse(r.stdout);
  assert.equal(out.valid, true);
  assert.equal(out.errors.length, 0);
  assert.equal(out.summary.errors, 0);
});

test('validate-brief: valid fixture human output says VALID', () => {
  const r = run([validFixture]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Result: VALID/);
});

// ---------- invalid fixture ----------

test('validate-brief: invalid fixture exits 1 with structured errors', () => {
  const r = run([invalidFixture, '--json']);
  assert.equal(r.status, 1);
  const out = JSON.parse(r.stdout);
  assert.equal(out.valid, false);
  assert.ok(out.errors.length > 0, 'expected at least one error');
  // Brief is missing required fields and has enum/pattern violations — confirm a few specific codes.
  const codes = new Set(out.errors.map((e) => e.code));
  assert.ok(codes.has('enum') || codes.has('minLength') || codes.has('pattern'),
    `expected enum/minLength/pattern error in: ${[...codes].join(',')}`);
});

test('validate-brief: invalid fixture flags the unknown top-level key via additionalProperties', () => {
  const r = run([invalidFixture, '--json']);
  const out = JSON.parse(r.stdout);
  assert.ok(
    out.errors.some((e) => e.code === 'additionalProperties' && /unknownExtensionField/.test(e.message)),
    'expected additionalProperties error for unknownExtensionField',
  );
});

test('validate-brief: invalid fixture flags pattern violation on briefVersion', () => {
  const r = run([invalidFixture, '--json']);
  const out = JSON.parse(r.stdout);
  assert.ok(
    out.errors.some((e) => e.path === 'briefVersion' && e.code === 'pattern'),
    'expected briefVersion pattern error',
  );
});

test('validate-brief: invalid fixture flags enum violation on publishMode', () => {
  const r = run([invalidFixture, '--json']);
  const out = JSON.parse(r.stdout);
  assert.ok(
    out.errors.some((e) => e.path === 'publishMode' && e.code === 'enum'),
    'expected publishMode enum error (got: ' + out.errors.map((e) => `${e.path}:${e.code}`).join(',') + ')',
  );
});

// ---------- load errors ----------

test('validate-brief: missing file exits 2 (load error)', () => {
  const r = run(['/does/not/exist/brief.json']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /not found/i);
});

test('validate-brief: no arguments prints help and exits 2', () => {
  const r = run([]);
  assert.equal(r.status, 2);
  assert.match(r.stdout, /Usage:/);
});

test('validate-brief: unknown flag exits 2', () => {
  const r = run([validFixture, '--nope']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Unknown flag/);
});

test('validate-brief: invalid JSON input exits 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wf-brief-bad-'));
  const dest = join(dir, 'bad.json');
  try {
    writeFileSync(dest, '{ not valid json');
    const r = run([dest]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /not valid JSON/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------- --fix behavior ----------

test('validate-brief: --fix normalizes hex case and trims whitespace on a valid brief', () => {
  withTempCopy(validFixture, (dest) => {
    // Mutate to introduce fixable drift, keeping schema-valid.
    const brief = JSON.parse(readFileSync(dest, 'utf8'));
    brief.businessName = '  Acme Widgets  ';
    brief.brandColors = { primary: '#FFF', secondary: '#AABBCC' };
    writeFileSync(dest, JSON.stringify(brief, null, 2));

    const r = run([dest, '--fix', '--json']);
    assert.equal(r.status, 0, `exited ${r.status}: ${r.stderr}`);
    const out = JSON.parse(r.stdout);
    assert.ok(out.fixesApplied > 0, 'expected at least one fix applied');

    const written = JSON.parse(readFileSync(dest, 'utf8'));
    assert.equal(written.businessName, 'Acme Widgets', 'whitespace should be trimmed');
    assert.equal(written.brandColors.primary, '#ffffff', '3-digit hex should expand + lowercase');
    assert.equal(written.brandColors.secondary, '#aabbcc', 'hex should be lowercased');
  });
});

test('validate-brief: --fix sets defaults for briefVersion and createdAt when missing', () => {
  withTempCopy(validFixture, (dest) => {
    const brief = JSON.parse(readFileSync(dest, 'utf8'));
    delete brief.briefVersion;
    delete brief.createdAt;
    writeFileSync(dest, JSON.stringify(brief, null, 2));

    const r = run([dest, '--fix', '--json']);
    assert.equal(r.status, 0);
    const written = JSON.parse(readFileSync(dest, 'utf8'));
    assert.equal(written.briefVersion, '1.0.0', 'briefVersion default should be 1.0.0');
    assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(written.createdAt), 'createdAt should be ISO date-time');
  });
});

test('validate-brief: --fix kebab-cases clientSlug when mixed-case', () => {
  withTempCopy(validFixture, (dest) => {
    const brief = JSON.parse(readFileSync(dest, 'utf8'));
    brief.clientSlug = 'Bad Slug With Spaces';
    writeFileSync(dest, JSON.stringify(brief, null, 2));

    const r = run([dest, '--fix', '--json']);
    assert.equal(r.status, 0);
    const written = JSON.parse(readFileSync(dest, 'utf8'));
    assert.equal(written.clientSlug, 'bad-slug-with-spaces');
  });
});

test('validate-brief: --fix on already-clean valid fixture is a no-op', () => {
  withTempCopy(validFixture, (dest) => {
    // Pre-populate createdAt so --fix has nothing to default.
    const brief = JSON.parse(readFileSync(dest, 'utf8'));
    brief.createdAt = '2026-04-19T00:00:00Z';
    writeFileSync(dest, JSON.stringify(brief, null, 2));

    const before = readFileSync(dest, 'utf8');
    const r = run([dest, '--fix', '--json']);
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    assert.equal(out.fixesApplied, 0, 'no fixes should be needed');
    assert.deepEqual(JSON.parse(readFileSync(dest, 'utf8')), JSON.parse(before));
  });
});

test('validate-brief: --fix does NOT write when errors remain', () => {
  withTempCopy(invalidFixture, (dest) => {
    const before = readFileSync(dest, 'utf8');
    const r = run([dest, '--fix', '--json']);
    assert.equal(r.status, 1, 'should still fail because content errors remain');
    const out = JSON.parse(r.stdout);
    assert.equal(out.fixesApplied, 0, 'fixes must not be written alongside unresolved errors');
    // File should be untouched since errors exist.
    assert.equal(readFileSync(dest, 'utf8'), before);
  });
});

// ---------- --schema override ----------

test('validate-brief: --schema accepts an explicit schema path', () => {
  const r = run([validFixture, '--schema', schemaPath, '--json']);
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.valid, true);
});

test('validate-brief: --schema pointing at missing file exits 2', () => {
  const r = run([validFixture, '--schema', '/does/not/exist/schema.json']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Schema not found/);
});
