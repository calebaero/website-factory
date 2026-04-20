# QA Report — {{ projectSlug }}

**Status:** {{ summary.status }}
**Archetype:** {{ archetype }}
**Starter:** {{ chosenStarter }}
**Run at:** {{ runAt }}

## Summary

| Severity | Count |
| --- | --- |
| Critical | {{ summary.criticalCount }} |
| High | {{ summary.highCount }} |
| Medium | {{ summary.mediumCount }} |
| Low | {{ summary.lowCount }} |

Decision: `pass` when all counts are zero. `pass-with-warnings` when only medium/low are non-zero. `fail` when any critical, or any un-overridden high.

## Mechanical checks

| Check | Result | Rule | Note |
| --- | --- | --- | --- |
| Smoke check (`wf-smoke-check`) | {{ PASS / WARN / FAIL }} | qa-smoke-* | {{ one-liner }} |
| Token sweep (REPLACE_WITH / TODO / TBD / lorem ipsum) | {{ … }} | qa-content-placeholder-check | {{ counts }} |
| Secret sweep | {{ … }} | qa-secret-exposed | {{ hits }} |
| `.gitignore` audit | {{ … }} | qa-gitignore-secrets | {{ missing entries }} |
| `pnpm check` | {{ … / SKIPPED }} | qa-tsc-error, qa-lint-error | {{ output tail }} |
| `pnpm build` | {{ … / SKIPPED }} | qa-build-error | {{ output tail }} |
| `pnpm audit --prod` | {{ … / SKIPPED }} | qa-dep-audit | {{ advisory count }} |

`SKIPPED` rows tell the reader this gate did not run — note the reason (usually `node_modules/` absent).

## Findings

### Critical

<!-- Enumerate every finding at severity=critical. One paragraph each. -->

- **{{ finding.id }}** — `{{ finding.rule }}` — {{ finding.route }} — {{ finding.message }}
  Category: {{ finding.category }}. Suggestion: {{ finding.suggestion }}

### High

<!-- severity=high -->

- **{{ finding.id }}** — `{{ finding.rule }}` — {{ finding.route }} — {{ finding.message }}
  Category: {{ finding.category }}. Suggestion: {{ finding.suggestion }}
  Overridden: {{ yes/no; if yes, cite the overrides[] entry }}

### Medium

<!-- severity=medium -->

- **{{ finding.id }}** — `{{ finding.rule }}` — {{ finding.route }} — {{ finding.message }}
  Suggestion: {{ finding.suggestion }}

### Low

<!-- severity=low -->

- **{{ finding.id }}** — `{{ finding.rule }}` — {{ finding.route }} — {{ finding.message }}

## Coverage and skips

<!-- Every mechanical check that was skipped, with why. Missing this section is itself a finding. -->

- {{ check }} — skipped because {{ reason }}. Coverage impact: {{ what this didn't verify }}.

## Overrides carried forward

<!-- List any qa-report.overrides[] entries inherited from a previous run. None is fine. -->

- {{ override.findingId }} — reason: {{ override.reason }} — approved by {{ override.approvedBy }} at {{ override.approvedAt }}.

## Next step

<!-- Exactly one of: -->

- `fail` → Fix the critical/high findings. Run `/website-factory:build-site <site-dir>` (or `/website-factory:add-cms <site-dir>` when CMS/infra is implicated). Re-run `/website-factory:qa-site`.
- `pass-with-warnings` → Review `fix-list.md`. Proceed to `/website-factory:deploy-preview <site-dir>` when acceptable.
- `pass` → `/website-factory:deploy-preview <site-dir>`.
