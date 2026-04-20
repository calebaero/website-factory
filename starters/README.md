# starters/

Runnable project starter kits. One subdirectory per production archetype. Each starter is a complete project tree that would work standalone if copied out of this repo — no runtime dependency on plugin code.

**Naming:** `<framework>[-<cms-or-data>]`. Framework first so the stack is legible from the directory name; the CMS/data suffix (when present) names the content back-end. The archetype is not baked into the directory name — the archetype → starter mapping lives in [`../config/archetypes.json`](../config/archetypes.json).

## Status

| Starter | Archetype | Stack | Status |
| --- | --- | --- | --- |
| [`astro-brochure/`](./astro-brochure) | `brochure` | Astro v6 + TypeScript + Tailwind v4, static, no CMS | **Shipped** |
| [`astro-sanity/`](./astro-sanity) | `editable_brochure` | Astro v6 + TypeScript + Tailwind v4 + Sanity v5 studio | **Shipped** |
| [`sveltekit-business/`](./sveltekit-business) | `app_lite` | SvelteKit 2 + Svelte 5 + TypeScript + Tailwind v4 + Supabase (adapter-based), Stripe extension point | **Shipped** |

The archetype → starter mapping lives in [`../config/archetypes.json`](../config/archetypes.json) under `archetypes.*.starter`.

## Rules

- Starters must be **self-contained**. They must not `require` plugin runtime code; once copied into a client workspace they should work without the plugin present.
- Starters must honor the outputs of reference skills — CSP headers match [`security-baseline`](../skills/security-baseline/SKILL.md), design-token shape matches [`brand-system-rules`](../skills/brand-system-rules/SKILL.md), CMS schemas match [`cms-decision-rules`](../skills/cms-decision-rules/SKILL.md).
- Each starter ships a `starter.json` (matching `schemas/starter-manifest.schema.json` once written) describing:
  - Display name, description.
  - Required and optional env vars.
  - Default package manager, dev/build/preview commands.
  - Prerequisites (Node version, external accounts).
  - The files the plugin's `scaffold-site` skill overwrites (the "customization contract").

See [`../docs/plugin-components.md#starters-starters`](../docs/plugin-components.md) for the higher-level description of this directory within the plugin.
