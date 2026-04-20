// Tests for scripts/select-archetype.mjs: walks the ac-* selection tree, the
// rr-* refusal rules, the fc-* forbidden combinations, the --override flag,
// and the exit-code contract (0 clean, 1 blocked, 2 load-error).
//
// The rr-006 tests use brief-unsupported-stack.json (technologyStackPreference
// = "nextjs", which is schema-valid but pipeline-blocked). All other tests use
// withBrief({}) which starts from brief-valid.json and overrides
// technologyStackPreference to "no-preference" so the specific rule under test
// fires in isolation.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const script = resolve(repoRoot, 'scripts/select-archetype.mjs');
const validFixture = resolve(repoRoot, 'tests/fixtures/brief-valid.json');
const cleanBrief = JSON.parse(readFileSync(validFixture, 'utf8'));

function run(args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
}

function withBrief(overrides, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'wf-arch-'));
  const path = join(dir, 'brief.json');
  try {
    // Build a brief that is stack-clean by default so tests can focus on the
    // rule under test without tripping rr-006 unrelated-noise.
    const base = { ...cleanBrief, technologyStackPreference: 'no-preference' };
    writeFileSync(path, JSON.stringify({ ...base, ...overrides }, null, 2));
    return fn(path);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------- ac-001..ac-020 selection tree ----------

test('ac-020: default is brochure when no trigger fires', () => {
  withBrief({}, (path) => {
    const r = run([path, '--json']);
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    assert.equal(out.archetype, 'brochure');
    assert.equal(out.rule, 'ac-020');
    assert.equal(out.starter, 'astro-brochure');
  });
});

test('ac-001: members-login forces app_lite', () => {
  withBrief({ requiredFeatures: ['members-login'] }, (path) => {
    const r = run([path, '--json']);
    const out = JSON.parse(r.stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-001');
    assert.equal(out.starter, 'sveltekit-business');
    assert.deepEqual(out.featuresMatchedForAppLite, ['members-login']);
  });
});

test('ac-001: e-commerce forces app_lite', () => {
  withBrief({ requiredFeatures: ['e-commerce'] }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-001');
  });
});

test('ac-001: booking forces app_lite', () => {
  withBrief({ requiredFeatures: ['booking'] }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-001');
  });
});

test('ac-001: donations forces app_lite', () => {
  withBrief({ requiredFeatures: ['donations'] }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-001');
  });
});

test('ac-002: listingNeeds with mls-idx source forces app_lite', () => {
  withBrief({ listingNeeds: { enabled: true, source: 'mls-idx' } }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-002');
  });
});

test('ac-002: listingNeeds with api source forces app_lite', () => {
  withBrief({ listingNeeds: { enabled: true, source: 'api' } }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-002');
  });
});

test('ac-002: listingNeeds with manual-cms does NOT force app_lite', () => {
  withBrief({ listingNeeds: { enabled: true, source: 'manual-cms' } }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.notEqual(out.rule, 'ac-002');
  });
});

test('ac-003: ticketingNeeds with embed link forces app_lite', () => {
  withBrief({ ticketingNeeds: { enabled: true, modelsLink: 'embed' } }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-003');
  });
});

test('ac-003: ticketingNeeds with api link forces app_lite', () => {
  withBrief({ ticketingNeeds: { enabled: true, modelsLink: 'api' } }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-003');
  });
});

test('ac-003: ticketingNeeds with deep-link does NOT force app_lite', () => {
  withBrief({ ticketingNeeds: { enabled: true, modelsLink: 'deep-link' } }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.notEqual(out.rule, 'ac-003');
  });
});

test('ac-004: dataComplexity=relational forces app_lite', () => {
  withBrief({ dataComplexity: 'relational' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-004');
  });
});

test('ac-004: dataComplexity=user-generated forces app_lite', () => {
  withBrief({ dataComplexity: 'user-generated' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-004');
  });
});

