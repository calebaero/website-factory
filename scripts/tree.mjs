#!/usr/bin/env node
// Prints the plugin's file tree. Node built-ins only.
// Usage: node scripts/tree.mjs [--summary]

import { readdirSync, statSync } from 'node:fs';
import { resolve, join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const summary = process.argv.includes('--summary');

const IGNORE = new Set([
  'node_modules', '.git', '.DS_Store', 'dist', 'build', 'out',
  '.next', '.nuxt', '.turbo', '.cache', 'coverage', '.nyc_output',
  'tmp', 'scratch',
]);

let fileCount = 0;
let dirCount = 0;

function walk(dir, prefix = '', isRoot = true) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  entries = entries
    .filter((e) => !IGNORE.has(e.name))
    .sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  const lastIdx = entries.length - 1;
  entries.forEach((entry, idx) => {
    const isLast = idx === lastIdx;
    const connector = isLast ? '└── ' : '├── ';
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      dirCount++;
      if (!summary) console.log(prefix + connector + entry.name + '/');
      const nextPrefix = prefix + (isLast ? '    ' : '│   ');
      walk(fullPath, nextPrefix, false);
    } else {
      fileCount++;
      if (!summary) console.log(prefix + connector + entry.name);
    }
  });
}

if (!summary) {
  console.log(relative(process.cwd(), repoRoot) || '.');
}
walk(repoRoot);

if (summary) {
  console.log(`tree: ${dirCount} directories, ${fileCount} files`);
} else {
  console.log(`\n${dirCount} directories, ${fileCount} files`);
}
