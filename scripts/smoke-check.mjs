#!/usr/bin/env node
// Verifies a scaffolded project directory is in a coherent "ready for build"
// state. Runs at the tail end of the create-site pipeline; can also be invoked
// by later skills to confirm nothing has drifted since apply-brief/render.
//
// Checks, in order:
//   1. Marker file present and well-formed (required keys, known workflow phases).
//   2. Starter still resolvable from marker.chosenStarter.
//   3. Starter's package.json present in the project.
//   4. Customization-contract anchors present (siteProfile / designTokens) when declared.
//   5. Required artifacts from render-manifest exist and parse.
//   6. REPLACE_WITH_* tokens counted across the tree — each remaining token is
//      a build-site todo, not a smoke-check failure (they're expected for a
//      freshly scaffolded site). A high count is flagged as a warning.
//   7. Any critical JSON file that won't parse is a failure.
//
// Usage:
//   node scripts/smoke-check.mjs --project <project-dir> [--json] [--strict]
//
// Exit codes:
//   0 — clean (no failures; warnings allowed unless --strict)
//   1 — one or more failures
//   2 — load error (project dir missing, marker unreadable)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import {
  parseArgs, die, repoRootFromScript, readJson, readMarker, writeMarker,
  readStarterManifest, resolveSiteProfilePath, resolveDesignTokensPath,
  WORKFLOW_PHASES, COPY_EXCLUDE_DIRS,
} from './lib/wf-common.mjs';

const repoRoot = repoRootFromScript(import.meta.url);

let args;
try {
  args = parseArgs(process.argv.slice(2), {
    flags: ['--json', '--strict'],
    values: ['--project'],
  });
} catch (err) {
  die('smoke-check', err.message);
}

if (args.flags.help || !args.values.project) {
  process.stdout.write(
    'Usage: node scripts/smoke-check.mjs --project <project-dir> [--json] [--strict]\n'
  );
  process.exit(args.flags.help ? 0 : 2);
}

const projectDir = resolve(args.values.project);
const asJson = Boolean(args.flags.json);
const strict = Boolean(args.flags.strict);

if (!existsSync(projectDir)) die('smoke-check', `Project directory not found: ${projectDir}`);

// ---------- checks ----------

const checks = [];   // { id, status: 'pass'|'fail'|'warn'|'skip', detail }

const marker = readMarker(projectDir);
if (!marker) {
  pushCheck('marker.present', 'fail', 'No .website-factory-project.json marker at project root.');
  finish();
}

pushCheck('marker.present', 'pass', `found .website-factory-project.json`);

// Required marker keys
const requiredKeys = ['projectSlug', 'chosenStarter', 'createdAt', 'workflowStatus'];
const missingKeys = requiredKeys.filter((k) => !(k in marker));
if (missingKeys.length) {
  pushCheck('marker.shape', 'fail', `Missing required marker keys: ${missingKeys.join(', ')}`);
} else {
  pushCheck('marker.shape', 'pass', `required keys present`);
}

// Workflow phases: every known phase is in workflowStatus with a legal value.
const ws = marker.workflowStatus || {};
const legalValues = new Set(['pending', 'running', 'complete', 'failed', 'skipped']);
const phaseIssues = [];
for (const phase of WORKFLOW_PHASES) {
  if (!(phase in ws)) phaseIssues.push(`${phase} missing`);
  else if (!legalValues.has(ws[phase])) phaseIssues.push(`${phase}="${ws[phase]}" (expected one of ${[...legalValues].join(',')})`);
}
if (phaseIssues.length) {
  pushCheck('marker.workflowStatus', 'warn', `workflow status issues: ${phaseIssues.join('; ')}`);
} else {
  pushCheck('marker.workflowStatus', 'pass', `all ${WORKFLOW_PHASES.length} phases tracked`);
}

// ---------- starter resolvability ----------

let starter = null;
try {
  starter = readStarterManifest(repoRoot, marker.chosenStarter);
  pushCheck('starter.resolvable', 'pass', `${starter.manifest.displayName} (${marker.chosenStarter})`);
} catch (err) {
  pushCheck('starter.resolvable', 'fail', err.message);
  finish();
}

// ---------- package.json ----------

