// Tests for scripts/copy-starter.mjs: happy path for each shipped starter,
// idempotent re-run (default preserves existing files), --force overlay,
// refusal on non-empty foreign dest, exclusion rules for node_modules/.env/etc.,
// and exit-code contract (0 ok, 1 refused, 2 load error).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, readdirSync, statSync,
} from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const script = resolve(repoRoot, 'scripts/copy-starter.mjs');

function run(args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
}

function withWorkspace(fn) {
  const ws = mkdtempSync(join(tmpdir(), 'wf-copy-'));
  try { return fn(ws); }
  finally { rmSync(ws, { recursive: true, force: true }); }
}

function countFilesRecursive(dir) {
  let n = 0;
  function walk(d) {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(d, entry.name));
      else if (entry.isFile()) n++;
    }
  }
  if (existsSync(dir)) walk(dir);
  return n;
}

// ---------- happy path, one per shipped starter ----------

for (const starter of ['astro-brochure', 'astro-sanity', 'sveltekit-business']) {
  test(`copy-starter: happy path for ${starter} writes files + reports manifest`, () => {
    withWorkspace((ws) => {
      const dest = join(ws, 'project');
      const r = run(['--starter', starter, '--dest', dest, '--json']);
      assert.equal(r.status, 0, `exited ${r.status}: ${r.stderr}`);
      const out = JSON.parse(r.stdout);
      assert.equal(out.starter, starter);
      assert.equal(out.manifest.id, starter);
      assert.ok(out.filesCopied > 0, 'expected some files copied');
      assert.ok(existsSync(join(dest, 'package.json')), 'starter should ship a package.json');
      assert.ok(existsSync(join(dest, 'starter.json')), 'starter.json should be present at dest after copy');
    });
  });
}

// ---------- idempotent re-run ----------

test('copy-starter: re-running on our own dest is idempotent (no extra files)', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    assert.equal(run(['--starter', 'astro-brochure', '--dest', dest, '--json']).status, 0);
    const countAfterFirst = countFilesRecursive(dest);

    const r2 = run(['--starter', 'astro-brochure', '--dest', dest, '--json']);
    assert.equal(r2.status, 0, `second run should succeed: ${r2.stderr}`);
    const out2 = JSON.parse(r2.stdout);
    assert.equal(out2.filesCopied, 0, 'second run should copy zero files');
    assert.equal(countFilesRecursive(dest), countAfterFirst, 'file count should not change');
  });
});

test('copy-starter: re-run does not overwrite user edits', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    assert.equal(run(['--starter', 'astro-brochure', '--dest', dest, '--json']).status, 0);

    const pkgPath = join(dest, 'package.json');
    const original = readFileSync(pkgPath, 'utf8');
    const edited = original.replace(/"name":\s*"[^"]*"/, '"name": "user-renamed-it"');
    writeFileSync(pkgPath, edited);

    const r2 = run(['--starter', 'astro-brochure', '--dest', dest, '--json']);
    assert.equal(r2.status, 0);
    assert.equal(readFileSync(pkgPath, 'utf8'), edited, 'user edit must be preserved');
  });
});

// ---------- --force overlay ----------

test('copy-starter: --force overlays files onto our own dest', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    assert.equal(run(['--starter', 'astro-brochure', '--dest', dest, '--json']).status, 0);

    const pkgPath = join(dest, 'package.json');
    const original = readFileSync(pkgPath, 'utf8');
    writeFileSync(pkgPath, '{"name":"user-edit"}\n');

    const r2 = run(['--starter', 'astro-brochure', '--dest', dest, '--force', '--json']);
    assert.equal(r2.status, 0);
    assert.equal(readFileSync(pkgPath, 'utf8'), original, '--force should overwrite user edits');
  });
});

test('copy-starter: --force overlays onto a foreign non-empty dest', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    mkdirSync(dest);
    writeFileSync(join(dest, 'random.txt'), 'user had something here\n');

    const r = run(['--starter', 'astro-brochure', '--dest', dest, '--force', '--json']);
    assert.equal(r.status, 0, `--force should allow overlay: ${r.stderr}`);
    assert.ok(existsSync(join(dest, 'package.json')));
    assert.ok(existsSync(join(dest, 'random.txt')), 'pre-existing unrelated file should survive');
  });
});

// ---------- refusal on non-empty foreign dest without --force ----------

test('copy-starter: refuses non-empty foreign dest without --force (exit 1)', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    mkdirSync(dest);
    writeFileSync(join(dest, 'random.txt'), 'pre-existing content\n');

    const r = run(['--starter', 'astro-brochure', '--dest', dest]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Refusing to write/);
  });
});

test('copy-starter: empty dest is accepted without --force', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    mkdirSync(dest);
    const r = run(['--starter', 'astro-brochure', '--dest', dest, '--json']);
    assert.equal(r.status, 0);
  });
});

// ---------- exclusion rules ----------

test('copy-starter: .env is never carried across', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    const r = run(['--starter', 'astro-brochure', '--dest', dest, '--json']);
    assert.equal(r.status, 0);
    assert.equal(existsSync(join(dest, '.env')), false, '.env must not be copied');
  });
});

test('copy-starter: node_modules and build artifacts never carry across', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    const r = run(['--starter', 'astro-brochure', '--dest', dest, '--json']);
    assert.equal(r.status, 0);
    for (const d of ['node_modules', '.git', '.astro', '.svelte-kit', 'dist', 'build', '.next', '.vercel', '.turbo', '.cache']) {
      assert.equal(existsSync(join(dest, d)), false, `${d} must not be copied`);
    }
    // .DS_Store / Thumbs.db exclusions are hard to test without polluting the starter.
  });
});

// ---------- load errors ----------

test('copy-starter: unknown starter exits 2', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    const r = run(['--starter', 'no-such-starter', '--dest', dest]);
    assert.equal(r.status, 2);
  });
});

test('copy-starter: missing --starter flag exits 2', () => {
  withWorkspace((ws) => {
    const r = run(['--dest', join(ws, 'project')]);
    assert.equal(r.status, 2);
    assert.match(r.stdout, /Usage:/);
  });
});

test('copy-starter: missing --dest flag exits 2', () => {
  const r = run(['--starter', 'astro-brochure']);
  assert.equal(r.status, 2);
  assert.match(r.stdout, /Usage:/);
});

test('copy-starter: --help exits 0 and prints usage', () => {
  const r = run(['--help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage:/);
});

// ---------- human output path ----------

test('copy-starter: default (non-json) output mentions starter and dest', () => {
  withWorkspace((ws) => {
    const dest = join(ws, 'project');
    const r = run(['--starter', 'astro-brochure', '--dest', dest]);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Starter:/);
    assert.match(r.stdout, /Dest:/);
    assert.match(r.stdout, /Copied:/);
  });
});
