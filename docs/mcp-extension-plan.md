# MCP extension plan

`website-factory` does not ship any MCP servers today, and it should not start doing so casually. This doc records where MCP integration *could* help a phase, what the trigger would be, what the non-MCP fallback is, and the design rules that must hold before any given integration becomes a real feature.

> **Today's posture.** The plugin has zero `mcpServers` declarations. Every phase skill works without any MCP server connected. Operators who have their own MCP servers enabled (GitHub, Figma, Vercel, …) already get value from them in the main thread — the plugin just doesn't invoke them. That is intentional.

## Why the plugin doesn't bundle MCP servers

1. **MCPs are user-managed, not plugin-managed.** MCP servers run in the user's trust boundary: they talk to *the user's* GitHub, *the user's* Figma, *the user's* Vercel. A plugin that silently declared `mcpServers` would run third-party code the user didn't vet, often with tokens the user never explicitly granted to a plugin.
2. **Every shipped phase has a deterministic fallback.** The factory's scaffolding, CMS wiring, QA, and deploy-preview steps all write *instructions* (setup docs, `.env.preview.example`, runbooks) rather than making API calls. That design lets an operator run the whole pipeline without any external service hooked up and then wire live credentials themselves. Pulling that guarantee apart to call an MCP would be a net loss of clarity.
3. **The plugin manifest field allowlist forbids `mcpServers` on plugin-shipped agents.** Agents can't declare MCP servers today (see [`agents.md`](agents.md#frontmatter-contract)), and the plugin deliberately does not put `mcpServers` at the plugin manifest level either. That keeps the trust boundary small and legible.
4. **MCP availability differs per user.** Half of the operators won't have a given MCP connected. A phase that silently relies on one would degrade mysteriously rather than produce a clear refusal + remediation.

The rule: **if an MCP would help, the phase works without it first — the MCP becomes a speed-up, never a dependency.**

## Where MCPs could help today (and wouldn't)

Listed in the order they'd fire during a typical pipeline run. Each entry describes the trigger (what the phase wants to do), the target MCP, the non-MCP fallback, and the guardrail that must hold.

### 1. Intake — GitHub MCP for repo reconnaissance

**Trigger.** During `init-client-brief`, Claude could look up the client's existing GitHub organization to seed `businessDescription`, existing domain hints, or language-preference signals. Similarly during `scaffold-site` → we could propose creating the new repo automatically.

**Target MCP.** GitHub MCP (official).

**Non-MCP fallback (today).** The skill asks the operator to paste relevant URLs/notes into the brief. Scaffold writes a local working tree and leaves creating the remote to the operator.

**Guardrail.** Never push to a repo or create one from inside a skill. Creating a remote is a destructive action that belongs in the operator's hand. An MCP that *read* repo metadata for brief population is acceptable; an MCP that *writes* during an auto-pipeline is not.

**Status.** Not planned for the first MCP integration. The value is marginal — the operator already knows the client's repo URL.

### 2. Planning — Figma MCP for design-token extraction

**Trigger.** During `plan-site`, `design-system-architect` could pull the client's Figma library to extract color tokens, typography, spacing, and motion. That turns `brandColors.primary` et al. from a brief field the operator has to type into a query against a source-of-truth design file.

**Target MCP.** Figma MCP (official or community — both exist; the official one is preferred).

**Non-MCP fallback (today).** The operator fills `brandColors`, `typographyPreferences`, `designStyle` in the brief. `design-system-architect` reads those and flags `missingColorAnchors[]` when any anchor is missing.

**Guardrail.** The Figma MCP is read-only and low-risk — it would be a strict speed-up. Still: the agent must *write* the proposed tokens into `design-tokens.json` and have the operator confirm, not silently apply them. A design-file drift detector (ran again on re-plan) would be a natural follow-up.

**Status.** Highest-value near-term integration. Still not planned until the plugin has a clear story for handling Figma auth prompts in the middle of a skill run.

### 3. CMS wiring — Sanity MCP for studio + content seeding

**Trigger.** During `add-cms` on `editable_brochure`, `cms-integrator` writes the schema files and a setup doc for the operator. A Sanity MCP could (a) create the dataset, (b) upload seed documents programmatically, and (c) register CORS origins.

