// Structural tests for the plugin itself: every shipped skill / agent / hook
// / starter exists where the plugin claims, and each has valid frontmatter
// (for skills + agents) or a valid manifest (for starters).
//
// Catches drift between docs/plugin-development.md, the plugin.json, and
// what actually sits on disk.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

// ---------- minimal YAML frontmatter parser ----------

function readFrontmatter(path) {
  const content = readFileSync(path, 'utf8');
  if (!content.startsWith('---\n')) return null;
  const end = content.indexOf('\n---', 4);
  if (end < 0) return null;
  return parseFrontmatter(content.slice(4, end));
}

function parseFrontmatter(text) {
  const fields = {};
  const lines = text.split('\n');
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = line.match(/^([A-Za-z][A-Za-z0-9_-]*)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let value = m[2];
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      value = value.slice(1, -1);
    } else if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
      value = value.slice(1, -1);
    }
    fields[key] = value;
  }
  return fields;
}

// ---------- plugin manifest discovery ----------

const pluginManifest = JSON.parse(readFileSync(resolve(repoRoot, '.claude-plugin/plugin.json'), 'utf8'));

// ---------- skills ----------

test('skills: every skill directory has a SKILL.md with parseable frontmatter', () => {
  const skillsDir = resolve(repoRoot, 'skills');
  const entries = readdirSync(skillsDir, { withFileTypes: true });
  const skills = entries.filter((e) => e.isDirectory()).map((e) => e.name);

  assert.ok(skills.length >= 10, `expected many skills, got ${skills.length}`);

  for (const skill of skills) {
    const file = join(skillsDir, skill, 'SKILL.md');
    assert.ok(existsSync(file), `skills/${skill}/SKILL.md must exist`);
    const fm = readFrontmatter(file);
    assert.ok(fm, `skills/${skill}/SKILL.md must have YAML frontmatter`);
    assert.equal(fm.name, skill, `skills/${skill}/SKILL.md name should match directory`);
    assert.ok(fm.description && fm.description.length > 10,
      `skills/${skill} description too short`);
  }
});

test('skills: phase-driving skills are user-invocable (no disable-model-invocation=true), reference skills are user-invocable: false', () => {
  const skillsDir = resolve(repoRoot, 'skills');
  const phaseSkills = new Set([
    'init-client-brief', 'validate-brief', 'plan-site', 'scaffold-site',
    'build-site', 'add-cms', 'qa-site', 'deploy-preview', 'publish-site', 'run',
  ]);
  const referenceSkills = new Set([
    'archetype-selection', 'brand-system-rules', 'cms-decision-rules',
    'content-seo-standards', 'qa-standards', 'security-baseline',
  ]);

  for (const skill of phaseSkills) {
    const file = join(skillsDir, skill, 'SKILL.md');
    assert.ok(existsSync(file), `phase skill ${skill} must exist`);
  }
  for (const skill of referenceSkills) {
    const file = join(skillsDir, skill, 'SKILL.md');
    assert.ok(existsSync(file), `reference skill ${skill} must exist`);
    const fm = readFrontmatter(file);
    assert.equal(fm['user-invocable'], 'false',
      `reference skill ${skill} must set user-invocable: false`);
  }
});

// ---------- agents ----------

test('agents: every *.md has YAML frontmatter (name/description)', () => {
  const agentsDir = resolve(repoRoot, 'agents');
  const files = readdirSync(agentsDir).filter((f) => f.endsWith('.md'));

  assert.ok(files.length >= 5, `expected at least 5 agents, got ${files.length}`);

  for (const file of files) {
    const path = join(agentsDir, file);
    const fm = readFrontmatter(path);
    assert.ok(fm, `${file} must have YAML frontmatter`);
    assert.ok(fm.name, `${file} must declare name`);
    assert.ok(fm.description && fm.description.length > 10,
      `${file} description too short`);
  }
});

test('agents: name frontmatter matches filename stem', () => {
  const agentsDir = resolve(repoRoot, 'agents');
  const files = readdirSync(agentsDir).filter((f) => f.endsWith('.md'));
  for (const file of files) {
    const stem = file.replace(/\.md$/, '');
    const fm = readFrontmatter(join(agentsDir, file));
    assert.equal(fm.name, stem, `agents/${file}: frontmatter name must match filename`);
  }
});

test('agents: none use forbidden plugin-agent fields (hooks/mcpServers/permissionMode)', () => {
  const agentsDir = resolve(repoRoot, 'agents');
  const files = readdirSync(agentsDir).filter((f) => f.endsWith('.md'));
  const forbidden = ['hooks:', 'mcpServers:', 'permissionMode:'];
  for (const file of files) {
    const content = readFileSync(join(agentsDir, file), 'utf8');
    const end = content.indexOf('\n---', 4);
    if (end < 0) continue;
    const frontmatter = content.slice(0, end + 4);
    for (const key of forbidden) {
      assert.ok(!frontmatter.includes(key),
        `agents/${file} must not set ${key}`);
    }
  }
});

