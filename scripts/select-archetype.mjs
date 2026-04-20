#!/usr/bin/env node
// Picks a production archetype (brochure / editable_brochure / app_lite) from a site-brief.
// Applies selectionRules (ac-*) from config/archetypes.json and refusalRules (rr-*) from
// config/archetypes.json + forbiddenCombinations (fc-*) from config/stack-policies.json.
//
// Node built-ins only — no npm dependencies.
//
// Usage:
//   node scripts/select-archetype.mjs <path/to/brief.json> [--json] [--override <rule-id>]...
//
// Exit codes:
//   0 — picked cleanly (no blocks, or all blocks overridden)
//   1 — a block-severity refusal fired and was not overridden
//   2 — could not load input or configs

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

// ---------- args ----------

const args = process.argv.slice(2);
let briefPath = null;
let asJson = false;
const overrides = new Set();

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json') asJson = true;
  else if (a === '--override') {
    const id = args[++i];
    if (!id) die('--override requires a rule id');
    overrides.add(id);
  } else if (a === '--help' || a === '-h') { printHelp(); process.exit(0); }
  else if (a.startsWith('--')) die(`Unknown flag: ${a}`);
  else if (briefPath === null) briefPath = resolve(a);
  else die(`Unexpected positional arg: ${a}`);
}

if (!briefPath) { printHelp(); process.exit(2); }

function printHelp() {
  process.stdout.write('Usage: node scripts/select-archetype.mjs <path> [--json] [--override <rule-id>]\n');
}

function die(msg) {
  process.stderr.write(`select-archetype: ${msg}\n`);
  process.exit(2);
}

// ---------- load ----------

if (!existsSync(briefPath)) die(`Brief not found: ${briefPath}`);
const archetypesPath = resolve(repoRoot, 'config/archetypes.json');
const stackPoliciesPath = resolve(repoRoot, 'config/stack-policies.json');

let brief, archetypesConfig, stackPolicies;
try { brief = JSON.parse(readFileSync(briefPath, 'utf8')); }
catch (err) { die(`Brief is not valid JSON: ${err.message}`); }
try { archetypesConfig = JSON.parse(readFileSync(archetypesPath, 'utf8')); }
catch (err) { die(`config/archetypes.json not readable: ${err.message}`); }
try { stackPolicies = JSON.parse(readFileSync(stackPoliciesPath, 'utf8')); }
catch (err) { die(`config/stack-policies.json not readable: ${err.message}`); }

// ---------- selection tree (ac-001 … ac-020) ----------

const features = Array.isArray(brief.requiredFeatures) ? brief.requiredFeatures : [];
const ticketing = brief.ticketingNeeds || { enabled: false };
const listing = brief.listingNeeds || { enabled: false };
const cmsPref = brief.cmsPreference || 'none';
const contentSource = brief.contentSource || 'client-provided';
const dataComplexity = brief.dataComplexity || 'static';
const pagesCount = Array.isArray(brief.pagesRequired) ? brief.pagesRequired.length : 0;
const stackPref = brief.technologyStackPreference || 'no-preference';

const appLiteForcingFeatures = ['members-login', 'e-commerce', 'booking', 'donations'];
const feedListingSources = ['mls-idx', 'api', 'scraper'];
const ticketingServerModes = ['embed', 'api'];
const relationalComplexity = ['relational', 'user-generated'];

let archetype = null;
let triggeredRule = null;
let triggeredReason = null;

function rule(id) {
  return archetypesConfig.selectionRules.find((r) => r.id === id) || null;
}

// ac-001
const appLiteFeaturesMatched = features.filter((f) => appLiteForcingFeatures.includes(f));
if (!archetype && appLiteFeaturesMatched.length) {
  archetype = 'app_lite';
  triggeredRule = 'ac-001';
  triggeredReason = `requiredFeatures includes ${appLiteFeaturesMatched.join(', ')}`;
}
// ac-002
if (!archetype && listing.enabled === true && feedListingSources.includes(listing.source)) {
  archetype = 'app_lite';
  triggeredRule = 'ac-002';
  triggeredReason = `listingNeeds.source = ${listing.source}`;
}
// ac-003
if (!archetype && ticketing.enabled === true && ticketingServerModes.includes(ticketing.modelsLink)) {
  archetype = 'app_lite';
  triggeredRule = 'ac-003';
  triggeredReason = `ticketingNeeds.modelsLink = ${ticketing.modelsLink}`;
}
// ac-004
if (!archetype && relationalComplexity.includes(dataComplexity)) {
  archetype = 'app_lite';
  triggeredRule = 'ac-004';
  triggeredReason = `dataComplexity = ${dataComplexity}`;
}
// ac-010
if (!archetype && cmsPref !== 'none') {
  archetype = 'editable_brochure';
  triggeredRule = 'ac-010';
  triggeredReason = `cmsPreference = ${cmsPref}`;
}
// ac-011
if (!archetype && contentSource === 'client-provided' && pagesCount >= 10) {
  archetype = 'editable_brochure';
  triggeredRule = 'ac-011';
  triggeredReason = `contentSource = client-provided and pagesRequired.length = ${pagesCount} ≥ 10`;
}
// ac-012
if (!archetype && features.includes('events-calendar')) {
  archetype = 'editable_brochure';
  triggeredRule = 'ac-012';
  triggeredReason = `requiredFeatures includes events-calendar`;
}
// ac-020 (default)
if (!archetype) {
  archetype = 'brochure';
  triggeredRule = 'ac-020';
  triggeredReason = `default — no app_lite or editable_brochure trigger`;
}