const pkgPath = join(projectDir, 'package.json');
if (!existsSync(pkgPath)) {
  pushCheck('package.json.present', 'fail', `Missing ${relative(projectDir, pkgPath)}`);
} else {
  let pkg = null;
  try { pkg = readJson(pkgPath); }
  catch (err) {
    pushCheck('package.json.parse', 'fail', err.message);
  }
  if (pkg) {
    pushCheck('package.json.present', 'pass', `name=${pkg.name || '(unset)'}`);
    const expected = starter.manifest.commands && starter.manifest.commands.dev;
    if (expected && (!pkg.scripts || !pkg.scripts.dev)) {
      pushCheck('package.json.scripts', 'warn', `starter declares dev command but package.json has no scripts.dev`);
    } else {
      pushCheck('package.json.scripts', 'pass', `scripts present`);
    }
  }
}

// ---------- customization contract anchors ----------

const profilePaths = resolveSiteProfilePath(starter.manifest, projectDir);
if (profilePaths) {
  if (!existsSync(profilePaths.absPath)) {
    pushCheck('siteProfile.present', 'fail', `Missing site profile: ${profilePaths.relPath}`);
  } else {
    try {
      readJson(profilePaths.absPath);
      pushCheck('siteProfile.present', 'pass', profilePaths.relPath);
    } catch (err) {
      pushCheck('siteProfile.parse', 'fail', `${profilePaths.relPath} — ${err.message}`);
    }
  }
} else {
  pushCheck('siteProfile.present', 'skip', 'starter declares no siteProfile / siteFallback');
}

const tokensPaths = resolveDesignTokensPath(starter.manifest, projectDir);
if (tokensPaths) {
  if (!existsSync(tokensPaths.absPath)) {
    pushCheck('designTokens.present', 'fail', `Missing tokens file: ${tokensPaths.relPath}`);
  } else {
    pushCheck('designTokens.present', 'pass', tokensPaths.relPath);
  }
} else {
  pushCheck('designTokens.present', 'skip', 'starter declares no designTokens');
}

// ---------- rendered artifacts ----------

const artifactSpec = [
  { id: 'site-manifest.json', kind: 'json' },
  { id: 'content-seed.json', kind: 'json' },
  { id: 'design-tokens.json', kind: 'json' },
  { id: 'build-status.md', kind: 'text' },
];
const renderComplete = (marker.workflowStatus || {}).renderManifest === 'complete';

for (const spec of artifactSpec) {
  const p = join(projectDir, spec.id);
  if (!existsSync(p)) {
    const status = renderComplete ? 'fail' : 'skip';
    const detail = renderComplete
      ? `Missing ${spec.id} (render-manifest reported complete but file is gone).`
      : `Not yet rendered (workflowStatus.renderManifest != complete).`;
    pushCheck(`artifact.${spec.id}`, status, detail);
    continue;
  }
  if (spec.kind === 'json') {
    try {
      const obj = readJson(p);
      const hint = previewArtifact(spec.id, obj);
      pushCheck(`artifact.${spec.id}`, 'pass', hint);
    } catch (err) {
      pushCheck(`artifact.${spec.id}`, 'fail', err.message);
    }
  } else {
    const bytes = statSync(p).size;
    pushCheck(`artifact.${spec.id}`, 'pass', `${bytes} bytes`);
  }
}

// ---------- replace-token scan ----------

const declaredTokens = (starter.manifest.customizationContract || {}).replaceTokens || [];
const tokenScan = scanReplaceTokens(projectDir, declaredTokens);

if (declaredTokens.length === 0) {
  pushCheck('replaceTokens.scan', 'skip', 'starter declares no replaceTokens');
} else if (tokenScan.totalOccurrences === 0) {
  pushCheck('replaceTokens.scan', 'pass', `no remaining tokens across ${tokenScan.filesScanned} files`);
} else if (tokenScan.totalOccurrences <= 50) {
  // Any fresh scaffold has some — treat the count as a todo pointer, not a failure.
  pushCheck(
    'replaceTokens.scan',
    'warn',
    `${tokenScan.totalOccurrences} REPLACE_WITH_* token(s) still present across ${tokenScan.filesWithTokens} file(s) — build-site will fill these in`
  );
} else {
  pushCheck(
    'replaceTokens.scan',
    'warn',
    `high token count: ${tokenScan.totalOccurrences} REPLACE_WITH_* occurrences in ${tokenScan.filesWithTokens} files`
  );
}

// ---------- unparseable JSON anywhere in project ----------

const brokenJson = scanBrokenJson(projectDir);
if (brokenJson.length === 0) {
  pushCheck('json.parse', 'pass', 'all project JSON files parse');
} else {
  pushCheck('json.parse', 'fail', `${brokenJson.length} unparseable JSON file(s): ${brokenJson.slice(0, 3).map((b) => b.path).join(', ')}${brokenJson.length > 3 ? '…' : ''}`);
}

