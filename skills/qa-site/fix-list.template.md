# Fix list — {{ projectSlug }}

Derived from `qa-report.md`. Every open item blocks or degrades deploy. Work the list top-down; re-run `/website-factory:qa-site <site-dir>` after each batch to confirm the finding cleared.

## Ownership key

- **build-site** — the `/website-factory:build-site` skill can resolve this. Typically content, routes, tokens, SEO, heading structure, alt text.
- **add-cms** — the `/website-factory:add-cms` skill owns this. Typically CMS wiring, migrations, RLS, env schema.
- **deploy-preview** — the `/website-factory:deploy-preview` skill owns this. Typically headers (CSP), redirects, env binding, host-specific setup.
- **human** — requires input or work outside the plugin: real testimonials, logo creation, attorney review of legal pages, client confirmation of jurisdiction, photography, copywriting, domain purchase.

## Blocking fixes (must-do before deploy)

### Owner: build-site

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

### Owner: add-cms

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

### Owner: deploy-preview

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

### Owner: human

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

## Non-blocking fixes (nice to have)

### Owner: build-site

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

### Owner: add-cms

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

### Owner: deploy-preview

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

### Owner: human

- [ ] {{ severity }} — `{{ rule }}` — {{ route }} — {{ one-line fix }} [{{ finding-id }}]

## Cross-references

Each finding id links back to the matching entry in `qa-report.md`. The JSON payload lives in `qa-report.json` and is the source of truth.
