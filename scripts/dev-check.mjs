#!/usr/bin/env node
// Dev-check: one command to prove the plugin is still in shippable shape.
//
// Runs, in order, and stops at the first failure:
//   1. Structural validation of .claude-plugin/plugin.json + file tree.
//   2. Existence checks for every declared skill, agent, hook, and starter.
//   3. Fixture-based dry runs through the planning/scaffolding pipeline.
//   4. `claude plugin validate .` if the Claude CLI is on PATH.
//   5. The full `node --test tests/` suite.
//
// No npm dependencies. Exits 0 on full pass, 1 on any failure.
//
// Usage:
//   node scripts/dev-check.mjs [--skip-tests] [--skip-claude-validate] [--json]

import { existsSync, readFileSync, readdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const args = process.argv.slice(2);
const skipTests = args.includes('--skip-tests');
const skipClaudeValidate = args.includes('--skip-claude-validate');
const asJson = args.includes('--json');

const steps = [];
let hardFailure = false;

function step(name, fn) {
  const start = Date.now();
  let status = 'pass';
  let detail = null;
  try {
    const r = fn();
    if (r && typeof r === 'object' && r.status) {
      status = r.status;
      detail = r.detail || null;
    }
  } catch (err) {
    status = 'fail';
    detail = err.message;
  }
  const durationMs = Date.now() - start;
  steps.push({ name, status, detail, durationMs });
  if (status === 'fail') hardFailure = true;
  if (!asJson) {
    const icon = status === 'pass' ? 'OK ' : status === 'skip' ? '-- ' : 'FAIL';
    process.stdout.write(`[${icon}] ${name}${detail ? ` — ${detail}` : ''} (${durationMs}ms)\n`);
  }
}

function spawnNode(script, extraArgs, { cwd = repoRoot } = {}) {
  return spawnSync(process.execPath, [resolve(repoRoot, 'scripts', script), ...extraArgs], {
    cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
  });
}

// ---------- 1. plugin.json + file tree ----------

step('plugin manifest: structural validator', () => {
  const r = spawnSync(process.execPath, [resolve(repoRoot, 'scripts/validate-plugin.mjs')], {
    cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(r.stderr.trim() || r.stdout.trim() || 'validate-plugin failed');
});

// ---------- 2. skill / agent / hook / starter existence ----------

step('skills: SKILL.md exists for every directory', () => {
  const skillsDir = resolve(repoRoot, 'skills');
  const dirs = readdirSync(skillsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  for (const d of dirs) {
    const p = join(skillsDir, d, 'SKILL.md');
    if (!existsSync(p)) throw new Error(`missing ${p}`);
  }
  return { detail: `${dirs.length} skills` };
});

step('agents: *.md files present with frontmatter', () => {
  const agentsDir = resolve(repoRoot, 'agents');
  const files = readdirSync(agentsDir).filter((f) => f.endsWith('.md'));
  for (const f of files) {
    const body = readFileSync(join(agentsDir, f), 'utf8');
    if (!body.startsWith('---\n')) throw new Error(`agents/${f} missing frontmatter`);
  }
  return { detail: `${files.length} agents` };
});

step('hooks: hooks.json references reachable scripts', () => {
  const hooksPath = resolve(repoRoot, 'hooks/hooks.json');
  if (!existsSync(hooksPath)) throw new Error('hooks/hooks.json missing');
  const hooks = JSON.parse(readFileSync(hooksPath, 'utf8'));
  for (const evt of Object.values(hooks.hooks || {})) {
    for (const matcher of evt) {
      for (const cmd of matcher.hooks || []) {
        const m = cmd.command && cmd.command.match(/\${CLAUDE_PLUGIN_ROOT}\/(\S+\.m?js)/);
        if (!m) throw new Error(`hook command has no CLAUDE_PLUGIN_ROOT script: ${cmd.command}`);
        if (!existsSync(resolve(repoRoot, m[1]))) throw new Error(`hook script missing: ${m[1]}`);
      }
    }
  }
});

step('starters: archetype.starter dirs and manifests exist', () => {
  const cfg = JSON.parse(readFileSync(resolve(repoRoot, 'config/archetypes.json'), 'utf8'));
  for (const [name, profile] of Object.entries(cfg.archetypes)) {
    const dir = resolve(repoRoot, 'starters', profile.starter);
    if (!existsSync(dir)) throw new Error(`${name}: starters/${profile.starter}/ missing`);
    if (!existsSync(join(dir, 'starter.json'))) throw new Error(`starters/${profile.starter}/starter.json missing`);
    if (!existsSync(join(dir, 'package.json'))) throw new Error(`starters/${profile.starter}/package.json missing`);
  }
  return { detail: `${Object.keys(cfg.archetypes).length} starters` };
});

// ---------- 3. fixture-based pipeline dry runs ----------

step('validate-brief: shipped valid fixture exits 0', () => {
  const r = spawnNode('validate-brief.mjs', [
    resolve(repoRoot, 'tests/fixtures/brief-valid.json'), '--json',
  ]);
  if (r.status !== 0) throw new Error(`validate-brief exited ${r.status}: ${r.stderr.trim()}`);
});

step('validate-brief: shipped invalid fixture exits 1', () => {
  const r = spawnNode('validate-brief.mjs', [
    resolve(repoRoot, 'tests/fixtures/brief-invalid.json'), '--json',
  ]);
  if (r.status !== 1) throw new Error(`expected exit 1, got ${r.status}`);
});

step('select-archetype: valid fixture picks a supported starter', () => {
  const r = spawnNode('select-archetype.mjs', [
    resolve(repoRoot, 'tests/fixtures/brief-valid.json'), '--json',
  ]);
  if (r.status !== 0) throw new Error(`expected exit 0 (clean), got ${r.status}: ${r.stderr.trim()}`);
  const out = JSON.parse(r.stdout);
  if (!out.starter) throw new Error('expected a resolved starter');
  if (out.blocked) throw new Error(`unexpected block: ${JSON.stringify(out.refusals)}`);
});

step('select-archetype: unsupported-stack fixture blocks on rr-006', () => {
  const r = spawnNode('select-archetype.mjs', [
    resolve(repoRoot, 'tests/fixtures/brief-unsupported-stack.json'), '--json',
  ]);
  if (r.status !== 1) throw new Error(`expected exit 1 (blocked), got ${r.status}`);
  const out = JSON.parse(r.stdout);
  if (!out.refusals.some((x) => x.id === 'rr-006')) throw new Error('rr-006 should fire');
});

step('create-site: full pipeline on tmp workspace', () => {
  const ws = mkdtempSync(join(tmpdir(), 'wf-devcheck-'));
  try {
    const r = spawnNode('create-site.mjs', [
      '--brief', resolve(repoRoot, 'tests/fixtures/brief-valid.json'),
      '--workspace-root', ws,
      '--starter', 'astro-brochure',
      '--archetype', 'brochure',
      '--json',
    ]);
    if (r.status !== 0) throw new Error(`create-site exited ${r.status}: ${r.stderr.trim()}`);
    const project = join(ws, 'brief-valid');
    for (const f of ['.website-factory-project.json', 'site-manifest.json', 'package.json']) {
      if (!existsSync(join(project, f))) throw new Error(`pipeline did not produce ${f}`);
    }
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

// ---------- 4. claude plugin validate (optional) ----------

if (skipClaudeValidate) {
  steps.push({ name: 'claude plugin validate .', status: 'skip', detail: '--skip-claude-validate', durationMs: 0 });
  if (!asJson) process.stdout.write(`[-- ] claude plugin validate . — skipped (--skip-claude-validate)\n`);
} else {
  step('claude plugin validate .', () => {
    const r = spawnSync('claude', ['plugin', 'validate', '.'], {
      cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
    });
    if (r.error) {
      if (r.error.code === 'ENOENT') return { status: 'skip', detail: 'claude CLI not on PATH' };
      throw r.error;
    }
    if (r.status !== 0) {
      throw new Error(r.stderr.trim() || r.stdout.trim() || `claude CLI exited ${r.status}`);
    }
    // Validator may pass with warnings; include them in detail if printed.
    const warnings = (r.stdout.match(/Validation passed with warnings/i) || [])[0];
    return warnings ? { detail: 'passed with warnings' } : {};
  });
}

// ---------- 5. node --test tests/ ----------

if (skipTests) {
  steps.push({ name: 'node --test tests/', status: 'skip', detail: '--skip-tests', durationMs: 0 });
  if (!asJson) process.stdout.write(`[-- ] node --test tests/ — skipped (--skip-tests)\n`);
} else {
  step('node --test tests/', () => {
    // Enumerate test files explicitly. Node 20's `--test` flag recursively
    // discovers tests under a directory path, but Node 22 changed this to
    // treat a directory arg as a module path — `node --test tests/` on 22
    // fails with MODULE_NOT_FOUND. Passing each test file keeps the harness
    // working across both versions without depending on shell globbing.
    const testsDir = resolve(repoRoot, 'tests');
    const testFiles = readdirSync(testsDir)
      .filter((f) => /\.test\.(m?js|cjs)$/.test(f))
      .map((f) => join('tests', f));
    if (!testFiles.length) throw new Error(`no *.test.mjs files under ${testsDir}`);
    const r = spawnSync(process.execPath, ['--test', ...testFiles], {
      cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8',
    });
    if (r.status !== 0) {
      const tail = r.stdout.split('\n').slice(-20).join('\n');
      throw new Error(`test runner exited ${r.status}\n${tail}`);
    }
    const m = r.stdout.match(/# tests (\d+)/);
    return m ? { detail: `${m[1]} assertions` } : {};
  });
}

// ---------- summary ----------

const summary = {
  pass: steps.filter((s) => s.status === 'pass').length,
  fail: steps.filter((s) => s.status === 'fail').length,
  skip: steps.filter((s) => s.status === 'skip').length,
  ok: !hardFailure,
};

if (asJson) {
  process.stdout.write(JSON.stringify({ steps, summary }, null, 2) + '\n');
} else {
  process.stdout.write(`\n${summary.ok ? 'PASS' : 'FAIL'} — ${summary.pass} passed, ${summary.fail} failed, ${summary.skip} skipped.\n`);
}

process.exit(hardFailure ? 1 : 0);