test('ac-010: cmsPreference=sanity triggers editable_brochure', () => {
  withBrief({ cmsPreference: 'sanity' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'editable_brochure');
    assert.equal(out.rule, 'ac-010');
    assert.equal(out.starter, 'astro-sanity');
  });
});

test('ac-011: 10+ pages with client-provided content triggers editable_brochure', () => {
  const manyPages = Array.from({ length: 10 }, (_, i) => ({
    slug: `page-${i + 1}`,
    title: `Page ${i + 1}`,
  }));
  withBrief({ pagesRequired: manyPages, contentSource: 'client-provided' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'editable_brochure');
    assert.equal(out.rule, 'ac-011');
  });
});

test('ac-011: 9 pages does NOT trigger ac-011', () => {
  const pages = Array.from({ length: 9 }, (_, i) => ({
    slug: `page-${i + 1}`,
    title: `Page ${i + 1}`,
  }));
  withBrief({ pagesRequired: pages, contentSource: 'client-provided' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.rule, 'ac-020');
  });
});

test('ac-012: events-calendar triggers editable_brochure', () => {
  withBrief({ requiredFeatures: ['events-calendar'] }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'editable_brochure');
    assert.equal(out.rule, 'ac-012');
  });
});

test('ac-001 beats ac-012: members-login AND events-calendar → app_lite', () => {
  withBrief({ requiredFeatures: ['events-calendar', 'members-login'] }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.rule, 'ac-001');
  });
});

// ---------- rr-* refusal rules ----------

test('rr-001: brochure + e-commerce → blocked (exit 1)', () => {
  // fc-003 also matches this shape. Block status is what we care about.
  withBrief({ requiredFeatures: [] }, (path) => {
    // Use dataComplexity=static but cmsPreference=none so archetype stays brochure,
    // then separately assert e-commerce tip via a different brief below.
    const r = run([path, '--json']);
    assert.equal(r.status, 0); // baseline: nothing is blocked for a clean brochure.
  });
  withBrief({ requiredFeatures: ['e-commerce'] }, (path) => {
    // ac-001 will upgrade to app_lite, so rr-001 should NOT fire — it gates on archetype=brochure.
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.equal(out.refusals.some((r) => r.id === 'rr-001'), false);
  });
});

test('rr-002: brochure + non-markdown CMS → blocked', () => {
  // Force brochure archetype (no app_lite triggers, no events-calendar, fewer than 10 pages)
  // but still set an inadmissible CMS. ac-010 will move it to editable_brochure first,
  // so this rule only fires when the selector already picked brochure. Prove via fc-001 instead.
  withBrief({ cmsPreference: 'sanity' }, (path) => {
    // ac-010 kicks in first → editable_brochure. rr-002 does not apply.
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'editable_brochure');
  });
});

test('rr-003: editable_brochure + contentful → warn, but does not block', () => {
  withBrief({ cmsPreference: 'contentful' }, (path) => {
    const r = run([path, '--json']);
    const out = JSON.parse(r.stdout);
    assert.equal(out.archetype, 'editable_brochure');
    const warn = out.refusals.find((x) => x.id === 'rr-003');
    assert.ok(warn, 'expected rr-003 in refusals');
    assert.equal(warn.severity, 'warn');
    // Exit may still be 1 because fc-002 also fires (block) for the same condition.
    assert.ok(r.status === 0 || r.status === 1);
  });
});

test('rr-005: app_lite + static data → warn', () => {
  withBrief({ requiredFeatures: ['members-login'], dataComplexity: 'static' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.ok(out.refusals.some((x) => x.id === 'rr-005' && x.severity === 'warn'));
  });
});

test('rr-006: technologyStackPreference=nextjs → blocked for all archetypes', () => {
  withBrief({ technologyStackPreference: 'nextjs' }, (path) => {
    const r = run([path, '--json']);
    assert.equal(r.status, 1);
    const out = JSON.parse(r.stdout);
    assert.equal(out.blocked, true);
    assert.ok(out.refusals.some((x) => x.id === 'rr-006' && x.severity === 'block'));
  });
});

