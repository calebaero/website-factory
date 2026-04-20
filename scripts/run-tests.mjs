#!/usr/bin/env node
// Runs all *.test.mjs files under tests/ using the built-in node:test runner.
// Node built-ins only.

import { readdirSync, statSync, existsSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { run } from 'node:test';
import { spec } from 'node:test/reporters';

const __dirname = dirname(fileURLToPath(import.meta.url));
const testsDir = resolve(__dirname, '..', 'tests');

if (!existsSync(testsDir)) {
  console.log('No tests/ directory — skipping.');
  process.exit(0);
}

function findTestFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...findTestFiles(full));
    } else if (entry.isFile() && /\.test\.mjs$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = findTestFiles(testsDir);

if (files.length === 0) {
  console.log('No *.test.mjs files found in tests/ — nothing to run.');
  process.exit(0);
}

let failed = 0;
const stream = run({ files, concurrency: true });
stream.on('test:fail', () => { failed++; });
stream.compose(spec).pipe(process.stdout);
stream.on('end', () => {
  process.exit(failed > 0 ? 1 : 0);
});
