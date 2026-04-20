// Starter drift detection tests.
//
// The marker's `starter.hash` field records the sha256 of the starter dir at
// scaffold time. On /run --resume, create-site compares that hash against the
// currently-shipped starter; mismatches mean the agency updated the starter
// since this project was created. We:
//   - WITHOUT --force: warn on stderr, do not overlay (user keeps their files)
//   - WITH --force: overlay from the new starter and rewrite the hash
//
// These tests drive create-site.mjs as a child process with a simulated
// starter-drift scenario: scaffold, then poke one file in the marker's starter
// hash so it looks like drift, then run --resume and inspect behavior.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync,
} from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const briefFixture = resolve(repoRoot, 'tests/fixtures/brief-valid.json');

function runCreateSite(args, { cwd = repoRoot } = {}) {
  return spawnSync(process.execPath, [resolve(repoRoot, 'scripts/create-site.mjs'), ...args], {
    cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
  });
}

function withWorkspace(fn) {
  const ws = mkdtempSync(join(tmpdir(), 'wf-drift-'));
  try { return fn(ws); }
  finally { rmSync(ws, { recursive: true, force: true }); }
}

function scaffold(ws) {
  const r = runCreateSite([
    '--brief', briefFixture,
    '--workspace-root', ws,
    '--starter', 'astro-brochure',
    '--archetype', 'brochure',
    '--json',
  ]);
  assert.equal(r.status, 0, `initial scaffold failed: ${r.stderr}`);
  return join(ws, 'brief-valid');
}

function readMarker(project) {
  return JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));
}

function writeMarker(project, marker) {
  writeFileSync(join(project, '.website-factory-project.json'), JSON.stringify(marker, null, 2) + '\n', 'utf8');
}

// ---------- starter block is recorded on first create ----------

test('marker: starter block written with id+version+hash+copiedAt', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const marker = readMarker(project);
    assert.ok(marker.starter, 'marker.starter block should exist');
    assert.equal(marker.starter.id, 'astro-brochure');
    assert.match(marker.starter.version, /^\d+\.\d+\.\d+/, 'starter.version is semver');
    assert.match(marker.starter.hash, /^[0-9a-f]{64}$/, 'starter.hash is sha256 hex');
    assert.ok(marker.starter.copiedAt, 'starter.copiedAt is set');
  });
});

test('marker: starter.hash is deterministic across scaffold runs', () => {
  withWorkspace((ws1) => {
    withWorkspace((ws2) => {
      const m1 = readMarker(scaffold(ws1));
      const m2 = readMarker(scaffold(ws2));
      assert.equal(m1.starter.hash, m2.starter.hash,
        'two scaffolds of the same starter must produce the same hash');
    });
  });
});

// ---------- drift detection on --resume ----------

test('--resume without --force: drift detected → stderr warning, files preserved', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const marker = readMarker(project);

    // Simulate drift by rewriting the marker's starter.hash — as if the
    // shipped starter changed since scaffold time.
    marker.starter.hash = 'f'.repeat(64);
    writeMarker(project, marker);

    const r = runCreateSite([
      '--brief', briefFixture,
      '--workspace-root', ws,
      '--starter', 'astro-brochure',
      '--archetype', 'brochure',
      '--resume',
      '--json',
    ]);
    assert.equal(r.status, 0, `resume failed: ${r.stderr}`);
    assert.match(r.stderr, /Starter drift detected/, 'expected drift warning on stderr');

    // Without --force, the marker's starter block is NOT rewritten — it keeps
    // the (simulated) drifted hash so subsequent tooling can still flag it.
    const after = readMarker(project);
    assert.equal(after.starter.hash, 'f'.repeat(64),
      'without --force, starter.hash must be preserved (user keeps their files)');

    // A history entry was appended recording the warning.
    assert.ok(Array.isArray(after.history));
    assert.ok(after.history.some((h) => h.event === 'starter-drift:warn'),
      `expected starter-drift:warn in history; got ${JSON.stringify(after.history)}`);
  });
});

test('--resume with --force: drift → overlay and starter.hash refreshed to current', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const originalHash = readMarker(project).starter.hash;

    const marker = readMarker(project);
    marker.starter.hash = 'f'.repeat(64);
    writeMarker(project, marker);

    const r = runCreateSite([
      '--brief', briefFixture,
      '--workspace-root', ws,
      '--starter', 'astro-brochure',
      '--archetype', 'brochure',
      '--resume', '--force',
      '--json',
    ]);
    assert.equal(r.status, 0, `resume --force failed: ${r.stderr}`);

    const after = readMarker(project);
    assert.equal(after.starter.hash, originalHash,
      'with --force, starter.hash must refresh to the current starter hash');
    assert.ok(after.history.some((h) => h.event === 'starter-drift:overlay'),
      `expected starter-drift:overlay in history; got ${JSON.stringify(after.history)}`);
  });
});

// ---------- resume refuses malformed markers ----------

test('--resume without --force: malformed marker → exit 1 with schema errors', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);

    // Corrupt the marker: break a required field.
    const marker = readMarker(project);
    marker.productionArchetype = 'not-a-real-archetype';
    writeMarker(project, marker);

    const r = runCreateSite([
      '--brief', briefFixture,
      '--workspace-root', ws,
      '--starter', 'astro-brochure',
      '--archetype', 'brochure',
      '--resume',
      '--json',
    ]);
    assert.notEqual(r.status, 0, `expected non-zero exit on malformed marker; got ${r.status}`);
    // Expect the stopped-at marker + a message that cites the schema path or code.
    const stdout = r.stdout || '';
    assert.match(stdout, /productionArchetype|schema validation|malformed/i,
      `expected schema-validation message in create-site output; got: ${stdout}`);
  });
});

test('--resume --force: malformed marker is overwritten (no validation gate)', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);

    const marker = readMarker(project);
    marker.productionArchetype = 'not-a-real-archetype';
    writeMarker(project, marker);

    const r = runCreateSite([
      '--brief', briefFixture,
      '--workspace-root', ws,
      '--starter', 'astro-brochure',
      '--archetype', 'brochure',
      '--resume', '--force',
      '--json',
    ]);
    assert.equal(r.status, 0, `expected exit 0 with --force; got ${r.status}\n${r.stderr}`);

    const after = readMarker(project);
    assert.equal(after.productionArchetype, 'brochure',
      '--force should rewrite the marker with a clean productionArchetype from --archetype');
    assert.ok(existsSync(join(project, 'site-manifest.json')),
      'pipeline should have run through render-manifest after --force resume');
  });
});
