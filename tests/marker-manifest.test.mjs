// Tests for the marker file (.website-factory-project.json) and the four
// artifacts produced by scripts/render-manifest.mjs:
//   site-manifest.json / content-seed.json / design-tokens.json / build-status.md
//
// The artifacts are a write-heavy end-of-pipeline step, so these tests run
// the full create-site pipeline on a tmp workspace and assert shape +
// idempotency + specific fields.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync,
} from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const briefFixture = resolve(repoRoot, 'tests/fixtures/brief-valid.json');

function runScript(name, args, { cwd = repoRoot } = {}) {
  return spawnSync(process.execPath, [resolve(repoRoot, 'scripts', name), ...args], {
    cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
  });
}

function withWorkspace(fn) {
  const ws = mkdtempSync(join(tmpdir(), 'wf-artifacts-'));
  try { return fn(ws); }
  finally { rmSync(ws, { recursive: true, force: true }); }
}

function scaffold(ws) {
  const r = runScript('create-site.mjs', [
    '--brief', briefFixture,
    '--workspace-root', ws,
    '--starter', 'astro-brochure',
    '--archetype', 'brochure',
    '--json',
  ]);
  assert.equal(r.status, 0, `create-site exited ${r.status}: ${r.stderr}`);
  return join(ws, 'brief-valid');
}

// ---------- marker schema ----------

test('marker: required top-level fields are present after create-site', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const marker = JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));

    for (const key of [
      'markerVersion', 'projectSlug', 'briefPath', 'chosenStarter',
      'workflowStatus', 'createdAt', 'updatedAt',
    ]) {
      assert.ok(key in marker, `marker should have "${key}"`);
    }
    assert.match(marker.markerVersion, /^1\.\d+\.\d+$/);
    assert.equal(marker.projectSlug, 'brief-valid');
    assert.equal(marker.chosenStarter, 'astro-brochure');
  });
});

test('marker: workflowStatus tracks every pipeline phase', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const marker = JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));

    // create-site walks: copyStarter → applyBrief → renderManifest → smokeCheck.
    for (const phase of ['createSite', 'copyStarter', 'applyBrief', 'renderManifest', 'smokeCheck']) {
      assert.equal(marker.workflowStatus[phase], 'complete', `expected ${phase} complete`);
    }
    // Downstream phases start pending.
    for (const phase of ['build', 'cms', 'qa', 'deploy']) {
      assert.equal(marker.workflowStatus[phase], 'pending', `expected ${phase} pending`);
    }
  });
});

test('marker: artifacts block points at the four render-manifest outputs', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const marker = JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));
    assert.ok(marker.artifacts, 'marker.artifacts should exist');
    assert.equal(marker.artifacts.siteManifest, 'site-manifest.json');
    assert.equal(marker.artifacts.contentSeed, 'content-seed.json');
    assert.equal(marker.artifacts.designTokens, 'design-tokens.json');
    assert.equal(marker.artifacts.buildStatus, 'build-status.md');
  });
});

test('marker: briefHash is present after apply-brief runs', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const marker = JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));
    assert.ok(typeof marker.briefHash === 'string', 'briefHash should be a string');
    assert.ok(marker.briefHash.length >= 8, 'briefHash should be non-trivial');
  });
});

test('marker: updatedAt moves forward when render-manifest re-runs', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const before = JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));
    const r = runScript('render-manifest.mjs', ['--project', project, '--json']);
    assert.equal(r.status, 0, r.stderr);
    const after = JSON.parse(readFileSync(join(project, '.website-factory-project.json'), 'utf8'));
    assert.ok(after.updatedAt >= before.updatedAt, 'updatedAt must not regress');
  });
});

// ---------- site-manifest.json ----------

test('site-manifest: version + projectSlug + archetype shape', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const m = JSON.parse(readFileSync(join(project, 'site-manifest.json'), 'utf8'));
    assert.equal(m.manifestVersion, '1.0.0');
    assert.equal(m.projectSlug, 'brief-valid');
    assert.equal(m.archetype.production, 'brochure');
  });
});

test('site-manifest: pagesRequired mirrors the brief', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const m = JSON.parse(readFileSync(join(project, 'site-manifest.json'), 'utf8'));
    const brief = JSON.parse(readFileSync(briefFixture, 'utf8'));
    assert.equal(m.pagesRequired.length, brief.pagesRequired.length);
    const slugs = m.pagesRequired.map((p) => p.slug).sort();
    assert.deepEqual(slugs, brief.pagesRequired.map((p) => p.slug).sort());
  });
});

test('site-manifest: starter metadata matches the shipped starter', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const m = JSON.parse(readFileSync(join(project, 'site-manifest.json'), 'utf8'));
    const starter = JSON.parse(readFileSync(resolve(repoRoot, 'starters/astro-brochure/starter.json'), 'utf8'));
    assert.equal(m.starter.id, 'astro-brochure');
    assert.equal(m.starter.version, starter.version);
  });
});

