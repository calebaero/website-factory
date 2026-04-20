#!/usr/bin/env node
// website-factory PostToolUse hook — conservative JSON normalizer.
//
// Fired on Edit / Write / MultiEdit. Pretty-prints intake-artifact JSON files
// under `sites/<slug>/` when they parse cleanly and are not already canonical.
// Silently no-ops on everything else — including any file outside the plugin
// repo. This hook MUST NOT interfere with unrelated projects or touch curated
// human-authored JSON (schemas, config, examples, templates).
//
// Contract:
//   - Node built-ins only. No npm deps.
//   - Reads the hook payload from stdin (JSON). On any parse error → exit 0.
//   - Only touches files inside ${CLAUDE_PLUGIN_ROOT}/sites/**. Script-generated
//     intake artifacts (`site-brief.json`, `site-plan.json`, `content-model.json`,
//     `design-tokens.json`) live there; hand-authored reference material does
//     not. This narrow scope is the reason the hook is safe to enable globally.
//   - Only touches files whose name ends with `.json`.
//   - Refuses to rewrite any JSON file containing the top-level sentinel
//     `"do-not-reformat": true`.
//   - Idempotent: if the file's current contents already match
//     `JSON.stringify(value, null, 2) + "\n"`, writes nothing.
//   - Exit code: always 0. Diagnostics go to stderr with a single "[wf-hook]"
//     prefix so they're easy to filter. Blocking the user's edit because of a
//     hook bug is never the right answer here.
//
// Explicitly NOT normalized (rationale in each case):
//   - schemas/*.json             — hand-authored, often has deliberately
//                                  grouped keys / trailing comments on fields.
//   - config/*.json              — hand-authored reference tables.
//   - templates/*.json           — hand-authored seed content with intentional
//                                  compact grids for human readability.
//   - examples/**/*.json         — curated documentation briefs with hand-tuned
//                                  alignment. Reformatting them would erase a
//                                  reader-friendly presentation.
//   - <workspace-root>/<slug>/** — scaffolded client sites. Outside the plugin
//                                  repo entirely; each client project owns its
//                                  own formatting conventions.
//   - Any file outside ${CLAUDE_PLUGIN_ROOT} — unrelated projects must never be
//                                  touched by this plugin's hooks.

import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';

const LOG_PREFIX = '[wf-hook:normalize-json]';
// Intentionally narrow: only script-generated intake artifacts under sites/.
// Extend this list only for directories whose JSON files are produced by one
// of the runtime scripts in scripts/*.mjs — never for hand-authored content.
const ALLOWED_SUBTREES = ['sites'];

main();

function main() {
  const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT;
  if (!pluginRoot) {
    // No plugin root in the env means Claude Code didn't wire us up. Silent
    // no-op — this is not an error state the user should see.
    process.exit(0);
  }

  const payload = readPayload();
  if (!payload) process.exit(0);

  const filePath = resolveFilePath(payload);
  if (!filePath) process.exit(0);

  if (!filePath.toLowerCase().endsWith('.json')) process.exit(0);

  if (!isInsideAllowedSubtree(filePath, pluginRoot)) process.exit(0);

  // At this point: we're confident the file is a plugin-owned JSON artifact.
  // Any error below logs to stderr and still exits 0.
  try {
    const stat = safeStat(filePath);
    if (!stat || !stat.isFile()) process.exit(0);

    const raw = readFileSync(filePath, 'utf8');

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      // Bad JSON is the operator's problem to fix — validate-brief etc. will
      // flag it. The hook must NOT try to auto-repair.
      log(`skipping ${rel(filePath, pluginRoot)} — not valid JSON (${err.message})`);
      process.exit(0);
    }

    if (parsed && typeof parsed === 'object' && parsed['do-not-reformat'] === true) {
      log(`skipping ${rel(filePath, pluginRoot)} — opted out via "do-not-reformat": true`);
      process.exit(0);
    }

    const formatted = JSON.stringify(parsed, null, 2) + '\n';
    if (formatted === raw) {
      // Already canonical — nothing to do.
      process.exit(0);
    }

    writeFileSync(filePath, formatted, 'utf8');
    log(`normalized ${rel(filePath, pluginRoot)}`);
    process.exit(0);
  } catch (err) {
    log(`unexpected error on ${rel(filePath, pluginRoot)}: ${err.message}`);
    process.exit(0);
  }
}

function readPayload() {
  let raw = '';
  try {
    raw = readFileSync(0, 'utf8');
  } catch {
    return null;
  }
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    // Hook runner handed us something we can't parse. Not our job to fix.
    return null;
  }
}

function resolveFilePath(payload) {
  const input = payload && payload.tool_input;
  if (!input || typeof input !== 'object') return null;
  const candidate = input.file_path;
  if (typeof candidate !== 'string' || !candidate.length) return null;
  try {
    return resolve(candidate);
  } catch {
    return null;
  }
}

function isInsideAllowedSubtree(absFilePath, pluginRoot) {
  const absRoot = resolve(pluginRoot);
  const rel = relative(absRoot, absFilePath);
  if (!rel || rel.startsWith('..') || rel.startsWith(sep)) return false;

  const normalized = rel.split(sep).join('/');
  return ALLOWED_SUBTREES.some((sub) => {
    if (normalized === sub) return true;
    return normalized.startsWith(`${sub}/`);
  });
}

function safeStat(path) {
  try {
    return statSync(path);
  } catch {
    return null;
  }
}

function rel(absPath, pluginRoot) {
  try {
    return relative(resolve(pluginRoot), absPath) || absPath;
  } catch {
    return absPath;
  }
}

function log(message) {
  try {
    process.stderr.write(`${LOG_PREFIX} ${message}\n`);
  } catch {
    // stderr write errors are not recoverable and must not block the hook.
  }
}
