# Security — pre-deploy checklist

Run once per site before the deployment phase opens a production URL. Each item is pass/fail, keyed to a rule ID from [`SKILL.md`](SKILL.md).

## Every archetype

### Transport
- [ ] HTTPS enforced — `curl -I http://host/` returns 301 to `https://host/`.
- [ ] HSTS header present on the production domain. `max-age` ≥ 63072000.
- [ ] TLS cert valid, not expiring within 30 days.
- [ ] No mixed-content warnings in the browser console on any page.

### Headers
- [ ] `Content-Security-Policy` present; matches `site-plan.security.csp`.
- [ ] `X-Content-Type-Options: nosniff`.
- [ ] `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] `Permissions-Policy` sets camera/mic/geo/etc to `()` unless a feature uses them.
- [ ] `X-Frame-Options: DENY` OR CSP `frame-ancestors 'none'`.

### Secrets
- [ ] No `.env` file committed to the repo.
- [ ] `.env.example` lists variable names only, no values.
- [ ] Built client bundle scanned for strings matching `sk_live_`, `service_role`, `-----BEGIN PRIVATE KEY-----`, `AKIA`, `xox[bp]-`. Zero matches.
- [ ] Secret rotation runbook exists in `hostingPlan.runbooks[]`.

### Dependencies
- [ ] `pnpm-lock.yaml` present and committed.
- [ ] `pnpm audit --prod --audit-level=high` exits 0.
- [ ] Dependabot/Renovate enabled on the produced repo.
- [ ] No packages installed from a git URL or a local tarball at build time.

### Forms
- [ ] Each public form has a honeypot OR bot-filter (Turnstile / hCaptcha / platform filter).
- [ ] Rate limit in place (platform-level, ≥ 1 req / 5s / IP).
- [ ] Privacy policy covers every form's data collection.
- [ ] Email-delivering forms: SPF, DKIM, DMARC records on the send domain.

### Cookies
- [ ] Session cookie flags: `Secure`, `HttpOnly`, `SameSite=Lax` or stricter.
- [ ] Analytics / marketing cookies load only after consent where required.
- [ ] Cookie names follow `__Host-` prefix where scoped to apex.

### PII
- [ ] `hostingPlan.dataFlow` lists every provider that sees PII.
- [ ] Forms collect no fields beyond what the feature needs.
- [ ] Any PII export surface (CSV, API) is behind auth + rate limit.

### Accessibility of security
- [ ] Consent banner keyboard-accessible, dismissible.
- [ ] Sign-in page (app_lite) passes axe-core.
- [ ] Error messages on auth / payment flows are announced via `aria-live`.

## `editable_brochure` — Sanity

- [ ] Sanity CORS allowlist contains production domain + staging subdomains ONLY. No `*`.
- [ ] Build-time token has `viewer` scope only.
- [ ] Any write token scoped narrowly (documented in `security.sanity.tokens[]`).
- [ ] Sanity webhook secrets set; receiver verifies HMAC.
- [ ] Each human editor invited with their own email. No shared accounts.
- [ ] Offboarded editors removed within the same business day.

## `app_lite` — Supabase

### RLS
- [ ] Every table returned by `SELECT tablename FROM pg_tables WHERE schemaname = 'public'` has `rowsecurity = true`.
- [ ] Every table has at least one policy per operation used.
- [ ] `profiles`: user reads/updates own row; no public read.
- [ ] Per-user tables (`booking`, `order`, `donation`, `message`): self-read/insert; admin role can read all where needed.
- [ ] Public tables (e.g. `listing` seeded from a feed): world-readable, service-role-only write.

### Keys
- [ ] Service-role key absent from the client bundle (grep check).
- [ ] Service-role key used only in listed server contexts from `security.supabase.serviceRoleUsedIn`.
- [ ] Anon key is the only Supabase key in the client.

### Auth
- [ ] Email confirmation required (default) — or an explicit `risks[]` entry with the trust model.
- [ ] Password policy: min length ≥ 12, strength meter on.
- [ ] Magic-link TTL ≤ 60 min.
- [ ] OAuth providers: only the ones listed in `integrations`.
- [ ] Sign-in rate limit in Supabase auth settings.
- [ ] Admin accounts: MFA enabled (or `risks[]` severity `low` if the client explicitly declined).

### Data access
- [ ] Authenticated pages server-verify the session before rendering any user data.
- [ ] Admin pages server-verify role/claim; client-side role flags are decorative only.
- [ ] No `*` SELECT from the client that returns other users' rows.

### Storage
- [ ] Storage buckets with public-read are listed in `security.supabase.publicBuckets[]`.
- [ ] Authenticated-only buckets serve via signed URLs.

## `app_lite` — Stripe (when payments enabled)

- [ ] Secret key (`sk_*`) only in server env; not in `PUBLIC_*`.
- [ ] Publishable key in `PUBLIC_STRIPE_PUBLISHABLE_KEY`.
- [ ] Every webhook endpoint verifies `Stripe-Signature` with the webhook secret.
- [ ] Invalid signatures rejected with 400 in a test.
- [ ] Orders/donations keyed by `event.id`; duplicate `event.id` is a no-op (idempotency).
- [ ] No raw card fields anywhere — only Checkout or Elements with tokenization.
- [ ] Refund/dispute access: documented in `security.stripe.accessRoles[]`.
- [ ] Mode (test vs live) matches environment (`test` in staging, `live` in production).

## Host/deployment

- [ ] Preview deploys for PRs are password-protected OR non-indexable (`X-Robots-Tag: noindex`).
- [ ] Admin routes `/admin`, `/_cms`, `/api/private/*` return `X-Robots-Tag: noindex` even if accidentally reachable.
- [ ] 404 page does not reveal stack or framework details.
- [ ] Error pages do not leak environment variable names.
- [ ] Access logs retained ≥ 30 days (platform default).

## Analytics & consent

- [ ] Consent banner present on first load in any region that requires it (EU, UK, California per `integrations`).
- [ ] Analytics (`plausible`, `ga4`, `posthog`) snippet gated on consent when required.
- [ ] Do-not-track respected if declared in the privacy policy.
- [ ] Consent choice stored in a first-party cookie; banner does not re-appear on every page load.

## Incident readiness

- [ ] `hostingPlan.runbooks[]` includes:
  - Secret rotation (Stripe, Supabase, Sanity, SMTP).
  - Reverting a deploy.
  - Taking the site offline (maintenance page).
- [ ] Agency on-call contact recorded on the project README.

## Repository hygiene

- [ ] `.gitignore` covers `.env`, `.env.local`, `.env.*.local`, `*.pem`, `*.key`, `.DS_Store`.
- [ ] Git history scanned with `gitleaks` (or equivalent) for secrets. Any hit triggers rotation.
- [ ] Repo branch protection: main requires PR review.
- [ ] GitHub Actions secrets scoped per-environment (no live keys in PR CI).

## Offboarding note

When a site is handed off to the client's in-house team:
- [ ] All agency-only secrets rotated.
- [ ] Agency accounts removed from Supabase, Sanity, Stripe, host.
- [ ] Access transferred to client's admin accounts.
- [ ] Runbooks handed off.

Recorded in `hostingPlan.handoff` as a completed checklist on handoff day.
