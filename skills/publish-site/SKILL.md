---
name: publish-site
description: Promote a preview-ready site to its production environment. Refuses to publish unless QA passed, deploy is preview-ready, the operator has verified the preview URL, and an explicit confirmation phrase is typed. Flips DNS / production-branch settings and re-checks security headers. Writes notes/publish-summary.md and the final marker update. Never bypasses QA or credential gates.
argument-hint: [site-dir]
disable-model-invocation: true
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(mkdir:*), Bash(ls:*), Bash(cat:*), Bash(curl -I:*), Bash(curl -sI:*), Bash(pnpm -C:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/render-manifest.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/smoke-check.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check:*)
---

# publish-site

User-invocable: `/website-factory:publish-site [site-dir]`.

Final phase of the pipeline. Takes a project whose preview is verified and flips it to its production environment. The skill never runs `vercel --prod` / `netlify deploy --prod` / `wrangler pages deploy --branch=production` itself — those commands hit shared infrastructure and must be executed by the human operator against credentials they own. The skill **prepares and gates**; the human **presses the button**.

Publishing a site is irreversible in practice (caches propagate; links get indexed; clients start sending people there). So the skill refuses to advance unless every upstream gate has passed and the operator has explicitly confirmed in-conversation.

**Never bypass QA.** A failing `qa-report.json` stops publish, always.

**Never fabricate a deploy.** The skill does not execute production deploy commands. It writes the runbook the operator follows and the post-publish verification script they run.

**Never commit secrets.** Same secret-handling contract as [`deploy-preview`](../deploy-preview/SKILL.md).

## Inputs

| Source | What |
| --- | --- |
| Argument | `[site-dir]` — path to a preview-ready project. Optional; default to the most recently-updated project under the workspace root. |
| Marker | `<site-dir>/.website-factory-project.json` — archetype, workflow status, deployHost, todos, history. |
| Artifacts | `site-manifest.json`, `qa-report.json`, `qa-report.md`, `fix-list.md`, `notes/deploy-summary.md`, `notes/deploy-<host>-setup.md`. |
| Plan | `sites/<slug>/site-plan.json` if present — `launchPlan`, `dnsPlan`, `rollbackPlan`, `hostingPlan.productionUrl`. Authoritative when present. |
| Brief | `marker.briefPath` — `publishMode`, `productionDomain`, `launchWindow`, `clientContacts`. |
| User confirmation | The operator must type a literal confirmation phrase in-conversation (see step 6). Without it the skill stops with `workflowStatus.publish = "awaiting-confirmation"`. |
| Reference skills | [`security-baseline`](../security-baseline/SKILL.md) — production header + secret rules. [`qa-standards`](../qa-standards/SKILL.md) — the gate already passed. |

## Outputs

Into `<site-dir>`:

| File | When | Purpose |
| --- | --- | --- |
| `notes/publish-runbook.md` | Always (overwritten each invocation) | Ordered, host-specific steps the operator follows to flip production: the exact command, the DNS record to add, the header-verification curl, the rollback trigger. |
| `notes/publish-summary.md` | After confirmation + execution | Final record: production URL, date/time of cut-over, who approved, post-publish header-check transcript, open follow-ups, rollback pointer. |
| `notes/publish-checklist.md` | Always | Checkbox file the operator ticks through during cut-over. |
| Marker | Always | `workflowStatus.publish` → `"ready-to-publish"` / `"awaiting-confirmation"` / `"published"` / `"blocked-*"`. History entry appended. `productionUrl` set when published. |

The skill never writes outside `<site-dir>` and never touches `.env.*.local`.

## Steps

### 1 — Load state and run the hard gates

1. Resolve `<site-dir>`. Stop on missing marker.
2. Require `workflowStatus.build = "complete"`. Else stop → `/website-factory:build-site`.
3. Require `workflowStatus.cms in { "complete", "skipped" }`. `"needs-credentials"` blocks publish (production cannot ship with missing CMS credentials). Stop and point at `/website-factory:add-cms`.
4. Require `workflowStatus.qa = "pass"` or `"pass-with-warnings"`. Any other state → stop. Set `workflowStatus.publish = "blocked-qa"` and point at `qa-report.md` + `fix-list.md`.
5. Require `workflowStatus.deploy = "preview-ready"`. `"needs-credentials"` or `"blocked-qa"` → stop. Set `workflowStatus.publish = "blocked-deploy"` and point at `notes/deploy-<host>-setup.md` + `/website-factory:deploy-preview`.
6. Re-read `qa-report.json`. If `summary.status = "fail"` or any `critical` finding is un-resolved, stop even if the marker disagrees — the marker can be stale. Rewrite `workflowStatus.qa` to match the report and block.
7. Re-run `${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>`. Must exit `0`. Any non-zero → stop → `workflowStatus.publish = "blocked-smoke"`.
8. Read `marker.history[]` for the most recent `deploy-preview:preview-ready` event. If absent → stop; preview was never confirmed. If present but older than 14 days and `plan.launchPlan.re-verify-window-days` is set, warn and require the operator to re-run deploy-preview.

