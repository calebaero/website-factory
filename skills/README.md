# skills/

Home for two kinds of skills:

- **Phase-driving skills** (user-invocable) — the agency calls them as `/website-factory:<skill-name>` from Claude Code to move a project through the pipeline. One Markdown file per skill, with YAML frontmatter (`name`, `description`, optional `argument-hint`).
- **Reference skills** (auto-load, not user-invocable) — encode the agency's decision rules, thresholds, and examples so a phase-driving skill doesn't re-derive them every run. Each reference skill is a directory (`SKILL.md` plus supporting files like `reference.md`, `checklists.md`, `examples.md`) with `user-invocable: false` in the frontmatter.

Phase-driving skills shipped today (user-invocable):

| Directory | Command | Purpose |
| --- | --- | --- |
| [`init-client-brief/`](init-client-brief/SKILL.md) | `/website-factory:init-client-brief <client-slug>` | Create `sites/<client-slug>/site-brief.json` from the template by asking only for missing required fields, grouped logically. |
| [`validate-brief/`](validate-brief/SKILL.md) | `/website-factory:validate-brief [path]` | Validate a brief against `schemas/site-brief.schema.json`; optionally apply safe auto-fixes. |
| [`plan-site/`](plan-site/SKILL.md) | `/website-factory:plan-site [path]` | Compose the full planning bundle (site-plan.json + site-map.md + content-model.json + design-tokens.json + implementation-backlog.md). Does not scaffold code. |
| [`scaffold-site/`](scaffold-site/SKILL.md) | `/website-factory:scaffold-site [path]` | Take a validated brief or plan, copy the correct starter into the workspace, write the marker + artifacts, and leave todos for later phases. |
| [`build-site/`](build-site/SKILL.md) | `/website-factory:build-site [site-dir]` | Implement routes, sections, design tokens, forms, galleries, FAQ, motion, interactive elements; upgrade placeholder content when the brief's `contentSource` allows AI-drafting. |
| [`add-cms/`](add-cms/SKILL.md) | `/website-factory:add-cms [site-dir]` | Wire Sanity (editable_brochure) or Supabase (app_lite). No-op for brochure. Never commits secrets; writes per-provider setup docs. |
| [`qa-site/`](qa-site/SKILL.md) | `/website-factory:qa-site [site-dir]` | Run mechanical checks + Claude-based a11y/content/SEO/conversion review; write `qa-report.md`, `qa-report.json`, `fix-list.md`. Refuses to sign off on any critical finding. |
| [`deploy-preview/`](deploy-preview/SKILL.md) | `/website-factory:deploy-preview [site-dir]` | Prepare a QA-passing site for a preview deployment on Vercel, Netlify, or Cloudflare Pages. Writes host config, env schema, setup docs. Never commits secrets, never deploys to production. |
| [`publish-site/`](publish-site/SKILL.md) | `/website-factory:publish-site [site-dir]` | Promote a preview-ready site to production. Refuses unless QA passed, preview verified, and the operator types the exact confirmation phrase in-conversation. |
| [`run/`](run/SKILL.md) | `/website-factory:run [path] [--publish]` | Top-level orchestrator. Chains validate-brief → plan-site → scaffold-site → build-site → add-cms → qa-site → deploy-preview. Stops at preview-ready; only invokes publish-site with `--publish` + in-conversation confirmation. |

Reference skills shipped today (auto-load, not user-invocable):

| Directory | Purpose |
| --- | --- |
| [`archetype-selection/`](archetype-selection/SKILL.md) | Pick `brochure` / `editable_brochure` / `app_lite` from a site-brief. |
| [`brand-system-rules/`](brand-system-rules/SKILL.md) | Partial brand input → complete, WCAG-AA design-token set. |
| [`content-seo-standards/`](content-seo-standards/SKILL.md) | Per-page metadata, headings, URLs, JSON-LD, sitemaps. |
| [`cms-decision-rules/`](cms-decision-rules/SKILL.md) | When/which CMS; Sanity + Supabase boundary on `app_lite`. |
| [`qa-standards/`](qa-standards/SKILL.md) | Lighthouse / a11y / SEO / performance thresholds per archetype. |
| [`security-baseline/`](security-baseline/SKILL.md) | HTTPS, CSP, secrets, RLS, webhook signing per archetype. |

The full user-facing pipeline (brief → preview) is in place today. See [`../docs/plugin-components.md`](../docs/plugin-components.md#skills-skills) and [`../plugin-roadmap.md`](../plugin-roadmap.md) for how each skill fits the roadmap.

## Manual invocation + the marker

All phase-driving skills that touch disk (scaffold onward) declare `disable-model-invocation: true`. They run only when the operator explicitly types `/website-factory:<skill>`. The orchestrator (`run/`) delegates to them one at a time and never types the publish-site confirmation phrase on the operator's behalf.

Every phase-driving skill reads `<site-dir>/.website-factory-project.json` (the marker) to decide whether to proceed and writes its status into `workflowStatus.<phase>`. Possible statuses per phase:

| Phase | Statuses |
| --- | --- |
| `createSite` / `copyStarter` / `applyBrief` / `renderManifest` / `smokeCheck` | `pending` / `in-progress` / `complete` / `failed` |
| `build` | `pending` / `complete` / `failed` |
| `cms` | `pending` / `complete` / `skipped` / `needs-credentials` / `failed` |
| `qa` | `pending` / `pass` / `pass-with-warnings` / `fail` |
| `deploy` | `pending` / `preview-ready` / `needs-credentials` / `blocked-qa` |
| `publish` | `pending` / `ready-to-publish` / `awaiting-confirmation` / `published` / `blocked-<reason>` |
| `run` | `preview-ready` / `published` / `awaiting-confirmation` / `blocked-<phase>` |
