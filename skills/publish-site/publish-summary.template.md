# Publish summary — {{ projectSlug }}

Final record of the production cut-over. Written by `/website-factory:publish-site` after the operator types the confirmation phrase and confirms the promote command ran. Keep this file in version control as the durable record of launch.

---

**Production URL:** {{ productionUrl }}
**Host:** {{ productionHost }}
**Publish mode:** {{ publishMode }}
**Cut-over at:** {{ cutOverIsoTimestamp }}
**Approved by:** {{ clientApprover.name }} ({{ clientApprover.email }} — {{ clientApprover.channel }})
**Confirmation phrase received at:** {{ confirmationIsoTimestamp }} in conversation.
**Confirmation phrase typed:** `publish {{ projectSlug }} to production`
{{ if publishMode = host-subdomain }}
**Subdomain acknowledgment:** `I understand this ships on {{ subdomain }}`
{{ end }}

---

## Header check

```
{{ curl -I https://<productionUrl> output — verbatim }}
```

All required headers present: {{ yes | partial: list missing | skipped: reason }}.

---

## Environment snapshot

Variables bound in production at cut-over time:

| Name | Scope | Source |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | public | {{ source }} |
| {{ each required-server var }} | server | {{ source }} |
| {{ each required-public var }} | public | {{ source }} |
| {{ each optional var bound }} | — | {{ source }} |

No values recorded here. Source is the vault / dashboard / `.env.*.local` the operator used.

---

## Open follow-ups

Carried forward from `fix-list.md` and deploy todos. All are non-blocking at launch; revisit on the next cadence.

- {{ each non-blocking item }}

---

## Rollback

**Trigger:** {{ one-line rollback trigger — copied from runbook §6 }}

**Confirmed rehearsal:** {{ yes / no }}

**Previous production deploy id:** {{ previous deploy id if available }}

---

## Monitoring

- **Dashboards:** {{ dashboards }}
- **On-call / announce:** {{ channel }}
- **Host account owner:** {{ hostAccountOwner }}

---

## Workflow state at publish

- `workflowStatus.build` — `complete`
- `workflowStatus.cms` — `{{ complete | skipped }}`
- `workflowStatus.qa` — `{{ pass | pass-with-warnings }}` ({{ qa-report.json.summary counts }})
- `workflowStatus.deploy` — `preview-ready` ({{ host }})
- `workflowStatus.publish` — `published`
- `marker.productionUrl` — `{{ productionUrl }}`
- `marker.publishedAt` — `{{ cutOverIsoTimestamp }}`
- `marker.publishedBy.approver` — `{{ clientApprover.name }}`

---

## History event

```json
{
  "at": "{{ cutOverIsoTimestamp }}",
  "event": "publish-site:published",
  "by": "publish-site skill",
  "notes": "host={{ productionHost }} url={{ productionUrl }} approver={{ clientApprover.name }}"
}
```
