#!/usr/bin/env node
// Orchestrates the full project-scaffolding pipeline:
//
//   1. validate-brief     — schema-check (with optional --fix)
//   2. select-archetype   — brief → archetype + starter id
//   3. createSite         — compute project dir, write initial marker
//   4. copy-starter       — materialize the starter tree
//   5. apply-brief        — patch site profile, tokens, package.json, todos
//   6. render-manifest    — emit site-manifest, content-seed, design-tokens, build-status.md
//   7. smoke-check        — verify the scaffold
//
// Each stage runs the corresponding script as a child process so exit-code
// semantics stay identical whether the orchestrator or a hand-invoked script
// is running. Workflow status is tracked in the marker so a crashed run can
// be resumed later.
//
// Usage:
//   node scripts/create-site.mjs --brief <path> [--workspace-root <dir>]
//     [--starter <id>] [--archetype <id>] [--override <rule-id>]*
//     [--force] [--json] [--fix-brief] [--resume] [--no-smoke]
//
// Exit codes:
//   0 — full pipeline finished clean (smoke-check clean)
//   1 — one of the stages reported a business-logic failure
//   2 — load error (brief missing, starter unknown, etc.)

import { existsSync, readFileSync } from 'node:fs';
import { resolve, relative, join, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  parseArgs, die, repoRootFromScript, readJson, writeMarker, readMarker,
  readStarterManifest, resolveWorkspaceRoot, ensureDir, kebab,
  defaultWorkflowStatus, sha256, MARKER_VERSION,
  validateMarker, hashStarterDir,
} from './lib/wf-common.mjs';

const repoRoot = repoRootFromScript(import.meta.url);
const scriptsDir = resolve(repoRoot, 'scripts');

let args;
try {
  args = parseArgs(process.argv.slice(2), {
    flags: ['--force', '--json', '--fix-brief', '--resume', '--no-smoke'],
    values: ['--brief', '--workspace-root', '--starter', '--archetype', '--override'],
    multi: ['--override'],
  });
} catch (err) {
  die('create-site', err.message);
}

if (args.flags.help || !args.values.brief) {
  process.stdout.write(
    'Usage: node scripts/create-site.mjs --brief <path> [--workspace-root <dir>]\n' +
      '  [--starter <id>] [--archetype <id>] [--override <rule-id>]*\n' +
      '  [--force] [--json] [--fix-brief] [--resume] [--no-smoke]\n'
  );
  process.exit(args.flags.help ? 0 : 2);
}

const overrides = Array.isArray(args.values.override)
  ? args.values.override
  : args.values.override
    ? [args.values.override]
    : [];

const briefPath = resolve(args.values.brief);
const workspaceRoot = resolveWorkspaceRoot({ flagValue: args.values.workspaceRoot });
const asJson = Boolean(args.flags.json);
const force = Boolean(args.flags.force);
const fixBrief = Boolean(args.flags.fixBrief);
const resume = Boolean(args.flags.resume);
const runSmoke = !args.flags.noSmoke;

// Mutable state shared with finish()/helpers. Declared up front so finish()
// never hits a TDZ error when called before a later stage initializes them.
const pipeline = [];
let selection = null;
let slug = null;
let projectDir = null;
let marker = null;

if (!existsSync(briefPath)) die('create-site', `Brief not found: ${briefPath}`);

// ---------- stage 1: validate brief ----------

const validateArgs = [briefPath, '--json'];
if (fixBrief) validateArgs.push('--fix');
const validate = runStage('validate-brief', 'validate-brief.mjs', validateArgs);
if (validate.exitCode !== 0) {
  finish({ success: false, stopped: 'validate-brief', message: 'brief failed validation (run with --fix-brief or repair by hand).' });
}

// ---------- stage 2: select archetype ----------

if (args.values.archetype && args.values.starter) {
  selection = {
    archetype: args.values.archetype,
    starter: args.values.starter,
    manual: true,
  };
  pipeline.push({ stage: 'select-archetype', status: 'skipped', reason: 'manual override via --archetype + --starter' });
} else {
  const selectArgs = [briefPath, '--json'];
  for (const o of overrides) selectArgs.push('--override', o);
  const select = runStage('select-archetype', 'select-archetype.mjs', selectArgs);
  if (select.exitCode !== 0) {
    finish({ success: false, stopped: 'select-archetype', message: 'archetype selection was blocked; pass --override <rule-id> if intentional.' });
  }
  let parsed;
  try { parsed = JSON.parse(select.stdout); }
  catch (err) {
    finish({ success: false, stopped: 'select-archetype', message: `Could not parse select-archetype output: ${err.message}` });
  }
  selection = {
    archetype: args.values.archetype || parsed.archetype,
    starter: args.values.starter || parsed.starter,
    manual: false,
    raw: parsed,
  };
  if (!selection.starter) {
    finish({ success: false, stopped: 'select-archetype', message: 'select-archetype did not return a starter id.' });
  }
}