test('site-manifest: regenerating render-manifest is idempotent for key fields', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const before = JSON.parse(readFileSync(join(project, 'site-manifest.json'), 'utf8'));

    const r = runScript('render-manifest.mjs', ['--project', project, '--json']);
    assert.equal(r.status, 0, r.stderr);

    const after = JSON.parse(readFileSync(join(project, 'site-manifest.json'), 'utf8'));
    assert.equal(after.manifestVersion, before.manifestVersion);
    assert.equal(after.projectSlug, before.projectSlug);
    assert.deepEqual(after.pagesRequired, before.pagesRequired);
    assert.deepEqual(after.starter, before.starter);
    // generatedAt may differ by seconds — not asserted.
  });
});

// ---------- content-seed.json ----------

test('content-seed: one entry per brief page, with route + sections', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const seed = JSON.parse(readFileSync(join(project, 'content-seed.json'), 'utf8'));
    const brief = JSON.parse(readFileSync(briefFixture, 'utf8'));
    assert.equal(seed.pages.length, brief.pagesRequired.length);

    const homePage = seed.pages.find((p) => p.slug === 'home');
    assert.equal(homePage.route, '/', 'home should route to /');

    const contactPage = seed.pages.find((p) => p.slug === 'contact');
    assert.equal(contactPage.route, '/contact');
    assert.ok(contactPage.sections.length > 0, 'contact should have at least one section');

    // Section ids must be unique across a single page.
    for (const page of seed.pages) {
      const ids = page.sections.map((s) => s.id);
      assert.equal(new Set(ids).size, ids.length, `section ids duplicated on ${page.slug}`);
    }
  });
});

test('content-seed: seedVersion + tone + designStyle come from brief', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const seed = JSON.parse(readFileSync(join(project, 'content-seed.json'), 'utf8'));
    const brief = JSON.parse(readFileSync(briefFixture, 'utf8'));
    assert.equal(seed.seedVersion, '1.0.0');
    assert.equal(seed.tone, brief.toneOfVoice);
    assert.equal(seed.designStyle, brief.designStyle);
  });
});

// ---------- design-tokens.json ----------

test('design-tokens: flags missing anchors when brief has no brandColors', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const tokens = JSON.parse(readFileSync(join(project, 'design-tokens.json'), 'utf8'));
    assert.equal(tokens.source, 'brief');
    // Valid fixture has no brandColors, so all anchors should be missing.
    assert.deepEqual(
      [...tokens.missingColorAnchors].sort(),
      ['background', 'primary', 'text'].sort(),
    );
  });
});

test('design-tokens: brandColors in brief populate colors[] and shrink missing list', () => {
  withWorkspace((ws) => {
    // Write a new brief with declared colors.
    const customBrief = JSON.parse(readFileSync(briefFixture, 'utf8'));
    customBrief.brandColors = { primary: '#0A0', background: '#FFFFFF', text: '#111111' };
    const briefDir = join(ws, 'briefs');
    mkdirSync(briefDir, { recursive: true });
    const briefPath = join(briefDir, 'brief.json');
    writeFileSync(briefPath, JSON.stringify(customBrief, null, 2));

    const r = runScript('create-site.mjs', [
      '--brief', briefPath, '--workspace-root', ws,
      '--starter', 'astro-brochure', '--archetype', 'brochure', '--json',
    ]);
    assert.equal(r.status, 0, r.stderr);

    const project = join(ws, 'brief');
    const tokens = JSON.parse(readFileSync(join(project, 'design-tokens.json'), 'utf8'));
    assert.equal(tokens.colors.primary, '#00aa00', '3-digit hex should normalize');
    assert.equal(tokens.colors.background, '#ffffff');
    assert.equal(tokens.colors.text, '#111111');
    assert.deepEqual(tokens.missingColorAnchors, [], 'nothing should be missing');
  });
});

// ---------- build-status.md ----------

test('build-status.md: includes project slug, starter, and workflow table', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const md = readFileSync(join(project, 'build-status.md'), 'utf8');
    assert.match(md, /# Build status/);
    assert.match(md, /brief-valid/);
    assert.match(md, /astro-brochure/);
    assert.match(md, /## Workflow/);
    assert.match(md, /\| Phase \| Status \|/);
  });
});

test('build-status.md: lists pages from the brief', () => {
  withWorkspace((ws) => {
    const project = scaffold(ws);
    const md = readFileSync(join(project, 'build-status.md'), 'utf8');
    for (const slug of ['home', 'catalog', 'contact']) {
      assert.match(md, new RegExp(slug), `build-status should mention ${slug}`);
    }
  });
});

// ---------- render-manifest failure modes ----------

test('render-manifest: missing marker → exit 2 (load error)', () => {
  withWorkspace((ws) => {
    const empty = join(ws, 'empty');
    mkdirSync(empty);
    const r = runScript('render-manifest.mjs', ['--project', empty]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /marker file/);
  });
});

test('render-manifest: missing --project flag → exit 2', () => {
  const r = runScript('render-manifest.mjs', []);
  assert.equal(r.status, 2);
  assert.match(r.stdout, /Usage:/);
});