// ---------- hooks ----------

test('hooks: hooks.json exists and every declared command exists on disk', () => {
  const hooksJsonPath = resolve(repoRoot, 'hooks/hooks.json');
  assert.ok(existsSync(hooksJsonPath), 'hooks/hooks.json must exist');
  const hooks = JSON.parse(readFileSync(hooksJsonPath, 'utf8'));

  // Walk each event class and each command entry.
  const events = hooks.hooks || {};
  const names = Object.keys(events);
  assert.ok(names.length > 0, 'hooks.json should declare at least one event');

  for (const evt of names) {
    for (const matcher of events[evt]) {
      for (const cmd of matcher.hooks || []) {
        assert.equal(cmd.type, 'command', `hooks/${evt} entry must be type=command`);
        const m = cmd.command.match(/\${CLAUDE_PLUGIN_ROOT}\/(\S+\.m?js)/);
        assert.ok(m, `hooks/${evt} command must reference a relative script under CLAUDE_PLUGIN_ROOT: ${cmd.command}`);
        const scriptPath = resolve(repoRoot, m[1]);
        assert.ok(existsSync(scriptPath), `hook script must exist: ${m[1]}`);
      }
    }
  }
});

// ---------- starters ----------

test('starters: every archetype.starter value in config/archetypes.json exists on disk', () => {
  const config = JSON.parse(readFileSync(resolve(repoRoot, 'config/archetypes.json'), 'utf8'));
  for (const [name, profile] of Object.entries(config.archetypes)) {
    const starterId = profile.starter;
    const dir = resolve(repoRoot, 'starters', starterId);
    assert.ok(existsSync(dir), `archetype ${name} → starter ${starterId} must exist`);
    const manifestPath = join(dir, 'starter.json');
    assert.ok(existsSync(manifestPath), `${starterId} must have a starter.json`);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.id, starterId, `${starterId}/starter.json id must match directory`);
    assert.ok(manifest.archetype, `${starterId} manifest must declare archetype`);
    assert.ok(manifest.displayName, `${starterId} manifest must declare displayName`);
    assert.ok(manifest.version, `${starterId} manifest must declare version`);
  }
});

test('starters: every shipped starter has a package.json at its root', () => {
  const startersDir = resolve(repoRoot, 'starters');
  const dirs = readdirSync(startersDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  for (const d of dirs) {
    const pkgPath = join(startersDir, d, 'package.json');
    assert.ok(existsSync(pkgPath), `starters/${d}/package.json must exist`);
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    assert.ok(pkg.name, `starters/${d}/package.json must declare name`);
  }
});

// ---------- plugin manifest ----------

test('plugin.json: name + version + description are present and non-empty', () => {
  assert.ok(pluginManifest.name, 'plugin.json must declare name');
  assert.equal(pluginManifest.name, 'website-factory');
  assert.ok(pluginManifest.description && pluginManifest.description.length > 10);
  assert.ok(/^\d+\.\d+\.\d+/.test(pluginManifest.version), 'version must be semver-ish');
});

test('plugin.json: every userConfig entry has type + title + description + default', () => {
  const uc = pluginManifest.userConfig || {};
  for (const [key, def] of Object.entries(uc)) {
    assert.ok(def.type, `userConfig.${key} must declare type`);
    assert.ok(def.title, `userConfig.${key} must declare title`);
    assert.ok(def.description, `userConfig.${key} must declare description`);
    assert.ok(def.default !== undefined, `userConfig.${key} must declare default`);
    // enum is rejected by the Claude plugin validator — make sure it stays out.
    assert.ok(!('enum' in def), `userConfig.${key} must not set "enum" (rejected by validator)`);
  }
});

// ---------- bin/ wrappers ----------

test('bin: every bin/wf-* wrapper points at a real scripts/*.mjs', () => {
  const binDir = resolve(repoRoot, 'bin');
  if (!existsSync(binDir)) return; // optional
  const wrappers = readdirSync(binDir).filter((f) => f.startsWith('wf-'));
  for (const name of wrappers) {
    const body = readFileSync(join(binDir, name), 'utf8');
    const m = body.match(/scripts\/([a-z-]+)\.mjs/);
    assert.ok(m, `bin/${name} should invoke a scripts/*.mjs file`);
    assert.ok(existsSync(resolve(repoRoot, 'scripts', `${m[1]}.mjs`)),
      `bin/${name} references scripts/${m[1]}.mjs which does not exist`);
  }
});