let starterInfo;
try { starterInfo = readStarterManifest(repoRoot, selection.starter); }
catch (err) {
  finish({ success: false, stopped: 'select-archetype', message: err.message, code: 2 });
}

// ---------- stage 3: compute project dir + write initial marker ----------

const brief = readJson(briefPath);
slug = kebab(brief.clientSlug || basename(briefPath, '.json'));
if (!slug) finish({ success: false, stopped: 'create-site', message: 'Brief has no clientSlug and brief filename slug was empty.', code: 2 });

ensureDir(workspaceRoot);
projectDir = join(workspaceRoot, slug);

marker = readMarker(projectDir);
if (marker && !resume && !force) {
  finish({
    success: false,
    stopped: 'create-site',
    message: `Project already exists at ${projectDir}. Pass --resume to continue or --force to overlay.`,
    code: 1,
  });
}

// On resume, refuse to proceed against a malformed marker — the user must
// repair it by hand or pass --force to re-scaffold (overwriting it). Without
// this, /run --resume could silently corrupt a project by reading half-valid
// state into downstream stages.
if (marker && resume && !force) {
  const check = validateMarker(marker, { repoRoot });
  if (!check.valid) {
    const detail = check.errors.slice(0, 5).map((e) => `  - ${e.path}: ${e.code} — ${e.message}`).join('\n');
    finish({
      success: false,
      stopped: 'create-site',
      message:
        `Existing marker at ${projectDir}/.website-factory-project.json failed schema validation. ` +
        `Repair by hand or re-run with --force to overwrite.\n${detail}`,
      code: 1,
    });
  }
}

const nowIso = new Date().toISOString();
const briefHash = sha256(readFileSync(briefPath));
const currentStarterHash = hashStarterDir(starterInfo.starterDir);
const starterBlock = {
  id: selection.starter,
  version: starterInfo.manifest.version,
  hash: currentStarterHash,
  copiedAt: nowIso,
};

// Starter drift detection: on resume, if the starter that originally produced
// this project has changed on disk (different file contents), the user needs
// to know. Without --force, we warn but continue (the project keeps its
// original files); --force overlays from the new starter.
let starterDrifted = false;
if (marker && resume && marker.starter && marker.starter.hash && marker.starter.hash !== currentStarterHash) {
  starterDrifted = true;
  if (!force) {
    const msg = `Starter drift detected for "${selection.starter}": shipped hash changed since this project was scaffolded. ` +
      `Re-run with --force to overlay the current starter, or keep the existing project files as-is.`;
    process.stderr.write(`create-site: WARNING — ${msg}\n`);
  }
}

if (!marker) {
  marker = {
    markerVersion: MARKER_VERSION,
    projectSlug: slug,
    archetype: brief.businessArchetype || null,
    productionArchetype: selection.archetype,
    chosenStarter: selection.starter,
    stack: starterInfo.manifest.stack || {},
    starter: starterBlock,
    briefPath,
    briefHash,
    createdAt: nowIso,
    workflowStatus: {
      ...defaultWorkflowStatus(),
      createSite: 'running',
    },
    todo: [],
    history: [
      { at: nowIso, event: 'create-site:begin', by: 'create-site.mjs' },
    ],
  };
  writeMarker(projectDir, marker);
  pipeline.push({ stage: 'create-site', status: 'complete', projectDir: relative(process.cwd(), projectDir) || projectDir });
} else {
  const resumeHistory = [
    ...(marker.history || []),
    { at: nowIso, event: 'create-site:resume', by: 'create-site.mjs' },
  ];
  if (starterDrifted) {
    resumeHistory.push({
      at: nowIso,
      event: force ? 'starter-drift:overlay' : 'starter-drift:warn',
      by: 'create-site.mjs',
      from: (marker.starter && marker.starter.hash) || null,
      to: currentStarterHash,
    });
  }
  marker = writeMarker(projectDir, {
    ...marker,
    markerVersion: MARKER_VERSION,
    briefPath,
    briefHash,
    chosenStarter: selection.starter,
    productionArchetype: selection.archetype,
    // Rewrite the starter block only when we actually re-scaffold (--force)
    // or when the marker has no starter block yet (backfill for 1.0.0 markers).
    starter: (force || !marker.starter) ? starterBlock : marker.starter,
    history: resumeHistory,
  });
  pipeline.push({ stage: 'create-site', status: 'resumed', projectDir: relative(process.cwd(), projectDir) || projectDir });
}

