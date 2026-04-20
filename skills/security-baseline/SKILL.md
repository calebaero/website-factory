---
name: security-baseline
description: Reference rules for the security floor every website-factory site must meet — HTTPS enforcement, content security policy, secret handling, form spam mitigation, dependency hygiene, Supabase row-level security, Stripe webhook signing, Sanity CORS and token scopes, cookie and session policy, PII minimization. Thresholds vary per archetype (app_lite adds auth + data-handling requirements). Auto-load whenever a task mentions security, CSP, HTTPS, secrets, env vars, cookies, RLS, webhooks, PII, CVE, dependency audit, or "is this safe". Not a user-invocable command.
user-invocable: false
---

# Security baseline

Purpose: the non-negotiable security floor for every site. Site archetypes climb the bar — `brochure` gets the basics; `app_lite` gets auth, data-handling, and payment hardening on top.

**Source of truth for archetype capabilities:** [`../../config/archetypes.json`](../../config/archetypes.json). **Source of truth for QA enforcement:** [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md).

## Baseline — every archetype

### Transport
- HTTPS everywhere. HTTP redirects (301) to HTTPS. No mixed content.
- HSTS header: `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` on the production domain. Skip `preload` on staging.
- TLS 1.2+. (Host platforms default to this; plan records the expectation.)

### Headers
The scaffolded starter ships these response headers. The deployment phase verifies.

- `Content-Security-Policy` — archetype-appropriate (see below).
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()` (extend if a feature uses them).
- `X-Frame-Options: DENY` (or `frame-ancestors` in CSP if more nuance is needed).

### Content Security Policy (CSP)

Default starter CSPs:

| Archetype | `default-src` | `script-src` | `connect-src` | `img-src` | `frame-src` |
| --- | --- | --- | --- | --- | --- |
| `brochure`          | `'self'` | `'self'` | `'self'` + analytics host | `'self' data:` | `'none'` |
| `editable_brochure` | `'self'` | `'self'` + Sanity CDN | `'self'` + Sanity API + analytics | `'self' data: https://cdn.sanity.io` | Sanity studio domain if embedded |
| `app_lite`          | `'self'` | `'self'` + Stripe.js + analytics | `'self'` + Supabase + Stripe + analytics | `'self' data: https://cdn.sanity.io` (if Sanity) | `js.stripe.com` (if payments) |

Plan records exact hosts in `hostingPlan.securityHeaders.csp`. No `'unsafe-inline'` on scripts. `'unsafe-inline'` on styles is tolerated for Tailwind's preflight only and is flagged as a `low` finding if present elsewhere.

### Secrets

- No secret value in the repo. `.env.example` lists names only; real values come from the host's environment.
- No secret in the built client bundle. `PUBLIC_*` prefix (Astro, SvelteKit) is the only way a value is client-readable.
- Git history: secrets found in history are treated as compromised — rotate. See [`checklists.md`](checklists.md).
- `.gitignore` covers `.env`, `.env.local`, `.env.*.local`, `*.pem`, `*.key`.

### Dependencies
- Lockfile present (`pnpm-lock.yaml`) and committed.
- `pnpm audit --prod` exits 0 for `high` and `critical` at build time. `moderate` is allowed but noted.
- Renovate/Dependabot enabled on the produced repo (deployment phase wires this).
- No install-time scripts from packages outside a short allowlist — `pnpm` is run with `--ignore-scripts=false` by default, but the starter pins a `.npmrc` that limits to known-safe packages.

