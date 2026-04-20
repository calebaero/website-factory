# publish-site — pre-handoff checklist

Run before `workflowStatus.publish` is written. Missing gates stay `blocked-*` or `awaiting-confirmation`. Every item here maps to a refusal rule in [`SKILL.md`](SKILL.md).

## Upstream state

- [ ] `workflowStatus.build = "complete"`.
- [ ] `workflowStatus.cms in { "complete", "skipped" }`. `"needs-credentials"` blocks — production cannot ship with missing CMS keys.
- [ ] `workflowStatus.qa in { "pass", "pass-with-warnings" }`. Re-read `qa-report.json` — trust the report over a stale marker.
- [ ] `workflowStatus.deploy = "preview-ready"`.
- [ ] No unresolved `critical` findings in `qa-report.json.findings[]`.
- [ ] No `blocking: true` entries remain in `marker.todo[]` that are tied to QA or deploy phases.

## Preview verification

- [ ] `notes/deploy-summary.md` → **Preview URL** is filled (not `{{ fill after first deploy }}`, not empty, not `TODO`).
- [ ] `curl -I <preview-url>` returns `200` (or `301`/`302` to the same host).
- [ ] Required security headers present on preview:
  - [ ] `Content-Security-Policy`
  - [ ] `Strict-Transport-Security`
  - [ ] `X-Content-Type-Options: nosniff`
  - [ ] `Referrer-Policy: strict-origin-when-cross-origin`
  - [ ] `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - [ ] `X-Frame-Options: DENY` (or `frame-ancestors` present in CSP)
- [ ] Most recent `deploy-preview:preview-ready` history entry is within `plan.launchPlan.re-verify-window-days` (default: 14).

## Launch plan

- [ ] `productionHost` resolves — and equals `marker.deployHost`. Host swap at publish is not supported.
- [ ] `publishMode` is one of `custom-domain` / `host-subdomain` / `subpath` and matches starter support.
- [ ] `productionUrl` resolved when `publishMode = "custom-domain"`. Placeholder allowed for `host-subdomain` only.
- [ ] `clientApprover` resolved from `plan.launchPlan.approver` or `brief.clientContacts.primary`. No anonymous cut-overs.
- [ ] `rollbackPlan` captured (default: "Promote previous production deploy via host dashboard").

## Production header set

- [ ] Header set composed from security-baseline + `plan.security.csp` overrides.
- [ ] Every delta from the preview header set is explicitly listed in `notes/publish-runbook.md`.
- [ ] No `'unsafe-inline'` in `script-src`.
- [ ] HSTS `preload` only when plan explicitly enables it.
- [ ] CSP tightened from `report-only` to enforce unless plan chose report-only for launch.

## Runbook + checklist artifacts

- [ ] `notes/publish-runbook.md` written with: pre-flight, DNS records, production env var table, promote command, post-cut-over verification, rollback, contacts.
- [ ] `notes/publish-checklist.md` written — every row is yes/no, ready for the operator to tick through.
- [ ] No secret values in any committed file (`.env.preview.example` stays the schema; secrets live in the host dashboard or `.env.*.local`).

## Confirmation

- [ ] Operator has typed the exact phrase: `publish <projectSlug> to production`.
- [ ] For `host-subdomain` mode: operator has also typed `I understand this ships on <subdomain>`.
- [ ] Any response other than the exact phrase → `workflowStatus.publish = "awaiting-confirmation"`, skill stops.

## Post-promote (only after operator runs the command)

- [ ] Smoke check: `${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>` exits `0`.
- [ ] Manifest re-rendered: `${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>` exits `0`.
- [ ] `curl -I https://<productionUrl>` returns `200` and required headers (when URL is known + reachable).
- [ ] `notes/publish-summary.md` written with: production URL, cut-over timestamp, approver, curl transcript, rollback pointer.

## Marker

- [ ] `workflowStatus.publish` ∈ `{ ready-to-publish, awaiting-confirmation, published, blocked-qa, blocked-deploy, blocked-preview-unverified, blocked-smoke, blocked-stale-preview, blocked-host-swap }`.
- [ ] `productionUrl` set when `published`.
- [ ] `publishedAt` + `publishedBy.approver` set when `published`.
- [ ] `history[]` appended with the publish event and the rule id on refusals.
- [ ] `todo[]` — blocking entries cleared, non-blocking follow-ups retained.
- [ ] `updatedAt` now.

## Next-step line

Exactly one next-step sentence printed:

- `published` → "Run `/website-factory:run <site-dir>` to re-verify, or hand off — see `notes/publish-summary.md`."
- `awaiting-confirmation` → "Type the confirmation phrase exactly: `publish <projectSlug> to production`."
- `blocked-qa` → "Fix findings in `fix-list.md`, then re-run `/website-factory:qa-site <site-dir>`."
- `blocked-deploy` → "Complete preview setup — see `notes/deploy-<host>-setup.md`, then re-run `/website-factory:deploy-preview <site-dir>`."
- `blocked-preview-unverified` → "Paste the preview URL into `notes/deploy-summary.md`, then re-run publish-site."
- `blocked-smoke` → "Resolve smoke-check failures, then re-run publish-site."
- `blocked-stale-preview` → "Re-run `/website-factory:deploy-preview <site-dir>` to re-verify preview."
- `blocked-host-swap` → "`plan.hostingPlan.platform` must match `marker.deployHost`. Re-run deploy-preview on the intended host."