marker = writeMarker(projectDir, {
  ...marker,
  workflowStatus: { ...(marker.workflowStatus || {}), createSite: 'complete', copyStarter: 'running' },
});

// ---------- stage 4: copy starter ----------

const copyArgs = ['--starter', selection.starter, '--dest', projectDir, '--json'];
if (force) copyArgs.push('--force');
const copy = runStage('copy-starter', 'copy-starter.mjs', copyArgs);
if (copy.exitCode !== 0) {
  updateMarkerPhase('copyStarter', 'failed');
  finish({ success: false, stopped: 'copy-starter', message: 'copy-starter refused or failed.', code: copy.exitCode });
}
updateMarkerPhase('copyStarter', 'complete');
updateMarkerPhase('applyBrief', 'running');

// ---------- stage 5: apply brief ----------

const applyArgs = ['--project', projectDir, '--brief', briefPath, '--json'];
const apply = runStage('apply-brief', 'apply-brief.mjs', applyArgs);
if (apply.exitCode !== 0) {
  updateMarkerPhase('applyBrief', 'failed');
  finish({ success: false, stopped: 'apply-brief', message: 'apply-brief failed; see stage output.', code: apply.exitCode });
}
updateMarkerPhase('renderManifest', 'running');

// ---------- stage 6: render manifest ----------

const renderArgs = ['--project', projectDir, '--json'];
const render = runStage('render-manifest', 'render-manifest.mjs', renderArgs);
if (render.exitCode !== 0) {
  updateMarkerPhase('renderManifest', 'failed');
  finish({ success: false, stopped: 'render-manifest', message: 'render-manifest failed; see stage output.', code: render.exitCode });
}

// ---------- stage 7: smoke check ----------

if (runSmoke) {
  updateMarkerPhase('smokeCheck', 'running');
  const smokeArgs = ['--project', projectDir, '--json'];
  const smoke = runStage('smoke-check', 'smoke-check.mjs', smokeArgs);
  if (smoke.exitCode !== 0) {
    finish({ success: false, stopped: 'smoke-check', message: 'smoke-check reported issues.', code: smoke.exitCode });
  }
}

finish({ success: true });

// ---------- helpers ----------

function runStage(name, scriptName, scriptArgs) {
  const script = resolve(scriptsDir, scriptName);
  const res = spawnSync(process.execPath, [script, ...scriptArgs], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
  const entry = {
    stage: name,
    exitCode: res.status ?? 1,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
  };
  pipeline.push({
    stage: name,
    status: res.status === 0 ? 'complete' : 'failed',
    exitCode: entry.exitCode,
    stderr: entry.stderr ? entry.stderr.split('\n').slice(0, 10).join('\n') : null,
  });
  if (!asJson && entry.stderr) process.stderr.write(entry.stderr);
  return entry;
}

function updateMarkerPhase(phase, status) {
  if (!projectDir) return;
  const m = readMarker(projectDir);
  if (!m) return;
  marker = writeMarker(projectDir, {
    ...m,
    workflowStatus: { ...(m.workflowStatus || {}), [phase]: status },
  });
}

function finish({ success, stopped, message, code }) {
  const final = projectDir ? (readMarker(projectDir) || marker || {}) : (marker || {});
  const result = {
    project: projectDir ? (relative(process.cwd(), projectDir) || projectDir) : null,
    slug,
    archetype: selection ? selection.archetype : null,
    starter: selection ? selection.starter : null,
    workspaceRoot,
    workflowStatus: final.workflowStatus || null,
    stages: pipeline,
    success: Boolean(success),
    stoppedAt: stopped || null,
    message: message || null,
  };

  if (asJson) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    const out = [];
    out.push(`Project:   ${result.project || '(not created)'}`);
    out.push(`Slug:      ${result.slug || '(n/a)'}`);
    out.push(`Starter:   ${result.starter || '(n/a)'}`);
    out.push(`Archetype: ${result.archetype || '(n/a)'}`);
    out.push('');
    out.push('Pipeline:');
    for (const s of pipeline) {
      out.push(`  - ${s.stage}: ${s.status}${s.exitCode != null ? ` (exit ${s.exitCode})` : ''}`);
    }
    out.push('');
    if (success) {
      out.push('Result: OK');
    } else {
      out.push(`Result: STOPPED at ${stopped || '(unknown)'}${message ? ` — ${message}` : ''}`);
    }
    process.stdout.write(out.join('\n') + '\n');
  }

  process.exit(success ? 0 : (typeof code === 'number' ? code : 1));
}