**Target MCP.** Sanity MCP (exists — see the Sanity developer docs).

**Non-MCP fallback (today).** `add-cms` writes `notes/cms-sanity-setup.md` with the exact `sanity init`, `sanity dataset create`, `sanity dataset import` commands; the operator runs them. `PUBLIC_SANITY_PROJECT_ID`, `PUBLIC_SANITY_DATASET`, and `SANITY_API_READ_TOKEN` are never committed — the setup doc documents where to paste them.

**Guardrail.** An MCP-accelerated path must still **never** write `SANITY_API_READ_TOKEN` to a committed file. The integration's only legitimate writes are to Sanity's datasets, not to the local repo's `.env*`. The operator owns credential placement.

**Status.** Plausible second MCP integration. Would shave ~10 minutes of setup per editable-brochure project. Still requires the operator to bind the token in the host provider.

### 4. Data wiring — Supabase MCP for migrations + RLS checks

**Trigger.** During `add-cms` on `app_lite`, `cms-integrator` runs the SQL migration via `supabase db push` or an equivalent command in the operator's local CLI. A Supabase MCP could (a) apply the migration to a branch project, (b) verify RLS policies match the baseline, (c) run the health check, (d) return the generated TypeScript types.

**Target MCP.** Supabase MCP (available, official).

**Non-MCP fallback (today).** `add-cms` writes `notes/cms-supabase-setup.md` walking the operator through `supabase login`, `supabase link`, `supabase db push`, and RLS verification queries. The skill itself only reads `supabase/migrations/0001_initial.sql` to write the doc.

**Guardrail.** The MCP integration is promising for *branches* (short-lived Supabase projects spun up per-preview) but dangerous against *production* (a wrong migration on a live database is the textbook worst outcome). An MCP-enabled path must limit itself to branch projects + verification queries; any write to a production project requires the publish-site confirmation phrase equivalent.

**Status.** Highest-value for `app_lite`. Still not planned until there is a branch-only contract the plugin can enforce.

### 5. Preview deploy — host-provider MCPs (Vercel / Netlify / Cloudflare)

**Trigger.** During `deploy-preview`, the skill writes `vercel.json` / `netlify.toml` / `public/_headers` + `_redirects` and a `notes/deploy-<host>-setup.md`. An MCP for the matching host could (a) create the project, (b) bind environment variables to a preview environment, (c) trigger the first preview build, (d) return the preview URL.

**Target MCPs.** Vercel MCP (official), Netlify MCP (community), Cloudflare MCP (community).

**Non-MCP fallback (today).** The setup doc documents the exact CLI commands the operator runs: `vercel link`, `vercel env add`, `vercel deploy`. `.env.preview.example` names every variable. The skill **does not** run the deploy.

**Guardrail.** An MCP-accelerated path may create the project and bind preview-only variables. It may **not** promote to production — that belongs to `publish-site` and its confirmation phrase. Production promotion via MCP is explicitly off the table for the first integration.

**Status.** The most operator-facing win. First MCP to genuinely reduce hand-off friction would probably be Vercel, since it's the plugin's default host.

### 6. Publish — GitHub MCP for PR + release notes

**Trigger.** During `publish-site`, the operator runs the host's promote command and updates the client's repo. A GitHub MCP could (a) open the release PR from `staging` → `main`, (b) create a GitHub release with the publish-summary body, (c) file a post-launch issue if any warnings survived QA.

**Target MCP.** GitHub MCP (official).

**Non-MCP fallback (today).** `publish-site` writes `notes/publish-runbook.md` and `notes/publish-summary.md`. The operator does the GitHub work by hand or via `gh` CLI.

**Guardrail.** The MCP integration may **not** type or simulate the confirmation phrase. Creating a release PR is only safe after the phrase has cleared — i.e., after the skill's publish path is already executing. An MCP that helps with the *journalling* side of publish-site is fine; an MCP that tries to automate the promote gate itself is a hard no.

**Status.** Low-priority. The operator already has GitHub tools; the value of automating release PRs from inside the skill is small.

### 7. QA — runtime-review MCPs (Lighthouse / axe / Playwright)

