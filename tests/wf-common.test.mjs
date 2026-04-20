// Unit tests for scripts/lib/wf-common.mjs. Uses node:test built-in runner.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as mod from '../scripts/lib/wf-common.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

// ---------- parseArgs ----------

test('parseArgs: flags, values, positionals', () => {
  const r = mod.parseArgs(['--force', '--starter', 'astro-brochure', '--dest', '/tmp/foo', 'extra'], {
    flags: ['--force'],
    values: ['--starter', '--dest'],
  });
  assert.equal(r.flags.force, true);
  assert.equal(r.values.starter, 'astro-brochure');
  assert.equal(r.values.dest, '/tmp/foo');
  assert.deepEqual(r.positionals, ['extra']);
});

test('parseArgs: camelCase key conversion', () => {
  const r = mod.parseArgs(['--dry-run', '--workspace-root', '/x'], {
    flags: ['--dry-run'],
    values: ['--workspace-root'],
  });
  assert.equal(r.flags.dryRun, true);
  assert.equal(r.values.workspaceRoot, '/x');
});

test('parseArgs: multi flag collects into an array', () => {
  const r = mod.parseArgs(['--override', 'a', '--override', 'b'], {
    values: ['--override'],
    multi: ['--override'],
  });
  assert.deepEqual(r.values.override, ['a', 'b']);
});

test('parseArgs: unknown flag throws', () => {
  assert.throws(() => mod.parseArgs(['--bogus'], { flags: [], values: [] }));
});

test('parseArgs: value flag without value throws', () => {
  assert.throws(() => mod.parseArgs(['--starter'], { values: ['--starter'] }));
});

// ---------- normalizeHex ----------

test('normalizeHex: 3-digit expands to 6-digit lowercase', () => {
  assert.equal(mod.normalizeHex('#ABC'), '#aabbcc');
});

test('normalizeHex: 6-digit lowercases', () => {
  assert.equal(mod.normalizeHex('#A1B2C3'), '#a1b2c3');
});

test('normalizeHex: invalid returns null', () => {
  assert.equal(mod.normalizeHex('red'), null);
  assert.equal(mod.normalizeHex('#12'), null);
});

// ---------- kebab ----------

test('kebab: normalizes spaces and case', () => {
  assert.equal(mod.kebab('Acme Widgets Inc.'), 'acme-widgets-inc');
  assert.equal(mod.kebab('  Hello_World  '), 'hello-world');
  assert.equal(mod.kebab('foo--bar--baz'), 'foo-bar-baz');
});

// ---------- replaceCssVar ----------

