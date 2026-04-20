---
name: deploy-preview
description: Prepare a QA-passing site for a preview deployment on Cloudflare Pages, Netlify, or Vercel. Picks the host from plan.hostingPlan.platform → brief.hostingPlatform → starter's hostingDefault. Writes the committable host-config file (vercel.json / netlify.toml / wrangler + _headers), the env schema (.env.preview.example), and security headers per security-baseline. Writes host-specific setup docs when credentials are missing. Never commits secrets, never pushes to production.
argument-hint: [site-dir]
disable-model-invocation: true
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(mkdir:*), Bash(ls:*), Bash(cat:*), Bash(pnpm -C:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/render-manifest.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/smoke-check.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check:*)
---

# deploy-preview

User-invocable: `/website-factory:deploy-preview [site-dir]`.

Puts a built + QA-checked site into a deployable state for a preview environment on one of three hosts:

- **Vercel** — default for every starter (`starter.json#hosting.default = "vercel"`).
- **Netlify** — allowed by all three starters.
- **Cloudflare Pages** — allowed by all three starters; requires `_headers` + `_redirects` files since Cloudflare Pages reads them at build time rather than a platform config.

The skill does not execute a deploy. It prepares the project so the user (or CI) can run `vercel --prebuilt`, `netlify deploy --build --alias preview`, or `wrangler pages deploy` against credentials **the user owns**. When credentials are missing, the skill writes a per-host setup document and leaves the marker in `needs-credentials` so `publish-site` and `run` know not to advance.

**Never commit secrets.** Committable outputs: host config files, `.env.preview.example`, setup docs. Non-committable: the user's `.env.preview.local`, deploy tokens, API keys.

**Never deploy to production.** Preview environments only. Pushing to production is [`../publish-site/SKILL.md`](../publish-site/SKILL.md)'s responsibility and requires an explicit human confirmation.

## Inputs

| Source | What |
| --- | --- |
| Argument | `[site-dir]` — path to a built + QA'd project. Optional; default to the most recently-updated project under the workspace root. |
| Marker | `<site-dir>/.website-factory-project.json` — archetype, workflow status, chosenStarter. |
| Artifacts | `site-manifest.json`, `design-tokens.json`, `qa-report.json`, `qa-report.md`, `fix-list.md`. |
| Plan | `sites/<slug>/site-plan.json` if present — `hostingPlan.platform`, `hostingPlan.envVars[]`, `security.csp`, `security.transport`. Authoritative when present. |
| Brief | `marker.briefPath` — `hostingPlatform`, `publishMode`, `integrations[]`. |
| Starter | `starters/<id>/starter.json` — `hosting.default`, `hosting.alsoSupported`, `envVars`, `staticOnly`, build/preview commands. |
| Reference skills | [`security-baseline`](../security-baseline/SKILL.md) — headers, CSP, secret handling. [`qa-standards`](../qa-standards/SKILL.md) — the gate that must have passed. |

## Outputs

Into `<site-dir>`:

| File | When | Purpose |
| --- | --- | --- |
| `vercel.json` | host = vercel | Build + preview config; headers; rewrites. Committed. |
| `netlify.toml` | host = netlify | Build + preview config; headers; redirects. Committed. |
| `wrangler.toml` | host = cloudflare (non-static backends only, e.g. sveltekit-business) | Pages Functions / adapter config. Committed. |
| `public/_headers` | host = cloudflare | Per-route headers (CSP, HSTS, XFO, permissions-policy). Committed. |
| `public/_redirects` | host = cloudflare | SPA fallback + redirects. Committed. |
| `.env.preview.example` | all hosts | Names + comments for every env var the preview requires. No values. Committed. |
| `notes/deploy-<host>-setup.md` | when credentials are missing | Step-by-step credential + binding doc for the chosen host. Committed. |
| `notes/deploy-summary.md` | always | One page: chosen host, command the user runs, env var list, security headers, known follow-ups. Committed. |
| Marker | always | `workflowStatus.deploy` → `"preview-ready"` / `"needs-credentials"` / `"blocked-qa"`. History entry appended. |

The skill never writes outside `<site-dir>`.

## Steps

### 1 — Load state and gate on QA

1. Resolve site-dir. Stop on missing marker.
2. Require `workflowStatus.build = "complete"`. If not, stop and point at `/website-factory:build-site`.
3. Require `workflowStatus.cms in { "complete", "skipped", "needs-credentials" }`. If `pending` or `failed`, stop and point at `/website-factory:add-cms`.
4. Read `qa-report.json`. Gate:
   - `summary.status = "pass"` → proceed.
   - `summary.status = "pass-with-warnings"` → proceed; surface the medium/low list in the report.
   - `summary.status = "fail"` → stop. Set `workflowStatus.deploy = "blocked-qa"`, append a history entry, point at `fix-list.md` + `/website-factory:qa-site` for re-run.
5. If `qa-report.json` is missing, stop. Run `/website-factory:qa-site <site-dir>` first.

### 2 — Pick the host

Resolution order:

