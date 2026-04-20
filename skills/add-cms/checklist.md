# add-cms — pre-handoff checklist

Per-branch gates run before `workflowStatus.cms` is written. Unchecked items mean stop or demote to `needs-credentials`.

## Every branch

- [ ] `workflowStatus.build = "complete"` on entry.
- [ ] Archetype read from `marker.productionArchetype` (not re-derived).
- [ ] Secret sweep passed — no live secrets in any committed file.
- [ ] `.gitignore` covers `.env`, `.env.local`, `.env.*.local`, `*.pem`, `*.key`.

## brochure branch

- [ ] No new files written.
- [ ] `workflowStatus.cms = "skipped"`.
- [ ] History entry: `{ event: "add-cms:skipped", notes: "archetype=brochure" }`.
- [ ] User informed that MDX / JSON is the content model and pointed at `/website-factory:qa-site`.

## editable_brochure (Sanity) branch

- [ ] `sanity/schemas/` contains the expected schema files — no drift from the starter manifest.
- [ ] `sanity/seed/site-settings.json` written; `_id = "siteSettings"`, `_type = "siteSettings"`, all brief-derived fields interpolated.
- [ ] `sanity/seed/home-page.json` written; `_id = "homePage"`, sections array matches `content-seed.json.home.sections`.
- [ ] `sanity/seed/README.md` written; explains import + rollback.
- [ ] `.env.example` contains every variable from `starter.json#envVars.public` + `envVars.optional` related to Sanity. No values.
- [ ] `notes/cms-sanity-setup.md` written following the template; concrete projectId / CORS / token / studio sections.
- [ ] CORS doc forbids `*` and mentions studio + production origins only.
- [ ] Marker `workflowStatus.cms`:
  - `complete` — user's `.env.local` (if present) has `PUBLIC_SANITY_PROJECT_ID`.
  - `needs-credentials` — otherwise; todo `cms-sanity-credentials` added.

## app_lite (Supabase) branch

- [ ] `supabase/migrations/0001_initial.sql` exists and is unchanged by this skill.
- [ ] Every `CREATE TABLE` in the migration set is followed by `ENABLE ROW LEVEL SECURITY` and at least one policy per operation the app uses.
- [ ] Any new migration (for brief-driven tables) is a new timestamped file — no edit to the initial migration.
- [ ] `.env.example` lists: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, feature flags, and Stripe vars when applicable. Server-only vars clearly marked.
- [ ] `notes/cms-supabase-setup.md` written following the template.
- [ ] `notes/cms-setup.md` written as a top-level index of the provider setup docs.
- [ ] Auth-provider section lists only providers in `brief.integrations[]`.
- [ ] Stripe section present iff the brief includes `e-commerce` / `donations` / paid `ticketing`; webhook signature + idempotency requirements called out.
- [ ] Marker `workflowStatus.cms`:
  - `complete` — user's `.env.local` has `PUBLIC_SUPABASE_URL` + `PUBLIC_SUPABASE_ANON_KEY`.
  - `needs-credentials` — otherwise; todo `cms-supabase-credentials` added.

## Optional Sanity on app_lite

- [ ] `notes/cms-sanity-setup.md` written with the "sveltekit-business does not ship Sanity; integration is manual" banner.
- [ ] Todo `cms-sanity-integration` appended to marker.
- [ ] No `pnpm add`, no adapter-factory edit, no new `src/lib/server/sanity.ts` (that is user work).

## Artifacts

- [ ] `${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>` exits `0`.
- [ ] `${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>` exits `0`.

## Marker

- [ ] `workflowStatus.cms` set per branch above.
- [ ] `history[]` has an `add-cms:*` entry describing the branch taken and files written.
- [ ] `todo[]` appended with any `needs-credentials` / `cms-sanity-integration` entries.
- [ ] `updatedAt` is now.