test('replaceCssVar: replaces declaration preserving indent and trailing semicolon', () => {
  const css = `:root {\n  --color-primary: #111111;\n  --color-text: #222222;\n}\n`;
  const { css: next, replaced } = mod.replaceCssVar(css, '--color-primary', '#ff0000');
  assert.equal(replaced, true);
  assert.match(next, /--color-primary: #ff0000;/);
  assert.match(next, /--color-text: #222222;/); // unchanged
});

test('replaceCssVar: returns replaced=false when var absent', () => {
  const css = `:root {\n  --color-x: #111;\n}`;
  const { replaced } = mod.replaceCssVar(css, '--color-missing', '#fff');
  assert.equal(replaced, false);
});

// ---------- truncate ----------

test('truncate: no-op when short, ellipsis when long', () => {
  assert.equal(mod.truncate('hello', 20), 'hello');
  const t = mod.truncate('a'.repeat(200), 10);
  assert.equal(t.length, 10);
  assert.ok(t.endsWith('…'));
});

// ---------- buildPrimaryNav ----------

test('buildPrimaryNav: home becomes / and others become /<slug>', () => {
  const nav = mod.buildPrimaryNav([
    { slug: 'home', title: 'Home' },
    { slug: 'about', title: 'About' },
    { slug: 'services', title: 'Services' },
  ]);
  assert.deepEqual(nav, [
    { label: 'Home', href: '/' },
    { label: 'About', href: '/about' },
    { label: 'Services', href: '/services' },
  ]);
});

test('buildPrimaryNav: skips malformed entries', () => {
  const nav = mod.buildPrimaryNav([
    { slug: 'ok', title: 'OK' },
    { slug: 'bad' }, // missing title
    null,
  ]);
  assert.equal(nav.length, 1);
});

// ---------- buildFooterColumns ----------

test('buildFooterColumns: explore + legal columns only when inputs present', () => {
  const cols = mod.buildFooterColumns({
    primary: [{ label: 'Home', href: '/' }],
    legalPages: ['privacy-policy', 'terms-of-service'],
  });
  assert.equal(cols.length, 2);
  assert.equal(cols[0].heading, 'Explore');
  assert.equal(cols[1].heading, 'Legal');
  assert.deepEqual(cols[1].links, [
    { label: 'Privacy', href: '/privacy' },
    { label: 'Terms', href: '/terms' },
  ]);
});

test('buildFooterColumns: empty when no inputs', () => {
  assert.deepEqual(mod.buildFooterColumns({}), []);
});

// ---------- defaultWorkflowStatus + WORKFLOW_PHASES ----------

test('defaultWorkflowStatus: every phase is pending', () => {
  const s = mod.defaultWorkflowStatus();
  for (const phase of mod.WORKFLOW_PHASES) {
    assert.equal(s[phase], 'pending', `${phase} should default to pending`);
  }
});

// ---------- resolveWorkspaceRoot ----------

test('resolveWorkspaceRoot: flag beats env beats default', () => {
  const prior = process.env.WEBSITE_FACTORY_WORKSPACE_ROOT;
  try {
    process.env.WEBSITE_FACTORY_WORKSPACE_ROOT = '/env/websites';
    assert.equal(mod.resolveWorkspaceRoot({ flagValue: '/flag/path' }), '/flag/path');
    assert.equal(mod.resolveWorkspaceRoot({}), '/env/websites');
  } finally {
    if (prior === undefined) delete process.env.WEBSITE_FACTORY_WORKSPACE_ROOT;
    else process.env.WEBSITE_FACTORY_WORKSPACE_ROOT = prior;
  }
});

test('resolveWorkspaceRoot: falls back to plugin.json userConfig default', () => {
  const prior = process.env.WEBSITE_FACTORY_WORKSPACE_ROOT;
  try {
    delete process.env.WEBSITE_FACTORY_WORKSPACE_ROOT;
    const root = mod.resolveWorkspaceRoot({});
    // plugin.json#userConfig.default_workspace_root.default = "~/websites"
    assert.ok(root.endsWith('/websites'),
      `expected resolved root to end with /websites, got ${root}`);
    assert.ok(!root.startsWith('~'),
      `expected tilde to be expanded, got ${root}`);
  } finally {
    if (prior !== undefined) process.env.WEBSITE_FACTORY_WORKSPACE_ROOT = prior;
  }
});

test('readUserConfigDefault: returns null for unknown key', () => {
  assert.equal(mod.readUserConfigDefault('no_such_key'), null);
});

test('readUserConfigDefault: returns default for known key', () => {
  assert.equal(mod.readUserConfigDefault('default_package_manager'), 'pnpm');
});

// ---------- resolvePackageManager ----------

test('resolvePackageManager: starter-pinned wins over everything', () => {
  assert.equal(mod.resolvePackageManager({ starterCommand: 'pnpm install', flagValue: 'npm' }), 'pnpm');
  assert.equal(mod.resolvePackageManager({ starterCommand: 'npm install' }), 'npm');
  assert.equal(mod.resolvePackageManager({ starterCommand: 'yarn install' }), 'yarn');
  assert.equal(mod.resolvePackageManager({ starterCommand: 'bun install' }), 'bun');
});

test('resolvePackageManager: falls through to userConfig when starter unpinned', () => {
  // plugin.json default = pnpm
  assert.equal(mod.resolvePackageManager({}), 'pnpm');
  assert.equal(mod.resolvePackageManager({ starterCommand: null }), 'pnpm');
});

test('resolvePackageManager: explicit flag beats userConfig when starter unpinned', () => {
  assert.equal(mod.resolvePackageManager({ flagValue: 'yarn' }), 'yarn');
});

// ---------- resolvePreviewPlatform ----------

test('resolvePreviewPlatform: flag > plan > brief > userConfig > starter > fallback', () => {
  // flag wins
  assert.equal(mod.resolvePreviewPlatform({ flagValue: 'netlify', brief: { hostingPlatform: 'vercel' } }), 'netlify');
  // plan wins over brief when flag absent
  assert.equal(mod.resolvePreviewPlatform({
    plan: { hostingPlan: { platform: 'cloudflare' } },
    brief: { hostingPlatform: 'vercel' },
  }), 'cloudflare');
  // brief wins when no plan and hostingPlatform is a real choice
  assert.equal(mod.resolvePreviewPlatform({ brief: { hostingPlatform: 'netlify' } }), 'netlify');
  // brief 'no-preference' is ignored, agency default used (plugin.json = vercel)
  assert.equal(mod.resolvePreviewPlatform({ brief: { hostingPlatform: 'no-preference' } }), 'vercel');
  // starter default used when everything else absent and userConfig unset
  //   — userConfig IS set in plugin.json to 'vercel', so it wins over starter.
  assert.equal(mod.resolvePreviewPlatform({ starterHosting: { default: 'cloudflare' } }), 'vercel');
});

// ---------- resolvePublishMode ----------

test('resolvePublishMode: flag > brief > userConfig > fallback', () => {
  assert.equal(mod.resolvePublishMode({ flagValue: 'staging' }), 'staging');
  assert.equal(mod.resolvePublishMode({ brief: { publishMode: 'production' } }), 'production');
  // plugin.json default = preview
  assert.equal(mod.resolvePublishMode({}), 'preview');
  assert.equal(mod.resolvePublishMode({ brief: {} }), 'preview');
});

// ---------- starter manifest reader ----------

test('readStarterManifest: reads astro-brochure', () => {
  const s = mod.readStarterManifest(repoRoot, 'astro-brochure');
  assert.equal(s.manifest.id, 'astro-brochure');
  assert.equal(s.manifest.archetype, 'brochure');
});

test('readStarterManifest: throws on missing starter', () => {
  assert.throws(() => mod.readStarterManifest(repoRoot, 'does-not-exist'));
});

// ---------- resolveSiteProfilePath ----------

test('resolveSiteProfilePath: reads siteProfile (astro-brochure)', () => {
  const s = mod.readStarterManifest(repoRoot, 'astro-brochure');
  const paths = mod.resolveSiteProfilePath(s.manifest, '/tmp/project');
  assert.equal(paths.key, 'siteProfile');
  assert.equal(paths.relPath, 'src/content/site.json');
});

test('resolveSiteProfilePath: falls back to siteFallback (astro-sanity)', () => {
  const s = mod.readStarterManifest(repoRoot, 'astro-sanity');
  const paths = mod.resolveSiteProfilePath(s.manifest, '/tmp/project');
  assert.equal(paths.key, 'siteFallback');
  assert.equal(paths.relPath, 'src/content/site.fallback.json');
});

// ---------- validateAgainstSchema ----------

test('validateAgainstSchema: simple type + required', () => {
  const schema = { type: 'object', required: ['name'], properties: { name: { type: 'string' } } };
  assert.equal(mod.validateAgainstSchema({ name: 'hi' }, schema).valid, true);
  const fail = mod.validateAgainstSchema({}, schema);
  assert.equal(fail.valid, false);
  assert.equal(fail.errors[0].code, 'required');
});

test('validateAgainstSchema: pattern and enum', () => {
  const schema = {
    type: 'object',
    properties: {
      slug: { type: 'string', pattern: '^[a-z]+$' },
      color: { enum: ['red', 'blue'] },
    },
  };
  assert.equal(mod.validateAgainstSchema({ slug: 'hello', color: 'red' }, schema).valid, true);
  assert.equal(mod.validateAgainstSchema({ slug: 'NOPE' }, schema).valid, false);
  assert.equal(mod.validateAgainstSchema({ color: 'green' }, schema).valid, false);
});

test('validateAgainstSchema: anyOf + oneOf + const', () => {
  // anyOf: at least one matches
  const any = { anyOf: [{ type: 'string' }, { type: 'integer' }] };
  assert.equal(mod.validateAgainstSchema('x', any).valid, true);
  assert.equal(mod.validateAgainstSchema(42, any).valid, true);
  assert.equal(mod.validateAgainstSchema(true, any).valid, false);

  // oneOf: exactly one
  const one = { oneOf: [{ type: 'string' }, { type: 'string', pattern: '^a' }] };
  assert.equal(mod.validateAgainstSchema('bee', one).valid, true); // only first matches
  assert.equal(mod.validateAgainstSchema('alpha', one).valid, false); // both match — oneOf fails

  // const
  assert.equal(mod.validateAgainstSchema(7, { const: 7 }).valid, true);
  assert.equal(mod.validateAgainstSchema(8, { const: 7 }).valid, false);
});

test('validateAgainstSchema: $ref resolves within the schema', () => {
  const schema = {
    definitions: { positiveInt: { type: 'integer', minimum: 1 } },
    type: 'object',
    properties: { n: { $ref: '#/definitions/positiveInt' } },
  };
  assert.equal(mod.validateAgainstSchema({ n: 5 }, schema).valid, true);
  assert.equal(mod.validateAgainstSchema({ n: 0 }, schema).valid, false);
});

test('validateAgainstSchema: additionalProperties false rejects unknown keys', () => {
  const schema = {
    type: 'object',
    additionalProperties: false,
    properties: { name: { type: 'string' } },
  };
  assert.equal(mod.validateAgainstSchema({ name: 'a' }, schema).valid, true);
  const fail = mod.validateAgainstSchema({ name: 'a', bogus: 1 }, schema);
  assert.equal(fail.valid, false);
  assert.equal(fail.errors[0].code, 'additionalProperties');
});

test('validateAgainstSchema: boolean schemas — true always passes, false always fails', () => {
  assert.equal(mod.validateAgainstSchema(1, true).valid, true);
  assert.equal(mod.validateAgainstSchema({}, true).valid, true);
  assert.equal(mod.validateAgainstSchema(1, false).valid, false);
});

// ---------- hashStarterDir ----------

test('hashStarterDir: produces a sha256 hex for a shipped starter', () => {
  const hash = mod.hashStarterDir(resolve(repoRoot, 'starters/astro-brochure'));
  assert.match(hash, /^[0-9a-f]{64}$/);
});

test('hashStarterDir: different starters hash differently', () => {
  const a = mod.hashStarterDir(resolve(repoRoot, 'starters/astro-brochure'));
  const b = mod.hashStarterDir(resolve(repoRoot, 'starters/astro-sanity'));
  assert.notEqual(a, b, 'different starters must not collide');
});

test('hashStarterDir: throws on missing directory', () => {
  assert.throws(() => mod.hashStarterDir(resolve(repoRoot, 'starters/does-not-exist')));
});