// ---------- finish ----------

finish();

// ---------- helpers ----------

function pushCheck(id, status, detail) {
  checks.push({ id, status, detail });
}

function finish() {
  const pass = checks.filter((c) => c.status === 'pass').length;
  const fail = checks.filter((c) => c.status === 'fail').length;
  const warn = checks.filter((c) => c.status === 'warn').length;
  const skip = checks.filter((c) => c.status === 'skip').length;

  const clean = fail === 0 && (!strict || warn === 0);
  const summary = {
    project: relative(process.cwd(), projectDir) || projectDir,
    clean,
    counts: { pass, fail, warn, skip, total: checks.length },
    checks,
  };

  // Update marker workflowStatus.smokeCheck so later phases can read it.
  if (marker) {
    try {
      writeMarker(projectDir, {
        ...marker,
        workflowStatus: {
          ...(marker.workflowStatus || {}),
          smokeCheck: clean ? 'complete' : 'failed',
        },
      });
    } catch {
      // Don't mask a failing smoke-check with a marker-write error.
    }
  }

  if (asJson) {
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
  } else {
    const out = [];
    out.push(`Project: ${summary.project}`);
    out.push(`Result:  ${clean ? 'OK' : 'ISSUES'} (pass=${pass} fail=${fail} warn=${warn} skip=${skip})`);
    out.push('');
    for (const c of checks) {
      out.push(`  ${badge(c.status)} ${c.id} — ${c.detail}`);
    }
    process.stdout.write(out.join('\n') + '\n');
  }

  process.exit(clean ? 0 : 1);
}

function badge(status) {
  if (status === 'pass') return 'PASS';
  if (status === 'fail') return 'FAIL';
  if (status === 'warn') return 'WARN';
  return 'SKIP';
}

// Walks the project tree, counting occurrences of any declared REPLACE_WITH_*
// token across readable text files. Skips node_modules / build / dotdirs.
function scanReplaceTokens(root, tokens) {
  if (!tokens.length) return { totalOccurrences: 0, filesWithTokens: 0, filesScanned: 0, perToken: {} };

  const perToken = Object.fromEntries(tokens.map((t) => [t, 0]));
  let totalOccurrences = 0;
  let filesWithTokens = 0;
  let filesScanned = 0;

  function recurse(dir) {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    for (const entry of entries) {
      if (entry.name.startsWith('.') && entry.name !== '.website-factory-project.json') continue;
      if (COPY_EXCLUDE_DIRS.has(entry.name)) continue;
      const p = join(dir, entry.name);
      if (entry.isDirectory()) {
        recurse(p);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!isScannable(entry.name)) continue;
      let text;
      try { text = readFileSync(p, 'utf8'); }
      catch { continue; }
      filesScanned++;
      let hitThisFile = false;
      for (const t of tokens) {
        const count = countOccurrences(text, t);
        if (count > 0) {
          perToken[t] += count;
          totalOccurrences += count;
          hitThisFile = true;
        }
      }
      if (hitThisFile) filesWithTokens++;
    }
  }
  recurse(root);
  return { totalOccurrences, filesWithTokens, filesScanned, perToken };
}

function scanBrokenJson(root) {
  const broken = [];
  function recurse(dir) {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      if (COPY_EXCLUDE_DIRS.has(entry.name)) continue;
      const p = join(dir, entry.name);
      if (entry.isDirectory()) {
        recurse(p);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!entry.name.endsWith('.json')) continue;
      try {
        JSON.parse(readFileSync(p, 'utf8'));
      } catch (err) {
        broken.push({ path: relative(root, p), error: err.message });
      }
    }
  }
  recurse(root);
  return broken;
}

function isScannable(name) {
  return /\.(json|mjs|js|ts|tsx|jsx|svelte|astro|css|mdx?|html|txt|yaml|yml)$/i.test(name);
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = haystack.indexOf(needle, idx)) !== -1) {
    count++;
    idx += needle.length;
  }
  return count;
}

function previewArtifact(id, obj) {
  if (id === 'site-manifest.json') return `manifestVersion=${obj.manifestVersion || '?'}, pages=${(obj.pagesRequired || []).length}`;
  if (id === 'content-seed.json') return `seedVersion=${obj.seedVersion || '?'}, pages=${(obj.pages || []).length}`;
  if (id === 'design-tokens.json') return `source=${obj.source || '?'}, colors=${Object.keys(obj.colors || {}).length}, missing=${(obj.missingColorAnchors || []).length}`;
  return 'valid JSON';
}