If any gate fails, write nothing to `notes/publish-*` and leave prior summaries intact. Print the exact failing gate and the skill that resolves it.

### 2 — Confirm preview was actually verified

The operator must have run the preview deploy and seen it work. The skill can't verify the preview itself, so it confronts the operator with an explicit check before proceeding.

1. Read `notes/deploy-summary.md`. Extract the **Preview URL** line.
2. If the field is a placeholder (`{{ fill after first deploy }}`, empty, or `TODO`) → stop. Set `workflowStatus.publish = "blocked-preview-unverified"`. Print:
   > Preview URL is unfilled in `notes/deploy-summary.md`. Run the preview deploy first, paste the URL into the summary, then re-run publish-site.
3. If the URL is filled, attempt a header check:
   ```bash
   curl -sI <preview-url> | grep -iE 'content-security-policy|strict-transport|x-content-type|x-frame'
   ```
   If the curl returns non-200 or the required headers are missing, record it as `finding` in the runbook and hold publish. If the operator is offline or the host is behind auth, allow the check to be skipped with a note — but the operator must type the confirmation phrase in step 6, which acknowledges this.

### 3 — Pull launch plan

From the plan (`launchPlan`) and brief (`productionDomain`, `publishMode`, `launchWindow`), compose:

| Field | Value |
| --- | --- |
| `productionHost` | Same as `deployHost` from preview unless plan says otherwise. Changing hosts at publish is not supported from this skill — it would invalidate the preview runbook. Stop with a clear message. |
| `productionUrl` | `plan.hostingPlan.productionUrl` → `brief.productionDomain` → `null`. `null` is allowed only when `publishMode = "host-subdomain"` (e.g. ship on `<slug>.vercel.app`); otherwise the DNS section below becomes blocking. |
| `publishMode` | `"custom-domain"` / `"host-subdomain"` / `"subpath"` (starter-supported only). |
| `rollbackPlan` | `plan.launchPlan.rollback` → default: "Promote previous production deploy via host dashboard". |
| `clientApprover` | `plan.launchPlan.approver` → `brief.clientContacts.primary.name + email`. Required — no anonymous cut-overs. |

### 4 — Re-compose the production security header set

Derive from [`security-baseline`](../security-baseline/SKILL.md) + `plan.security.csp` as in deploy-preview, with these production deltas:

- `Strict-Transport-Security` — include `preload` only if the plan explicitly enables it **and** the domain is ready for preload-list submission (confirmed in-conversation). Otherwise `max-age=63072000; includeSubDomains` only.
- `Content-Security-Policy` — tighten any `report-only` variants to enforce, unless the plan explicitly chose report-only for launch.
- `Permissions-Policy` — no additions; prefer the same restrictive default as preview.

Record the final header set in `notes/publish-runbook.md`. If the set differs from `notes/deploy-summary.md` (the preview set), call out every delta explicitly — unexpected differences at publish time cause real breakage.

### 5 — Write `notes/publish-runbook.md`

Ordered, host-specific. One file, ~1–2 pages. Sections:

1. **Pre-flight** (matches `notes/publish-checklist.md`; see step 7).
2. **DNS** — the exact records the operator adds at their registrar.
   - `custom-domain` on Vercel: `A` `76.76.21.21` (Vercel anycast) or `CNAME` to `cname.vercel-dns.com`. Also `TXT` for domain verification (Vercel prints this).
   - Netlify: `A` to Netlify load balancer or `CNAME` to `<site>.netlify.app`.
   - Cloudflare Pages: `CNAME` to `<project>.pages.dev`, or (preferred) attach as a Cloudflare-zone custom domain via the dashboard.
   - `host-subdomain`: skip.
3. **Environment variables (production)** — pull the `required-server` + `required-public` list from `.env.preview.example` and restate it with a `Production` scope column. For every variable, list **where the value comes from** (preview `.env.preview.local`, vault URL, third-party dashboard). Values stay out of the file.
4. **Host-specific promote command** — the single command the operator runs after DNS is live:
   - Vercel: "Dashboard → Deployments → pick the preview-ready deploy → `⋯` → Promote to Production". CLI fallback: `pnpm dlx vercel promote <deployment-url>`.
   - Netlify: "Site settings → Build & deploy → Production branch → set to `production` → push a release commit". CLI fallback: `pnpm dlx netlify deploy --build --prod`.
   - Cloudflare Pages: "Dashboard → Deployments → pick the preview deploy → Promote → Production" **or** `pnpm dlx wrangler pages deploy <outputDir> --project-name=<slug> --branch=production`.
