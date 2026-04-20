# templates/

Text templates rendered by skills into client-facing or repo artifacts — kickoff emails, README stubs, PR descriptions, launch checklists, handoff docs.

Distinct from [`../starters/`](../starters/), which holds runnable project templates.

Planned templates:
- `kickoff-email.md`
- `intake-questionnaire.md`
- `sow.md` (statement of work)
- `timeline.md`
- `launch-checklist.md`
- `handoff.md`

Use plain Markdown with `{{ placeholder }}` tokens; rendering is done by `bin/render-template.mjs`.

See [`../docs/plugin-components.md`](../docs/plugin-components.md#templates-templates).