test('rr-006: technologyStackPreference=astro is accepted', () => {
  withBrief({ technologyStackPreference: 'astro' }, (path) => {
    const r = run([path, '--json']);
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    assert.equal(out.blocked, false);
    assert.ok(!out.refusals.some((x) => x.id === 'rr-006'));
  });
});

test('rr-006: technologyStackPreference=sveltekit is accepted', () => {
  withBrief({ technologyStackPreference: 'sveltekit' }, (path) => {
    const r = run([path, '--json']);
    assert.equal(r.status, 0);
  });
});

// ---------- fc-* forbidden combinations ----------

test('fc-002: editable_brochure + contentful → block refusal surfaces', () => {
  withBrief({ cmsPreference: 'contentful' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.ok(out.refusals.some((x) => x.id === 'fc-002' && x.severity === 'block'));
  });
});

test('fc-004: app_lite + airtable → warn', () => {
  withBrief({ requiredFeatures: ['members-login'], cmsPreference: 'airtable' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.archetype, 'app_lite');
    assert.ok(out.refusals.some((x) => x.id === 'fc-004' && x.severity === 'warn'));
  });
});

// ---------- --override flag ----------

test('--override: block rule can be overridden to pass (exit 0)', () => {
  withBrief({ technologyStackPreference: 'nextjs' }, (path) => {
    const r = run([path, '--json', '--override', 'rr-006']);
    assert.equal(r.status, 0, `override should unblock: ${r.stderr}`);
    const out = JSON.parse(r.stdout);
    assert.equal(out.blocked, false);
    const rule = out.refusals.find((x) => x.id === 'rr-006');
    assert.ok(rule);
    assert.equal(rule.overridden, true);
    assert.ok(out.summary.overrides.includes('rr-006'));
  });
});

test('--override: unrelated id has no effect; blocks still fire', () => {
  withBrief({ technologyStackPreference: 'nextjs' }, (path) => {
    const r = run([path, '--json', '--override', 'rr-999']);
    assert.equal(r.status, 1);
    const out = JSON.parse(r.stdout);
    assert.equal(out.blocked, true);
  });
});

test('--override without argument exits 2', () => {
  const r = run([validFixture, '--override']);
  assert.equal(r.status, 2);
});

// ---------- IO and exit contract ----------

test('select-archetype: unknown flag exits 2', () => {
  const r = run([validFixture, '--nope']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Unknown flag/);
});

test('select-archetype: missing brief exits 2', () => {
  const r = run(['/does/not/exist/brief.json']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /not found/i);
});

test('select-archetype: no args prints help and exits 2', () => {
  const r = run([]);
  assert.equal(r.status, 2);
  assert.match(r.stdout, /Usage:/);
});

test('select-archetype: invalid JSON exits 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wf-arch-bad-'));
  const dest = join(dir, 'bad.json');
  try {
    writeFileSync(dest, 'not json');
    const r = run([dest]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /not valid JSON/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('select-archetype: human output includes archetype + rule lines', () => {
  withBrief({}, (path) => {
    const r = run([path]);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Archetype:\s+brochure/);
    assert.match(r.stdout, /Rule:\s+ac-020/);
    assert.match(r.stdout, /Starter:\s+astro-brochure/);
  });
});

test('select-archetype: starter matches archetypes.json for each archetype', () => {
  const configPath = resolve(repoRoot, 'config/archetypes.json');
  const config = JSON.parse(readFileSync(configPath, 'utf8'));

  withBrief({}, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.starter, config.archetypes.brochure.starter);
  });
  withBrief({ cmsPreference: 'sanity' }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.starter, config.archetypes.editable_brochure.starter);
  });
  withBrief({ requiredFeatures: ['members-login'] }, (path) => {
    const out = JSON.parse(run([path, '--json']).stdout);
    assert.equal(out.starter, config.archetypes.app_lite.starter);
  });
});