5. **Post-cut-over verification** — copy-pasteable commands:
   - `curl -I https://<production-url>` → expect `200` and every header from step 4.
   - `curl -sL https://<production-url>/sitemap.xml | head` (when starter emits one).
   - `curl -sL https://<production-url>/robots.txt` → expect no `Disallow: /`.
   - For `app_lite`: hit one public `/api/*` route and one authenticated route (expect `200` / `401` as appropriate).
6. **Rollback** — the exact click-path and command to revert within 60 seconds. Copied straight from the host's setup doc under `## 9. Rollback`.
7. **Contacts** — `clientApprover`, on-call channel, host-account owner. Pulled from brief + plan.

### 6 — Explicit confirmation phrase

Publish is destructive in the sense that rolling back, though possible, is visible to end-users. So the skill refuses to proceed without a clear affirmative.

1. Print the plan: host, production URL (or subdomain placeholder), the exact promote command, and the approver name. Show the filled `notes/publish-runbook.md` path.
2. Ask the operator to confirm **both** of the following:
   - They have reviewed `notes/publish-runbook.md` end-to-end.
   - They want the skill to mark the workflow as `published` **after** they execute the promote command.
3. Accept only an exact phrase typed in-conversation. The phrase is:

   ```
   publish <projectSlug> to production
   ```

   where `<projectSlug>` is `marker.projectSlug` (so the operator cannot confuse two sites in one session). Any other response → set `workflowStatus.publish = "awaiting-confirmation"` and stop. Do not accept `"yes"`, `"confirm"`, `"go"`, or similar.

   If the plan's `publishMode = "host-subdomain"` (not a real custom domain), require a second line: `I understand this ships on <subdomain>`.

4. On match, proceed to step 7. On mismatch, print the expected phrase verbatim and exit with `workflowStatus.publish = "awaiting-confirmation"`. Never guess.

### 7 — Write `notes/publish-checklist.md`

A tick-through file the operator uses during cut-over. Every row is an explicit yes/no:

```md
# Publish checklist — {{ projectSlug }}

## Pre-flight (must all be yes before step 4)

- [ ] `qa-report.json.summary.status` is `pass` or `pass-with-warnings`.
- [ ] `workflowStatus.deploy` is `preview-ready`.
- [ ] Preview URL in `notes/deploy-summary.md` is filled + reachable.
- [ ] Preview headers verified via `curl -I`.
- [ ] Client approval recorded — {{ approver name + channel }}.
- [ ] `.env.preview.local` values re-checked for production scope.
- [ ] Rollback path rehearsed (know the click-path under 60s).

## DNS

- [ ] Record `{{ type }}` `{{ host }}` → `{{ target }}` added at registrar.
- [ ] Domain verified on host (TXT verified / Pages CNAME verified / Netlify SSL issued).
- [ ] `dig +short {{ productionUrl }}` resolves to the expected host.

## Promote

- [ ] Promote command executed: `{{ command }}`.
- [ ] `curl -I https://{{ productionUrl }}` returns `200`.
- [ ] All required headers present (CSP, HSTS, XCTO, XFO, Referrer-Policy, Permissions-Policy).
- [ ] Production sitemap / robots sane (when starter emits them).
- [ ] Analytics domain updated (if analytics is wired).

## Post-cut-over

- [ ] Announce cut-over in {{ channel }}.
- [ ] Update `notes/publish-summary.md` with the timestamp and verified URL.
- [ ] Hand off monitoring access to {{ approver }}.
```

### 8 — Record the cut-over

After the operator types the confirmation phrase (step 6) and confirms they have executed the promote command, the skill:

1. Optionally re-runs `curl -I <productionUrl>` to verify headers (only if the URL is known and not behind auth). Record the response verbatim in `notes/publish-summary.md`.
2. Writes `notes/publish-summary.md`:
   ```md
   # Publish summary — {{ projectSlug }}

   **Production URL:** {{ productionUrl | host-subdomain placeholder }}
   **Host:** {{ productionHost }}
   **Cut-over at:** {{ ISO timestamp }}
   **Approved by:** {{ clientApprover }}
   **Confirmation phrase:** received at {{ ISO timestamp }} in conversation.

   ## Header check

   ```

   <curl -I output>

   ```

   ## Open follow-ups

   <bullet list — usually the non-blocking medium/low QA items still on fix-list.md>

   ## Rollback

   {{ one-line rollback trigger, verbatim from runbook §6 }}

   ## Monitoring

   {{ dashboards / channels from runbook §7 }}
   ```
3. Appends `{ id: "publish-<timestamp>", phase: "publish", category: "launch", summary: "Published to <productionUrl>", blocking: false, resolvedAt: now }` to `marker.history[]`.

### 9 — Re-render artifacts and set the final marker

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>
${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>
```

