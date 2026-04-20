# Publish runbook — {{ projectSlug }}

Cut-over runbook for promoting the verified preview to production. Follow top to bottom. Every step is either a link, a CLI command, or a dashboard action — no guesswork.

> **Abort criteria.** If any pre-flight row is not green, stop and re-run `/website-factory:publish-site {{ site-dir }}` to refresh the gate. Production is not the place to discover a QA failure.

---

## 1. Pre-flight

Tick every row in [`publish-checklist.md`](../publish-checklist.md) before touching anything else. Key items:

- `qa-report.json.summary.status` = `pass` or `pass-with-warnings`.
- `workflowStatus.deploy` = `preview-ready`.
- Preview URL in `notes/deploy-summary.md` is filled + reachable.
- Client approval recorded: **{{ clientApprover.name }}** via **{{ clientApprover.channel }}** on **{{ approvalDate }}**.
- Rollback path rehearsed.

If any row is missing, stop and resolve before continuing.

---

## 2. DNS

> Skip this section if `publishMode = host-subdomain`. Jump to §3.

### 2.1 Records to add at the registrar

{{ host-specific block — the skill fills one of these: }}

**Vercel — custom domain**

| Type | Host | Target | Notes |
| --- | --- | --- | --- |
| `A` | `@` | `76.76.21.21` | Vercel anycast (apex). |
| `CNAME` | `www` | `cname.vercel-dns.com` | WWW subdomain. |
| `TXT` | `_vercel` | `{{ vercel-verification-token }}` | From Vercel → Domains → Add. |

**Netlify — custom domain**

| Type | Host | Target | Notes |
| --- | --- | --- | --- |
| `A` | `@` | `75.2.60.5` | Netlify load balancer. |
| `CNAME` | `www` | `{{ site-name }}.netlify.app` | |
| `TXT` | `_netlify` | `{{ netlify-verification-token }}` | Only when using Netlify DNS verification. |

**Cloudflare Pages — custom domain**

Prefer attaching the domain to a Cloudflare zone:

1. Cloudflare Dashboard → Workers & Pages → `{{ projectSlug }}` → Custom domains → Set up a custom domain.
2. Enter `{{ productionUrl }}`. If the apex is already in a Cloudflare zone, Cloudflare adds the CNAME automatically (flattened).

Fallback (external registrar):

| Type | Host | Target |
| --- | --- | --- |
| `CNAME` | `@` (or `www`) | `{{ projectSlug }}.pages.dev` |

### 2.2 Verify DNS

```bash
dig +short {{ productionUrl }}
# expect the host's IP / CNAME target
```

Certificates auto-issue once DNS resolves. This can take 1–15 minutes.

---

## 3. Environment variables — production scope

Every row below must exist in the host's Production environment before promotion. Values come from the listed source; do not paste them into this file.

| Name | Scope | Required | Source |
| --- | --- | --- | --- |
| `PUBLIC_SITE_URL` | public | yes | `{{ productionUrl }}` or `https://$VERCEL_URL` / `$URL` / `$CF_PAGES_URL` |
| {{ each required-server var }} | server | yes | {{ vault / third-party dashboard }} |
| {{ each required-public var }} | public | yes | {{ source }} |
| {{ each optional var }} | — | no | {{ source }} |

Rule: `PUBLIC_*` → safe for the browser. Everything else stays server-only, marked as Encrypted on the host.

---

## 4. Promote

Pick the host-appropriate path.

### 4.1 Vercel

Dashboard:

1. https://vercel.com/{{ team }}/{{ projectSlug }}/deployments
2. Find the preview-ready deploy (matches the Preview URL in `notes/deploy-summary.md`).
3. `⋯` → **Promote to Production**.

CLI fallback:

```bash
pnpm dlx vercel promote {{ preview-deployment-url }}
```

### 4.2 Netlify

Dashboard:

1. Site settings → Build & deploy → Production branch → set to `production`.
2. Push a release commit to `production` (or merge the preview branch into it).

CLI fallback:

```bash
cd {{ site-dir }}
pnpm dlx netlify deploy --build --prod
```

### 4.3 Cloudflare Pages

Dashboard:

1. Workers & Pages → `{{ projectSlug }}` → Deployments.
2. Find the preview deploy → `⋯` → **Promote to Production**.

CLI fallback:

```bash
cd {{ site-dir }}
pnpm build
pnpm dlx wrangler pages deploy {{ outputDirectory }} --project-name={{ projectSlug }} --branch=production
```

---

## 5. Post-cut-over verification

Run every check. Record the output in `notes/publish-summary.md`.

```bash
# Header check — every required header must appear.
curl -sI https://{{ productionUrl }} | grep -iE 'content-security-policy|strict-transport|x-content-type|x-frame|referrer-policy|permissions-policy'

# Sitemap (when the starter emits one).
curl -sL https://{{ productionUrl }}/sitemap.xml | head

# Robots — make sure we are not still disallowing everything from preview.
curl -sL https://{{ productionUrl }}/robots.txt

# Home page.
curl -sL https://{{ productionUrl }}/ -o /dev/null -w "%{http_code}\n"
# expect 200
```

For `app_lite`: hit one public API route and one authenticated route, expect the adapter's `200` / `401` as appropriate.

For `editable_brochure`: hit `/studio` — expect it to require auth (no anonymous edits).

---

## 6. Rollback

{{ one-line rollback trigger, verbatim from the host's setup doc §9 }}

Vercel: Dashboard → Deployments → previous production deploy → `⋯` → **Promote to Production**.

Netlify: Deploys → previous deploy → **Publish deploy**.

Cloudflare Pages: Deployments → previous production deploy → **Rollback**.

All three are reversible in under 60 seconds. Rehearse the click-path before you promote.

---

## 7. Contacts

- **Approver:** {{ clientApprover.name }} — {{ clientApprover.email }} — {{ clientApprover.channel }}.
- **Host account owner:** {{ hostAccountOwner }}.
- **On-call / announce:** {{ channel }}.
- **Monitoring dashboards:** {{ dashboards }}.

Announce the cut-over in {{ channel }} after §5 is green. Note the production URL and the rollback trigger so anyone on-call can revert.