**Trigger.** `qa-auditor` is read-only by contract — no Lighthouse, no axe, no Playwright. A future runtime-review agent could use MCP tools for accessibility audits with a real browser, JS bundle-size measurements, form-interaction tests, etc.

**Target MCPs.** Undetermined — no mature general-purpose runtime-review MCP yet.

**Non-MCP fallback (today).** `qa-auditor` does a static audit (a11y rules, content hierarchy, SEO completeness, conversion paths, security headers). The setup docs recommend running Lighthouse by hand before publish.

**Guardrail.** A runtime-review MCP must not run untrusted JS from the site against the user's real browser session. Sandboxed headless-browser runs only. Findings must still go through the same `qa-report.json` contract — the schema doesn't change just because the source changed.

**Status.** Distant. Ships as a new `runtime-qa-auditor` agent once an appropriate MCP is available.

## Design rules for any future MCP integration

Any phase skill or agent that uses an MCP must follow these rules. No exceptions.

1. **Non-MCP path first.** The skill works end-to-end without the MCP. MCP-enabled paths are additive speed-ups, not preconditions.
2. **Opt-in per project.** The operator turns on MCP usage either via a flag (`--mcp-accelerate`) or via a field in the brief. No skill auto-detects an available MCP and silently uses it.
3. **Production boundary is sacred.** MCPs may read production, create preview/branch environments, and bind preview-only variables. They may not deploy to production, migrate production databases, or take any action that requires the publish-site confirmation phrase. The phrase is typed by a human, always.
4. **No secret reads or writes.** An MCP integration must not read the client's `.env.*.local` and must not write tokens into the local repo. Credential placement is the operator's job; the plugin documents *where* to put them.
5. **Refusal rules on missing MCPs.** When a phase wanted an MCP but it isn't connected, the skill refuses with a clear id (e.g., `rr-<phase>-mcp-not-available`) and an obvious remediation ("enable the <X> MCP and re-run, or run the fallback steps in `notes/<phase>-setup.md`").
6. **Fine-grained tool-allowlisting.** An MCP-using skill declares only the specific MCP tools it needs in `allowed-tools`. Broad `mcp__*` allowlists are prohibited.
7. **No MCPs on plugin-shipped agents.** `mcpServers` is not on the plugin-agent allowlist and will not be added — agents inherit MCPs from the user's session, they do not declare their own.
8. **Trust-boundary documentation.** Every MCP-enabled path ships a one-line summary of what the MCP reads, what it writes, and what it cannot do. The operator reads this before enabling the path.

## Proposed integration priority (if/when MCPs get added)

Rough order, driven by value per unit of complexity:

1. **Vercel** — preview project + env binding + trigger-first-preview. Biggest hand-off-friction reduction.
2. **Supabase (branches only)** — per-preview Supabase projects with migrations applied; tears down when the preview is archived.
3. **Sanity** — dataset creation + seed document upload. Saves ~10 minutes per editable-brochure.
4. **Figma** — design-token extraction during plan-site.
5. **GitHub** — release PR journalling during publish-site. Nice-to-have.
6. **Netlify / Cloudflare** — parity with the Vercel path once it's stable.

None of these are scheduled. Each is a separate release with its own design review.

## Explicit non-goals

- A plugin-declared `mcpServers` field in `plugin.json` at any point. The plugin does not ship its own servers.
- An agent with `mcpServers` frontmatter. Blocked by the plugin-agent allowlist.
- Auto-connecting to the user's logged-in GitHub / Vercel / Figma on session start. The plugin is horizontal; it stays out of the way unless the operator types a `/website-factory:<skill>` command.
- An MCP that enables the publish gate without the confirmation phrase. The phrase exists for a reason and is not automatable.

## Related

- [`agents.md`](agents.md) — the plugin-agent frontmatter contract (no `mcpServers` allowed).
- [`plugin-development.md`](plugin-development.md#adding-mcp-integration) — how to propose a new MCP integration.
- [`architecture.md`](architecture.md) — the broader principle of "MCP integration is deferred".
- [`../skills/publish-site/SKILL.md`](../skills/publish-site/SKILL.md) — the production-boundary refusal rules that MCP integrations must respect.