// ---------- refusal rules from archetypes.json (rr-*) ----------

const refusals = []; // { id, severity, message, overridden, source }

// A refusal rule's `match` block fires if every clause passes.
// Clauses ending in `NotIn` fire when the brief value is OUTSIDE the listed set.
function evalRefusalMatch(rule) {
  const m = rule.match || {};
  if (m.archetype && m.archetype !== archetype) return false;
  if (Array.isArray(m.archetypeIn) && !m.archetypeIn.includes(archetype)) return false;
  if (Array.isArray(m.anyFeature) && !features.some((f) => m.anyFeature.includes(f))) return false;
  if (Array.isArray(m.cmsPreferenceNotIn) && m.cmsPreferenceNotIn.includes(cmsPref)) return false;
  if (Array.isArray(m.cmsProviderIn) && !m.cmsProviderIn.includes(cmsPref)) return false;
  if (Array.isArray(m.cmsProviderNotIn) && m.cmsProviderNotIn.includes(cmsPref)) return false;
  if (m.requiredDataComplexity && dataComplexity !== m.requiredDataComplexity) return false;
  if (Array.isArray(m.technologyStackPreferenceNotIn) && m.technologyStackPreferenceNotIn.includes(stackPref)) return false;
  return true;
}

for (const r of archetypesConfig.refusalRules || []) {
  if (evalRefusalMatch(r)) {
    refusals.push({
      id: r.id,
      severity: r.severity,
      message: r.message,
      overridden: overrides.has(r.id),
      source: 'config/archetypes.json',
    });
  }
}
for (const fc of stackPolicies.forbiddenCombinations || []) {
  if (evalRefusalMatch(fc)) {
    refusals.push({
      id: fc.id,
      severity: fc.severity,
      message: fc.message,
      overridden: overrides.has(fc.id),
      source: 'config/stack-policies.json',
    });
  }
}

// ---------- resolve policy (starter, stack) ----------

const archetypeProfile = archetypesConfig.archetypes[archetype] || {};
const stackPolicy = stackPolicies.policies[archetype] || {};
const starter = archetypeProfile.starter || null;

const stack = {
  framework: stackPolicy.framework || null,
  language: stackPolicy.language || null,
  styling: stackPolicy.styling || null,
  packageManager: stackPolicy.packageManager || null,
  nodeVersion: stackPolicy.nodeVersion || null,
};

// ---------- block decision ----------

const activeBlocks = refusals.filter((r) => r.severity === 'block' && !r.overridden);
const warnings = refusals.filter((r) => r.severity === 'warn');
const blocked = activeBlocks.length > 0;

// ---------- output ----------

const result = {
  path: relative(repoRoot, briefPath),
  archetype,
  rule: triggeredRule,
  ruleReason: triggeredReason,
  starter,
  stack,
  featuresMatchedForAppLite: appLiteFeaturesMatched,
  refusals,
  blocked,
  summary: {
    blocks: activeBlocks.length,
    warnings: warnings.length,
    overrides: Array.from(overrides),
  },
};

if (asJson) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} else {
  const out = [];
  out.push(`Brief:       ${result.path}`);
  out.push(`Archetype:   ${archetype}`);
  out.push(`Rule:        ${triggeredRule} — ${triggeredReason}`);
  out.push(`Starter:     ${starter || '(none)'}`);
  out.push(`Stack:       ${stack.framework || '?'} + ${stack.language || '?'} + ${stack.styling || '?'} (${stack.packageManager || '?'})`);
  out.push('');
  if (refusals.length) {
    out.push(`REFUSALS (${refusals.length}):`);
    for (const r of refusals) {
      const tag = r.overridden ? '[OVERRIDDEN]' : `[${r.severity.toUpperCase()}]`;
      out.push(`  - ${r.id} ${tag} — ${r.message}`);
    }
    out.push('');
  }
  out.push(`Result: ${blocked ? 'BLOCKED' : 'OK'} — ${activeBlocks.length} active blocks, ${warnings.length} warnings.`);
  process.stdout.write(out.join('\n') + '\n');
}

process.exit(blocked ? 1 : 0);