### Forms
- All public forms have at minimum one anti-spam mechanism:
  - Honeypot field (hidden from humans, validated server-side), **and/or**
  - Rate limit (host-level — Cloudflare Turnstile, Vercel's bot-filter, or a ≥1 req/5s per IP rule).
- Email-delivery forms: SPF + DKIM + DMARC on the send domain.
- Never store a form submission server-side without a privacy-policy entry covering it.

### Cookies
- Session cookies: `Secure`, `HttpOnly`, `SameSite=Lax` (or `Strict` when viable). Never `SameSite=None` without `Secure`.
- Non-essential cookies (analytics beyond strictly-necessary, marketing) require consent.
- Cookie name prefix `__Host-` for cookies scoped to the apex.

### PII
- Collect the minimum required for the feature. No "just in case" fields on forms.
- PII at rest: encrypted by the provider (Supabase Postgres: yes by default; Sanity: yes). Plan records the providers that see PII in `hostingPlan.dataFlow`.
- Exported PII (e.g. CSV downloads) is behind auth and rate-limited.

### Accessibility-of-security

Security dialogs (sign-in, MFA, consent) must remain accessible — see [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md). No security feature that traps focus, hides errors, or becomes invisible on `prefers-reduced-motion`.

## `editable_brochure` additions

### Sanity

- **Token scopes.** Build-time reads use a `viewer` token (read-only). Runtime writes (if any — usually none on a brochure) use a dedicated write token, never the studio's root token.
- **CORS.** Sanity project CORS allowlist contains **only** the production domain and any staging/preview subdomains. No `*`. Studio URL added separately.
- **Webhooks.** Any Sanity → site webhook has an HMAC secret, verified on the receiver. See [`checklists.md`](checklists.md).
- **Studio access.** Editor invites sent per-person; no shared accounts. Remove former editors at offboarding.

## `app_lite` additions

### Supabase

- **Row-level security (RLS) is on for every table.** No exceptions. The starter's migrations set `ENABLE ROW LEVEL SECURITY` on every table it creates.
- **Every table has at least one policy per operation used (SELECT/INSERT/UPDATE/DELETE).** Default policies in the starter:
  - `profiles`: self-read, self-update only.
  - `booking`: user reads their own rows; admin role reads all.
  - `order`: user reads own; admin reads all; insert via Stripe webhook with service role, not client.
  - `listing` (if feed-driven): world-readable; only service role writes.
- **Service-role key never in the client bundle.** Server-only. Plan records where service-role is used (build-time ingest, webhook handlers).
- **Auth settings:**
  - Email confirmation required unless brief explicitly opts out (rare; record as `risks[]`).
  - Password min length 12; Supabase password strength meter on.
  - Magic-link TTL ≤ 60 minutes.
  - OAuth providers: only the ones in `integrations`; no off-by-default providers wired.
- **Storage buckets:** authenticated write; public read is OK only for bucket paths served as assets (explicit allowlist).
- **SQL injection:** use parameterized queries via the Supabase client. No string-concatenated SQL in edge functions.

### Stripe (when payments are enabled)

- **Secret keys (`sk_live_*`, `sk_test_*`) only in server env.** Never a secret key in the client.
- **Publishable key in `PUBLIC_STRIPE_PUBLISHABLE_KEY`.** Fine to expose.
- **Webhook signing** — every webhook endpoint verifies the `Stripe-Signature` header with the webhook secret before processing. Unsigned webhooks are rejected with 400.
- **Idempotency** — orders and donations keyed by Stripe's `event.id`; duplicate events are a no-op.
- **PCI SAQ-A posture** — card data never touches the server. Use Stripe Checkout or Elements with tokenization. No raw card number in any form field.
- **Refunds, disputes** — handled in the Stripe dashboard by default; plan records who has access.

### Auth flows

- **Sign-in throttle:** ≥ 5 failed attempts/IP/15min triggers cooldown (Supabase default; surface in the plan).
- **Session rotation:** refresh token rotates on use; compromised-token detection on.
- **MFA:** opt-in. If `requiredFeatures` includes `members-login` for a high-value account type (payments, PII beyond email), MFA is forced for admins; record as a `risks[]` entry severity `low` if MFA is skipped.
- **Logout:** clears both cookie and server session. Verifiable by a logged-out reload returning an anonymous page.

### Data access
- Authenticated pages never render until the user's session is verified server-side. No "auth gate by redirect-only" that leaks content in HTML.
- Admin pages check role/claim server-side, not via a client-side flag.

## Per-archetype severity table

What breaks a deploy vs warns:

| Rule | brochure | editable_brochure | app_lite |
| --- | --- | --- | --- |
| HTTPS + HSTS | blocker | blocker | blocker |
| CSP present | blocker | blocker | blocker |
| Secrets in client bundle | blocker | blocker | blocker |
| Forms with no anti-spam | blocker | blocker | blocker |
| Sanity CORS `*` | — | blocker | blocker |
| Supabase RLS missing | — | — | blocker |
| Stripe webhook unsigned | — | — | blocker |
| `pnpm audit` high/critical | blocker | blocker | blocker |
| MFA for admins (app_lite) | — | — | warning |
| Analytics before consent (EU) | blocker | blocker | blocker |

"blocker" = QA emits a `critical` finding; deployment refuses.
"warning" = QA emits `high`; deployment requires an agency override.

## Plan output shape

The planner adds a `security` block to the site-plan:

```json
{
  "security": {
    "transport": { "https": true, "hsts": "max-age=63072000; includeSubDomains; preload" },
    "csp": {
      "defaultSrc": ["'self'"],
      "scriptSrc": ["'self'", "https://js.stripe.com"],
      "connectSrc": ["'self'", "https://*.supabase.co", "https://api.stripe.com"],
      "imgSrc": ["'self'", "data:"],
      "frameSrc": ["https://js.stripe.com"]
    },
    "secrets": {
      "provider": "vercel",
      "rotation": "documented-in-runbook",
      "envSchemaPath": ".env.schema.ts"
    },
    "forms": [
      { "path": "/contact", "antiSpam": "honeypot + Turnstile", "destination": "webhook" }
    ],
    "supabase": {
      "rlsEnabled": true,
      "serviceRoleUsedIn": ["scripts/ingest-mls.mjs", "/api/stripe/webhook"]
    },
    "stripe": {
      "mode": "test",
      "webhookPath": "/api/stripe/webhook",
      "webhookSignatureVerified": true
    },
    "openQuestions": [
      { "id": "q-sec-001", "context": "Client has not decided whether admins require MFA.", "blocking": false }
    ]
  }
}
```

Every field with a provider value must be concrete by scaffolding time. `null` is only allowed where the archetype does not use that capability (e.g. `stripe: null` on a brochure).

## Refusal rules

Stable IDs; prefix `sec-rr-`.

- **`sec-rr-001`** — Brief asks for a feature that handles credit cards but the chosen archetype can't satisfy PCI SAQ-A (e.g. brochure). Refuse; upgrade to `app_lite`, or deep-link to an external payment page.
- **`sec-rr-002`** — Brief asks to store passwords in plain text, store SSN/government ID, or similarly non-starter PII patterns. Refuse outright.
- **`sec-rr-003`** — Brief asks to disable email confirmation + ship a members-login site. Refuse unless the explicit trust model (e.g. invite-only, pre-verified list) is recorded.
- **`sec-rr-004`** — Brief asks for `'unsafe-inline'` scripts in CSP. Refuse; propose nonce-based CSP with a concrete migration path.
- **`sec-rr-005`** — Brief asks to skip HTTPS (e.g. behind a corporate firewall). Refuse; self-signed internal certs are acceptable, but unencrypted is not.

## QA handoff

[`../qa-standards/SKILL.md`](../qa-standards/SKILL.md) runs:
- Header presence check (HSTS, CSP, XFO, nosniff, referrer-policy, permissions-policy).
- `/` over HTTP → 301 to HTTPS.
- Secret scan on built output.
- `pnpm audit` gate.
- (app_lite) RLS policy existence check via Supabase API.
- (app_lite + payments) Stripe webhook signature verification smoke test.
- (editable_brochure) Sanity CORS allowlist does not contain `*`.

## Deep reference

[`checklists.md`](checklists.md) — the pre-deploy security checklist keyed to rule IDs and archetype.
