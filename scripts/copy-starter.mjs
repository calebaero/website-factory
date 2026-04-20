#!/usr/bin/env node
// Copies a starter kit from starters/<starter-id>/ into a target project
// directory. Safe to re-run (existing files are preserved unless --force).
//
// This script is one stage of the create-site pipeline. It can be invoked on
// its own: it does not read the brief or produce the marker file — the
// orchestrator or the caller does that.
//
// Usage:
//   node scripts/copy-starter.mjs --starter <id> --dest <project-dir> [--force] [--json]
//
// Exit codes:
//   0 — copy succeeded (or was a no-op because dest already matches)
//   1 — refused (dest exists with different contents and --force not set)
//   2 — load error (starter not found, unreadable inputs)

import { existsSync, readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import {
  parseArgs, die, repoRootFromScript, readStarterManifest,
  copyDir, ensureDir,
} from './lib/wf-common.mjs';

const repoRoot = repoRootFromScript(import.meta.url);

let args;
try {
  args = parseArgs(process.argv.slice(2), {
    flags: ['--force', '--json'],
    values: ['--starter', '--dest'],
  });
} catch (err) {
  die('copy-starter', err.message);
}

if (args.flags.help || !args.values.starter || !args.values.dest) {
  process.stdout.write(
    'Usage: node scripts/copy-starter.mjs --starter <id> --dest <project-dir> [--force] [--json]\n'
  );
  process.exit(args.flags.help ? 0 : 2);
}

const starterId = args.values.starter;
const dest = resolve(args.values.dest);
const force = Boolean(args.flags.force);
const asJson = Boolean(args.flags.json);

// ---------- load the starter manifest ----------

let starterDir, manifest;
try {
  const s = readStarterManifest(repoRoot, starterId);
  starterDir = s.starterDir;
  manifest = s.manifest;
} catch (err) {
  die('copy-starter', err.message);
}

// ---------- plan the copy ----------

// Refuse if dest already has a non-empty project that is NOT ours.
// A previous copy that left a marker or a starter.json is fine — we re-enter.
const destHasStarterJson = existsSync(resolve(dest, 'starter.json'));
const destHasMarker = existsSync(resolve(dest, '.website-factory-project.json'));
const destHasFiles = existsSync(dest) && !destIsEmpty(dest);

if (destHasFiles && !destHasStarterJson && !destHasMarker && !force) {
  const rel = relative(process.cwd(), dest) || dest;
  const msg = `Destination "${rel}" is not empty and has no website-factory marker. Refusing to write. Pass --force to overlay.`;
  die('copy-starter', msg, 1);
}

ensureDir(dest);

// ---------- copy ----------

const result = copyDir(starterDir, dest, {
  force,
  exclude: (name /*, kind */) => {
    // Skip dev cache artifacts that shouldn't exist in the plugin's starter
    // but occasionally do (e.g. when the plugin author ran `pnpm dev`).
    if (name === '.env') return true; // never carry secrets, even if somehow present
    return false;
  },
});

// ---------- output ----------

const summary = {
  starter: starterId,
  source: relative(repoRoot, starterDir),
  dest: relative(process.cwd(), dest) || dest,
  filesCopied: result.files,
  directoriesVisited: result.dirs,
  force,
  manifest: {
    id: manifest.id,
    displayName: manifest.displayName,
    archetype: manifest.archetype,
    version: manifest.version,
    stack: manifest.stack,
  },
};

if (asJson) {
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
} else {
  const out = [];
  out.push(`Starter:   ${manifest.displayName} (${starterId})`);
  out.push(`Archetype: ${manifest.archetype}`);
  out.push(`Source:    ${summary.source}`);
  out.push(`Dest:      ${summary.dest}`);
  out.push(`Copied:    ${result.files} files across ${result.dirs} directories${result.files === 0 ? ' (no-op; dest already populated)' : ''}${force ? ' [forced overwrite]' : ''}`);
  process.stdout.write(out.join('\n') + '\n');
}

process.exit(0);

// ---------- helpers ----------

function destIsEmpty(dir) {
  try {
    return readdirSync(dir).length === 0;
  } catch {
    return true;
  }
}