Both should exit `0`.

Marker updates:

- `workflowStatus.publish` ← `"published"`.
- `productionUrl` ← the URL (or the host-subdomain placeholder if `publishMode = "host-subdomain"`).
- `publishedAt` ← ISO timestamp.
- `publishedBy` ← `{ approver: "<name>", via: "publish-site skill" }`.
- `todo[]` — clear any `blocking: true` entries now satisfied; leave non-blocking follow-ups intact so `run` can report them.
- `history[]` — append the publish event.
- `updatedAt` ← now.

### 10 — Report

Print:

1. `workflowStatus.publish = "published"`.
2. Production URL.
3. Header-check result (pass / partial / skipped).
4. Any remaining non-blocking follow-ups (from `fix-list.md` + deploy todos).
5. One-line next step: "Run `/website-factory:run <site-dir>` to re-verify, or hand off — see `notes/publish-summary.md`."

## Refusal rules

| Rule | When | What the skill does |
| --- | --- | --- |
| `rr-publish-qa-fail` | `qa-report.json.summary.status = "fail"` or any unresolved `critical` finding | Stop. Set `workflowStatus.publish = "blocked-qa"`. Point at `fix-list.md`. Never prompt for confirmation. |
| `rr-publish-deploy-incomplete` | `workflowStatus.deploy != "preview-ready"` | Stop. Set `workflowStatus.publish = "blocked-deploy"`. Point at `notes/deploy-<host>-setup.md`. |
| `rr-publish-cms-missing-creds` | `workflowStatus.cms = "needs-credentials"` | Stop. Production cannot ship with unresolved CMS credentials. |
| `rr-publish-preview-unverified` | Preview URL blank in `notes/deploy-summary.md` | Stop. Set `workflowStatus.publish = "blocked-preview-unverified"`. |
| `rr-publish-no-approver` | `clientApprover` cannot be resolved from plan or brief | Stop. Ask the operator to supply an approver name + contact; record it in the plan or brief before re-running. |
| `rr-publish-bad-confirmation` | Operator typed anything other than the exact confirmation phrase | Set `workflowStatus.publish = "awaiting-confirmation"`. Print the required phrase verbatim. Do not retry automatically. |
| `rr-publish-smoke-fail` | `wf-smoke-check` returns non-zero after a fresh render-manifest | Stop. Set `workflowStatus.publish = "blocked-smoke"`. Point at the smoke-check output. |
| `rr-publish-host-swap` | `plan.hostingPlan.platform` differs from `marker.deployHost` | Stop. Host changes between preview and publish invalidate the preview runbook. Re-run `/website-factory:deploy-preview` on the intended host first. |
| `rr-publish-stale-preview` | Most recent `deploy-preview:preview-ready` history event older than 14 days and plan requires re-verify | Stop. Set `workflowStatus.publish = "blocked-stale-preview"`. |

Every refusal writes a `history[]` entry with the rule id, sets the marker, and prints a one-line remediation pointer. Refusals are idempotent — re-running the skill without fixing the condition returns the same refusal.

## Do-nots

- **Do not** execute `vercel --prod` / `netlify deploy --prod` / `wrangler pages deploy --branch=production` from this skill. The operator runs those.
- **Do not** modify DNS records. The runbook tells the operator what to add.
- **Do not** accept fuzzy confirmations (`"yes"`, `"go"`, `"ship it"`). Only the exact phrase.
- **Do not** skip the QA re-read in step 1. The marker can be stale; `qa-report.json` is the truth.
- **Do not** write production secret values into any committed file.
- **Do not** email / Slack / page the approver from this skill. Communication belongs to the human.
- **Do not** change archetype, chosenStarter, or deployHost at publish time.
- **Do not** silently overwrite `notes/publish-summary.md` before confirmation — the prior summary may be the record from a previous launch.

## Templates and checklist

- [`checklist.md`](checklist.md) — the pre-handoff gate this skill enforces before touching the marker.
- [`publish-runbook.template.md`](publish-runbook.template.md) — source for `notes/publish-runbook.md`.
- [`publish-summary.template.md`](publish-summary.template.md) — source for `notes/publish-summary.md`.

## Related

- [`../deploy-preview/SKILL.md`](../deploy-preview/SKILL.md) — the gate this skill requires is `preview-ready`.
- [`../qa-site/SKILL.md`](../qa-site/SKILL.md) — the other gate; `pass` or `pass-with-warnings` only.
- [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md) — header + secret rules for production.
- [`../../docs/plugin-components.md`](../../docs/plugin-components.md) — where publish fits in the pipeline.