1. `plan.hostingPlan.platform` if plan exists and platform is one of `vercel` / `netlify` / `cloudflare`.
2. `brief.hostingPlatform` if it is one of the three.
3. Agency-wide `userConfig.default_preview_platform` from `.claude-plugin/plugin.json` — lets the operator set an agency default once instead of per brief. One of `vercel` / `netlify` / `cloudflare` / `local`.
4. `starters/<chosenStarter>/starter.json#hosting.default` (always `vercel` today).
5. If no resolution lands in the supported set, stop and ask the user to pick one.

Cross-check the chosen host against `starter.json#hosting.alsoSupported`. If unsupported (e.g. someone picked a host the starter doesn't list), stop with a clear message and the supported set.

Record the pick in `notes/deploy-summary.md` and the marker (`deployHost`).

### 3 — Compose the security header set

From [`../security-baseline`](../security-baseline/SKILL.md) + `plan.security.csp` (if plan has one):

| Header | Value (plan defaults) |
| --- | --- |
| `Content-Security-Policy` | Per archetype table; expand from `plan.security.csp.*` directives (`default-src`, `script-src`, `connect-src`, `img-src`, `frame-src`, `style-src`). Always include `'self'` in `default-src`. Never `'unsafe-inline'` on scripts. |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` on preview (drop `preload` — not appropriate pre-launch). |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` — extend if a required feature needs one. |
| `X-Frame-Options` | `DENY` (omit if `frame-ancestors` directive is in CSP). |

Where `brief.integrations[]` adds hosts (analytics, Stripe.js, Sanity CDN, Supabase), extend the relevant directive and record the extension in `notes/deploy-summary.md` so it is auditable.

### 4 — Compute env var requirements

Merge three sources into a single `envVars[]` list with `{ name, scope: public|server, required: boolean, owner, notes }`:

- `starters/<chosenStarter>/starter.json#envVars.required` + `envVars.public` + `envVars.optional`.
- `plan.hostingPlan.envVars[]` if present.
- Deploy-time additions:
  - `PUBLIC_SITE_URL` — the preview URL. Required on every host; the user fills it after the first deploy (or ahead of time if a DNS alias is known).
  - `VERCEL_GIT_*` / `NETLIFY_*` / `CF_PAGES_*` — these are auto-injected by the host; do not list them.

Sort the result into three groups: `required-public`, `required-server`, `optional`. Write `.env.preview.example` in this order; include a short header:

```
# Preview environment variables — {{ projectSlug }}
# This file is committed. Real values live in .env.preview.local (git-ignored).
# Do not put secret values in this file.
```

Every variable in `.env.preview.example` has a one-line comment explaining what it controls.

### 5 — Write the host config file

Pick one based on host:

#### Vercel — `vercel.json`

Include:

- `buildCommand` — starter's `commands.build` (e.g. `pnpm build`).
- `devCommand`, `outputDirectory` — per starter (astro → `dist`; sveltekit → `.vercel/output`).
- `framework` — `"astro"` or `"sveltekit"`.
- `headers` — per-path rule that applies the security-header set above to every `/(.*)`.
- `redirects` — `/` to canonical host (skip until production).
- `env` **names only** — the public variables the build step needs exposed. Secrets stay in the Vercel dashboard.

Never write an explicit `regions` or `functions` config unless the starter's docs required one; stay aligned with the platform's defaults.

#### Netlify — `netlify.toml`

Include:

- `[build]` — `command = "pnpm build"`, `publish = "dist"` (or `build` for astro-*, `.netlify/output/publish` for sveltekit — per starter).
- `[[headers]]` — single block for `for = "/*"` applying the security-header set.
- `[[redirects]]` — SPA fallback **only** on static starters that need it; sveltekit has a runtime adapter and does not.
- `[context.deploy-preview]` + `[context.branch-deploy]` — environment name = `"preview"`.

Do not hardcode site IDs.

#### Cloudflare Pages — `public/_headers` + `public/_redirects` (+ `wrangler.toml` for sveltekit-business)

- `public/_headers`:

  ```
  /*
    Content-Security-Policy: <value>
    Strict-Transport-Security: max-age=63072000; includeSubDomains
    X-Content-Type-Options: nosniff
    Referrer-Policy: strict-origin-when-cross-origin
    Permissions-Policy: camera=(), microphone=(), geolocation=()
    X-Frame-Options: DENY
  ```

- `public/_redirects` (static starters): a single SPA fallback if the starter needs one. For astro-*, usually none (file-based routing emits real HTML).
- `wrangler.toml` (sveltekit-business only): the adapter config Cloudflare Pages Functions expects. Bind env-var **names** only; values are set in the Cloudflare dashboard.

### 6 — Determine credential state

For each `env` entry with `required: true`, check:

- Is there a local `.env.preview.local` in `<site-dir>` that declares the var? (`.env.preview.local` is git-ignored; the skill may `Read` it but never writes secrets.)
- Is the variable one the host injects automatically (`CF_PAGES_URL`, `VERCEL_URL`, `NETLIFY_URL`)? If so, mark as host-provided and skip.
- Otherwise, mark as missing.

If any required variable is missing, set `deploy status = "needs-credentials"`. Do not fail — write the host-specific setup doc and carry on.

### 7 — Write `notes/deploy-<host>-setup.md`

Use the appropriate template under [`./vercel-setup.md`](vercel-setup.md), [`./netlify-setup.md`](netlify-setup.md), or [`./cloudflare-setup.md`](cloudflare-setup.md). Fill the placeholders with project-specific values. The doc must cover:

- Link the project (connect the repo via the host dashboard / CLI).
- Framework preset + build command + output directory to confirm.
- Environment variable list (exactly the required + optional set) with guidance on which go to "Preview" vs "All" environments.
- Branch / alias strategy for preview (`preview` branch, or per-PR previews).
- Security-header verification — a one-liner `curl -I <preview-url> | grep -i content-security-policy` the user can run after first deploy.
- First-deploy command (`vercel --prebuilt`, `netlify deploy --build --alias preview`, `wrangler pages deploy`).

Write the doc even when credentials are present — the next engineer will want the runbook.

### 8 — Write `notes/deploy-summary.md`

One page, always:

```md
# Deploy summary — {{ projectSlug }}

**Host:** vercel | netlify | cloudflare
**Status:** preview-ready | needs-credentials | blocked-qa
**First deploy command:** <single one-liner>
**Preview URL:** {{ fill after first deploy }}

## Environment

<table: name, scope, required, source>

## Security headers applied

<table: header, value, source rule id>

## Open follow-ups

<bullet list of todos carried from QA/fix-list/deploy prep>
```

### 9 — Re-render artifacts

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>
${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>
```

Both should exit `0`. The render-manifest now reflects the new deploy-host metadata in `site-manifest.json`; smoke-check verifies nothing regressed.

### 10 — Update the marker

1. `workflowStatus.deploy` ← `"preview-ready"` if every required var has a source; else `"needs-credentials"`.
2. `deployHost` ← the chosen host.
3. `history[]` ← `{ at: ISO, event: "deploy-preview:<status>", by: "deploy-preview skill", notes: "host=<host> missing=<count>" }`.
4. `todo[]` — append one item per missing credential: `{ id: "deploy-env-<NAME>", phase: "deploy", category: "integration", summary: "Set <NAME> per notes/deploy-<host>-setup.md", blocking: true }`.
5. `updatedAt` ← now.

### 11 — Report

Print:

1. Host chosen and why (plan / brief / starter default).
2. Status: `preview-ready` or `needs-credentials` with the exact var list.
3. Files written (host config, `.env.preview.example`, `notes/…`).
4. One-line first-deploy command (from the host's setup doc).
5. Next step:
   - `preview-ready` → "Run `<deploy command>`; once live, verify the preview URL and run `/website-factory:publish-site <site-dir>` when the client has approved."
   - `needs-credentials` → "See `notes/deploy-<host>-setup.md`. After you bind the missing variables, re-run `/website-factory:deploy-preview <site-dir>` to confirm."
   - `blocked-qa` (from step 1) → "Run `/website-factory:qa-site <site-dir>` after fixing the findings in `fix-list.md`."

## Do-nots

- **Do not** deploy to production. Preview only.
- **Do not** write secret values into any committed file. `.env.preview.example` is names + comments only.
- **Do not** add `'unsafe-inline'` to `script-src`. Tailwind's preflight `'unsafe-inline'` on `style-src` is tolerated; note it in the summary.
- **Do not** touch the starter's `package.json` build scripts to match host defaults. Starter scripts are canonical.
- **Do not** install dependencies or run the build if `node_modules/` is absent. Preview prep is a config-and-docs pass.
- **Do not** touch `workflowStatus.build`, `cms`, or `qa`. Deploy only writes `workflowStatus.deploy`.
- **Do not** advance beyond `preview-ready` from this skill. Production is `/website-factory:publish-site`.
- **Do not** write a one-size-fits-all config. Each host gets its own file; copy-pasting YAML across hosts breaks the build.

## Templates and checklist

- [`vercel-setup.md`](vercel-setup.md) — per-host setup template (Vercel).
- [`netlify-setup.md`](netlify-setup.md) — per-host setup template (Netlify).
- [`cloudflare-setup.md`](cloudflare-setup.md) — per-host setup template (Cloudflare Pages).
- [`checklist.md`](checklist.md) — the pre-handoff gate.

## Related

- [`../qa-site/SKILL.md`](../qa-site/SKILL.md) — the gate this skill requires has passed.
- [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md) — header, CSP, secret handling rules.
- [`../publish-site/SKILL.md`](../publish-site/SKILL.md) — promote preview to production.
- [`../../starters/astro-brochure/starter.json`](../../starters/astro-brochure/starter.json), [`../../starters/astro-sanity/starter.json`](../../starters/astro-sanity/starter.json), [`../../starters/sveltekit-business/starter.json`](../../starters/sveltekit-business/starter.json) — per-starter hosting options and build commands.
