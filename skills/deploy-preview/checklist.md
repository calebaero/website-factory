# deploy-preview — pre-handoff checklist

Run before `workflowStatus.deploy` is written. Missing gates stay `needs-credentials` or `blocked-qa`.

## Upstream state

- [ ] `workflowStatus.build = "complete"`.
- [ ] `workflowStatus.cms in { "complete", "skipped", "needs-credentials" }`.
- [ ] `qa-report.json` exists and `summary.status != "fail"`. If `fail`, skill stops and records `workflowStatus.deploy = "blocked-qa"`.

## Host selection

- [ ] Host resolved from (in order) `plan.hostingPlan.platform` → `brief.hostingPlatform` → `userConfig.default_preview_platform` → starter default.
- [ ] Chosen host appears in `starter.json#hosting.alsoSupported` (or is the default).
- [ ] Host recorded in `marker.deployHost` and in `notes/deploy-summary.md`.

## Host config file

- [ ] Vercel branch: `vercel.json` written with build command, output dir, and a `headers` block covering the full security-header set.
- [ ] Netlify branch: `netlify.toml` written with `[build]` + `[[headers]]` (+ `[[redirects]]` only if SPA fallback is needed).
- [ ] Cloudflare branch: `public/_headers` written; `public/_redirects` written (may be empty); `wrangler.toml` written only for sveltekit-business.
- [ ] No `'unsafe-inline'` in `script-src`.
- [ ] CSP `default-src` includes `'self'`.

## Env schema

- [ ] `.env.preview.example` written with every required + optional variable. No values.
- [ ] Public vs. server scope clearly commented on each line.
- [ ] Host-injected variables (`VERCEL_URL`, `URL`, `CF_PAGES_URL`) are **not** listed.

## Credential state

- [ ] Each `required` variable has a source (committed `.env.preview.local` the user maintains, or host-injected).
- [ ] If any source is missing → `workflowStatus.deploy = "needs-credentials"` with one todo per missing var.
- [ ] If all sources present → `workflowStatus.deploy = "preview-ready"`.

## Setup docs

- [ ] `notes/deploy-<host>-setup.md` written from the matching template.
- [ ] `notes/deploy-summary.md` written with host, status, first-deploy command, env table, security-header table, open follow-ups.
- [ ] No secret values in any written file.

## Artifacts

- [ ] `${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>` exits `0`.
- [ ] `${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>` exits `0`.

## Marker

- [ ] `workflowStatus.deploy` = `preview-ready` / `needs-credentials` / `blocked-qa`.
- [ ] `history[]` appended with the status + host + missing count.
- [ ] `todo[]` — one entry per missing credential (blocking: true).
- [ ] `updatedAt` now.

## Next-step line

- [ ] Exactly one next-step sentence printed:
  - `preview-ready` → first-deploy command.
  - `needs-credentials` → pointer to `notes/deploy-<host>-setup.md`.
  - `blocked-qa` → pointer back to `/website-factory:qa-site`.
