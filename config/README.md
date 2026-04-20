# config/

Ships-with-plugin defaults that encode the agency's opinion: lint rules, QA thresholds (Lighthouse, a11y), deployment gates.

**Not for:** user secrets, API keys, or per-client overrides. Those live with the client's project.

Planned entries:
- `qa-thresholds.json` — pass bars for Lighthouse, axe, link check.
- `deploy-gates.json` — rules that gate preview→staging→prod promotion.
- `build-defaults.json` — defaults applied at build orchestration time.

See [`../docs/plugin-components.md`](../docs/plugin-components.md#config-config).
