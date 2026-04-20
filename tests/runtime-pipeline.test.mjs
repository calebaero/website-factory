// End-to-end tests for the runtime scaffolding pipeline:
//   - create-site orchestrator with --starter + --archetype override
//   - idempotent re-runs via --resume
//   - apply-brief no-op when brief hash is unchanged
//   - failure modes (missing brief, unknown starter, dest non-empty without --force)
//
// Uses a tmp workspace per test; no state leaks across runs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const briefFixture = resolve(repoRoot, 'tests/fixtures/brief-valid.json');

function run(script, args, { cwd = repoRoot } = {}) {
  return spawnSync(process.execPath, [resolve(repoRoot, 'scripts', script), ...args], {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
}

function runWithTmpWorkspace(fn) {
  const ws = mkdtempSync(join(tmpdir(), 'wf-runtime-'));
  try { return fn(ws); }
  finally { rmSync(ws, { recursive: true, force: true }); }
}

// ---------- create-site: happy path ----------

test('create-site: happy path with manual starter override writes marker + artifacts', () => {
  runWithTmpWorkspace((ws) => {
    const r = run('create-site.mjs', [
      '--brief', briefFixture,
      '--workspace-root', ws,
      '--starter', 'astro-brochure',
      '--archetype', 'brochure',
      '--json',
    ]);
    assert.equal(r.status, 0, `exited ${r.status}: ${r.stderr}`);
    const out = JSON.parse(r.stdout);
    assert.equal(out.success, true);
    assert.equal(out.starter, 'astro-brochure');
    assert.equal(out.archetype, 'brochure');

    const project = join(ws, 'brief-valid');
    for (const f of [
      '.website-factory-project.json',
      'site-manifest.json',
      'content-seed.json',
      'design-tokens.json',
      'build-status.md',
      'package.json',
    ]) {
      assert.ok(existsSync(join(project, f)), `expected ${f}`);
    }

    const marker = JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));
    assert.equal(marker.projectSlug, 'brief-valid');
    assert.equal(marker.chosenStarter, 'astro-brochure');
    assert.equal(marker.workflowStatus.createSite, 'complete');
    assert.equal(marker.workflowStatus.copyStarter, 'complete');
    assert.equal(marker.workflowStatus.applyBrief, 'complete');
    assert.equal(marker.workflowStatus.renderManifest, 'complete');
    assert.equal(marker.workflowStatus.smokeCheck, 'complete');
    assert.ok(Array.isArray(marker.todo), 'todo should be an array');
    assert.ok(marker.todo.some((t) => t.id === 'content-home'), 'expected content-home todo');

    const manifest = JSON.parse(readFileSync(join(project, 'site-manifest.json'), 'utf8'));
    assert.equal(manifest.projectSlug, 'brief-valid');
    assert.equal(manifest.archetype.production, 'brochure');
    assert.equal(manifest.pagesRequired.length, 3);

    const tokens = JSON.parse(readFileSync(join(project, 'design-tokens.json'), 'utf8'));
    assert.equal(tokens.source, 'brief');
    assert.deepEqual(tokens.missingColorAnchors, ['primary', 'background', 'text']);
  });
});

// ---------- apply-brief: idempotent ----------

test('apply-brief: second run with same brief is a no-op (hash unchanged)', () => {
  runWithTmpWorkspace((ws) => {
    const args = [
      '--brief', briefFixture,
      '--workspace-root', ws,
      '--starter', 'astro-brochure',
      '--archetype', 'brochure',
      '--json',
    ];
    const first = run('create-site.mjs', args);
    assert.equal(first.status, 0);

    const project = join(ws, 'brief-valid');
    const second = run('apply-brief.mjs', ['--project', project, '--json']);
    assert.equal(second.status, 0, `exited ${second.status}: ${second.stderr}`);
    const parsed = JSON.parse(second.stdout);
    assert.equal(parsed.status, 'no-op');
    assert.equal(parsed.reason, 'brief-unchanged');
  });
});

// ---------- smoke-check: standalone ----------

test('smoke-check: returns 0 on a clean scaffold', () => {
  runWithTmpWorkspace((ws) => {
    const first = run('create-site.mjs', [
      '--brief', briefFixture, '--workspace-root', ws,
      '--starter', 'astro-brochure', '--archetype', 'brochure', '--json',
    ]);
    assert.equal(first.status, 0);
    const project = join(ws, 'brief-valid');
    const smoke = run('smoke-check.mjs', ['--project', project, '--json']);
    assert.equal(smoke.status, 0, `smoke-check should pass: ${smoke.stderr}`);
    const parsed = JSON.parse(smoke.stdout);
    assert.equal(parsed.clean, true);
    assert.equal(parsed.counts.fail, 0);
  });
});

test('smoke-check: fails when marker missing', () => {
  runWithTmpWorkspace((ws) => {
    // Empty project dir, no marker.
    const project = join(ws, 'empty-project');
    mkdirSync(project);
    const smoke = run('smoke-check.mjs', ['--project', project, '--json']);
    assert.equal(smoke.status, 1);
    const parsed = JSON.parse(smoke.stdout);
    assert.equal(parsed.clean, false);
    assert.ok(parsed.checks.some((c) => c.id === 'marker.present' && c.status === 'fail'));
  });
});

// ---------- copy-starter: refusal on non-empty dest ----------

test('copy-starter: refuses non-empty dest without --force', () => {
  runWithTmpWorkspace((ws) => {
    const project = join(ws, 'collide');
    mkdirSync(project);
    writeFileSync(join(project, 'random.txt'), 'not ours\n');
    const r = run('copy-starter.mjs', ['--starter', 'astro-brochure', '--dest', project, '--json']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Refusing to write/);
  });
});

test('copy-starter: unknown starter reports load error (exit 2)', () => {
  runWithTmpWorkspace((ws) => {
    const project = join(ws, 'fake');
    const r = run('copy-starter.mjs', ['--starter', 'does-not-exist', '--dest', project, '--json']);
    assert.equal(r.status, 2);
  });
});

// ---------- create-site: brief missing ----------

test('create-site: missing brief exits with load error (2)', () => {
  runWithTmpWorkspace((ws) => {
    const r = run('create-site.mjs', [
      '--brief', '/does/not/exist.json',
      '--workspace-root', ws,
      '--starter', 'astro-brochure', '--archetype', 'brochure',
    ]);
    assert.equal(r.status, 2);
  });
});

// ---------- create-site: existing project refuses without --resume or --force ----------

test('create-site: existing project refuses a re-run without --resume/--force', () => {
  runWithTmpWorkspace((ws) => {
    const args = [
      '--brief', briefFixture, '--workspace-root', ws,
      '--starter', 'astro-brochure', '--archetype', 'brochure', '--json',
    ];
    assert.equal(run('create-site.mjs', args).status, 0);
    const second = run('create-site.mjs', args);
    assert.equal(second.status, 1);
    const parsed = JSON.parse(second.stdout);
    assert.equal(parsed.success, false);
    assert.equal(parsed.stoppedAt, 'create-site');
  });
});
