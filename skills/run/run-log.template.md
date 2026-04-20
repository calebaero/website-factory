# Run log — {{ projectSlug }}

Append-only log of `/website-factory:run` invocations for this project. The most recent run's plan sits at the top under **Latest run**; older runs sit below in reverse chronological order.

---

## Latest run — {{ ISO timestamp }}

**Input:** `{{ resolved input path }}`
**Phase plan:** {{ comma-separated phase names in run order }}
**Flags:** {{ --publish if set, --from=<phase> if set, --stop-after=<phase> if not default, --dry-run if set }}
**Run status:** `{{ preview-ready | published | awaiting-confirmation | blocked-<phase> }}`
**Elapsed:** {{ total seconds }}

| # | Phase | Outcome | Duration | Notes |
| --- | --- | --- | --- | --- |
| 1 | validate-brief | {{ pass / block / skipped }} | {{ Ns }} | {{ short message or rule id }} |
| 2 | plan-site | {{ pass / block / skipped }} | {{ Ns }} | |
| 3 | scaffold-site | {{ pass / block / skipped }} | {{ Ns }} | |
| 4 | build-site | {{ pass / warn / block / skipped }} | {{ Ns }} | |
| 5 | add-cms | {{ pass / skipped / needs-credentials / block }} | {{ Ns }} | |
| 6 | qa-site | {{ pass / pass-with-warnings / block }} | {{ Ns }} | critical={{ n }} high={{ n }} medium={{ n }} low={{ n }} |
| 7 | deploy-preview | {{ preview-ready / needs-credentials / block }} | {{ Ns }} | host={{ host }} missing={{ n }} |
| 8 | publish-site | {{ published / awaiting-confirmation / block / skipped }} | {{ Ns }} | {{ approver / confirmation / rule id }} |

**Warnings carried forward:**

- {{ each warning item — e.g., qa medium count, deploy missing vars, cms needs-credentials }}

**Next step:** {{ one-line derived from the final phase's own next-step line }}

---

## Previous runs

### {{ ISO timestamp }} — {{ run status }}

Input: `{{ path }}`
Flags: {{ flags }}
Outcome: {{ one-line }}

| Phase | Outcome | Notes |
| --- | --- | --- |
| ... | ... | ... |

<!-- Each previous run is appended here as a new `### <timestamp>` block. The orchestrator never rewrites a completed run's entry; if the same run is resumed, a new `## Latest run` block replaces the previous latest and the previous latest moves down into `## Previous runs`. -->
