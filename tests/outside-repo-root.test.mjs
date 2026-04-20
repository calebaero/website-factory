// Regression: the plugin scripts must work when invoked from ANY cwd, not
// just the plugin repo root. Installed plugins get called from client
// workspaces; if any script reached for a file via a cwd-relative path
// instead of `${CLAUDE_PLUGIN_ROOT}` (or repoRootFromScript), it would work
// locally and break the moment someone actually installed the plugin.
//
// These tests run the full pipeline with cwd set to a throwaway tmpdir that
// has nothing to do with the plugin repo, using absolute paths for every
// brief / workspace / starter argument. Any script that did `readFile('./…')`
// or `process.cwd()`-relative resolution would fail here.
//
// Node built-ins only.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

function runNode(script, args, { cwd }) {
  return spawnSync(process.execPath, [resolve(repoRoot, 'scripts', script), ...args], {
    cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
  });
}

test('validate-brief works with cwd outside the plugin repo', () => {
  const outsideCwd = mkdtempSync(join(tmpdir(), 'wf-outside-validate-'));
  try {
    const r = runNode('validate-brief.mjs',
      [resolve(repoRoot, 'tests/fixtures/brief-valid.json'), '--json'],
      { cwd: outsideCwd });
    assert.equal(r.status, 0,
      `expected exit 0, got ${r.status}\nstdout: ${r.stdout}\nstderr: ${r.stderr}`);
  } finally {
    rmSync(outsideCwd, { recursive: true, force: true });
  }
});

test('select-archetype works with cwd outside the plugin repo', () => {
  const outsideCwd = mkdtempSync(join(tmpdir(), 'wf-outside-select-'));
  try {
    const r = runNode('select-archetype.mjs',
      [resolve(repoRoot, 'tests/fixtures/brief-valid.json'), '--json'],
      { cwd: outsideCwd });
    assert.equal(r.status, 0,
      `expected exit 0, got ${r.status}\nstdout: ${r.stdout}\nstderr: ${r.stderr}`);
    const out = JSON.parse(r.stdout);
    assert.ok(out.starter, 'expected a resolved starter in JSON output');
  } finally {
    rmSync(outsideCwd, { recursive: true, force: true });
  }
});

// Two representative briefs — one per production-archetype that has a
// starter (app_lite and brochure). If either end-to-end run breaks when
// invoked from outside the plugin repo, that's a shipping blocker: the
// installed plugin is called from client workspaces, never from here.
const e2eCases = [
  {
    label: 'brochure pipeline from outside cwd',
    brief: 'tests/fixtures/brief-valid.json',
    starter: 'astro-brochure',
    archetype: 'brochure',
    projectSlug: 'brief-valid',
  },
  {
    label: 'app_lite pipeline from outside cwd',
    brief: 'tests/fixtures/brief-app-lite.json',
    starter: 'sveltekit-business',
    archetype: 'app_lite',
    projectSlug: 'brief-app-lite',
  },
];

for (const c of e2eCases) {
  test(`full create-site pipeline: ${c.label}`, () => {
    const outsideCwd = mkdtempSync(join(tmpdir(), 'wf-outside-cwd-'));
    const workspaceRoot = mkdtempSync(join(tmpdir(), 'wf-outside-ws-'));
    try {
      const r = runNode('create-site.mjs', [
        '--brief', resolve(repoRoot, c.brief),
        '--workspace-root', workspaceRoot,
        '--starter', c.starter,
        '--archetype', c.archetype,
        '--json',
      ], { cwd: outsideCwd });
      assert.equal(r.status, 0,
        `${c.label}: pipeline failed (status ${r.status})\nstdout: ${r.stdout}\nstderr: ${r.stderr}`);

      // The project lands under the absolute workspace root, NOT under the
      // outside cwd or the plugin repo.
      const project = join(workspaceRoot, c.projectSlug);
      for (const f of ['.website-factory-project.json', 'site-manifest.json', 'package.json']) {
        assert.ok(existsSync(join(project, f)),
          `${c.label}: pipeline did not produce ${f} under ${project}`);
      }
    } finally {
      rmSync(outsideCwd, { recursive: true, force: true });
      rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });
}
