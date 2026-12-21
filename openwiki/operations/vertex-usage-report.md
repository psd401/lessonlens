---
type: Runbook
title: Vertex AI usage report (Apps Script)
description: The operator-run Google Apps Script that reports LessonLens Gemini request, error and token totals on Vertex AI from Cloud Monitoring for 7-day, 30-day and since-July-1 windows, with a billing cost link and an optional weekly email - how it is set up, how report.test.ts pins its logic (CI does not run it), and what it deliberately does not read.
tags: [operations, vertex-ai, gemini, monitoring, cost, apps-script, usage-report, email]
openwiki:
  roles: [operations, testing]
  change_kinds: [reporting, monitoring]
  source_paths:
    - scripts/vertex-usage-report/Code.gs
    - scripts/vertex-usage-report/README.md
    - scripts/vertex-usage-report/appsscript.json
  symbols: [previewReport, sendWeeklyReport, installWeeklyTrigger, getConfig_, reportSubject, buildReport, reportWindows, fetchSeries, fetchJson_, sumPoints, summarize, formatErrors, billingReportUrl, renderText, renderHtml]
  test_paths:
    - scripts/vertex-usage-report/report.test.ts
  invariants:
    - Only project-wide aggregate counts are read from Cloud Monitoring; no per-teacher or per-request data.
    - Any HTTP response code outside 2xx counts as an error, and error codes are grouped by code.
    - Each window is queried with one alignment period equal to the window length (at least 60 seconds); sumPoints still adds every point returned.
    - The billing link is included only when the BILLING_ACCOUNT script property is set.
    - previewReport and sendWeeklyReport throw when GCP_PROJECT is not set; sendWeeklyReport throws without sending when REPORT_TO is not set.
    - installWeeklyTrigger deletes existing sendWeeklyReport triggers before creating the Monday 7 AM trigger, so re-running it does not add a second schedule.
  validation_commands:
    - bun test scripts/vertex-usage-report
verified:
  - by: openwiki/0.9.0
    at: 2026-12-21T08:08:32.552Z
sources:
  - id: openwiki-source-e63bde7e93caef957f70314b
    resource: repo://.github/workflows/psd-ci.yml
  - id: openwiki-source-065a385f7d3d5b82b1dcf653
    resource: repo://scripts/setup.sh
  - id: openwiki-source-f12c637b1e6c850b2766b08e
    resource: repo://scripts/vertex-usage-report/appsscript.json
  - id: openwiki-source-6d15ace140207c5a791de386
    resource: repo://scripts/vertex-usage-report/Code.gs
  - id: openwiki-source-4c25ee3564125479948f7e91
    resource: repo://scripts/vertex-usage-report/README.md
  - id: openwiki-source-f683739dc51217d126fec597
    resource: repo://scripts/vertex-usage-report/report.test.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-21T08:08:32.552Z" }
---

# Vertex AI usage report (Apps Script)

`scripts/vertex-usage-report/` is a small Google Apps Script (`Code.gs`) that summarizes how much LessonLens uses Gemini on Vertex AI. It is an operator tool: the person who runs it reads project-wide totals, so it can answer "how many requests and tokens, and how many failed" without touching the backend or any teacher data. It is not part of the backend runtime, is not installed by [setup.sh](deployment-and-release.md#district-bootstrap-scripts) (which does not reference it), is not built or deployed by the backend pipeline, and is not run by CI (see [Build, test and CI](build-test-ci.md)).

**Consult this page when** changing what the usage report counts, adding a window or metric, changing the weekly email or its trigger, or setting up the script for a new Cloud project.

## Why it exists and what it reads

The backend sends every Gemini call to Vertex AI through `createGeminiClient` in `CloudRunBackend/src/gemini-client.ts` (see [Cloud Run API](../backend/cloud-run-api.md#gemini-client-gemini-clientts-gcp-authts)). Google records those calls in Cloud Monitoring under `aiplatform.googleapis.com/publisher/online_serving/*`. The report reads two of those metrics for the Cloud project that runs the backend:

- `model_invocation_count`, grouped by `resource.label.model_user_id` (model) and `metric.label.response_code`.
- `token_count`, grouped by model and `metric.label.type`. Only `input` and `output` are counted; other token types are ignored.

The file header records that LessonLens moved to Vertex AI on 2026-09-28. The same date is repeated in `VERTEX_START_NOTE`, which is printed in both the text and HTML report, so usage before that date (on the retired AI Studio key) is not in these metrics. The design reads only aggregates, which fits the rule that the backend stores no user data (see the [architecture overview](../architecture/overview.md)). The report's output is aggregate too: per-model counts, error counts by response code, and token totals.

## Flow

The editor entry point `previewReport` only logs the report. The weekly path, `sendWeeklyReport`, runs the same pipeline and sends it by email. Both use `buildReport`.

```mermaid
flowchart TD
    A["previewReport run from the Apps Script editor"] --> C["getConfig_ requires GCP_PROJECT"]
    T["Monday 7 AM time trigger from installWeeklyTrigger"] --> S["sendWeeklyReport"]
    S --> R["getConfig_ also requires REPORT_TO"]
    R --> C
    C --> D["buildReport config and now"]
    D --> E["reportWindows: last 7 days, last 30 days, since July 1"]
    E --> F["fetchSeries model_invocation_count per window"]
    E --> G["fetchSeries token_count per window"]
    F --> H["summarize per-model requests, errors, errorsByCode, tokens"]
    G --> H
    H --> I["renderText and renderHtml"]
    I --> J["previewReport logs the text only"]
    I --> K["sendWeeklyReport calls MailApp sendEmail with body and htmlBody"]
```

Caption: `previewReport` never sends mail. `sendWeeklyReport` is the only code path that sends the HTML, and it runs only when the trigger installed by `installWeeklyTrigger` fires (or when someone runs it by hand from the editor).

## Responsibilities

| Symbol | Owns |
|---|---|
| `previewReport` | Editor entry point; logs `buildReport(...).text` without sending. |
| `sendWeeklyReport` | Builds the report and sends it with `MailApp.sendEmail` as `body` (text) and `htmlBody` (HTML) to `REPORT_TO`. Throws, without sending, when `REPORT_TO` is empty. |
| `installWeeklyTrigger` | Deletes existing `sendWeeklyReport` triggers, then creates a weekly time trigger for Monday at hour 7 in the script's time zone. |
| `getConfig_` | Reads `GCP_PROJECT` (required, throws otherwise), plus `BILLING_ACCOUNT` and `REPORT_TO` (both optional here, checked by their users). All three live in Script Properties and stay out of the public repo. |
| `reportWindows(now)` | Three windows. "Since July 1" uses July of the current year when `now` is July or later, otherwise July of the previous year (school year to date). |
| `reportSubject(now)` | Email subject: `LessonLens Vertex usage — week ending <local date>`. |
| `fetchSeries(project, metric, groupBy, start, end, fetchFn?)` | Builds the Monitoring `timeSeries` query (`ALIGN_SUM`, `REDUCE_SUM`, one alignment period equal to the window length, minimum 60 s) and follows `nextPageToken`. `fetchFn` is injected by tests. |
| `fetchJson_` | The only code that calls `UrlFetchApp` and `ScriptApp.getOAuthToken()`. Sends `X-Goog-User-Project` so the call bills to the LessonLens project, and throws on any non-200 response. |
| `sumPoints` | Adds `int64Value` across a series' points. |
| `summarize(invocations, tokens)` | Per-model totals. Non-2xx codes (`/^2\d\d$/` does not match) add to `errors` and `errorsByCode`. A missing model label becomes `unknown`. |
| `formatErrors`, `formatNumber`, `formatDate` | Presentation. Dates use the script's local day (`appsscript.json` sets `America/Los_Angeles`), not UTC. |
| `billingReportUrl` | Cloud Billing cost report grouped by SKU, scoped to one project. |
| `renderText`, `renderHtml` | Output; HTML escapes model names and labels. |

The file ends with a `module.exports` guard so Bun tests can load the pure functions and the mail and trigger functions; Apps Script has no `module`, so the guard is inert there.

## Delivery and scheduling

- The weekly email is the only delivery path. The HTML body is consumed by `MailApp.sendEmail`, so it is no longer an unused output.
- Recipients come only from the `REPORT_TO` script property (comma-separated). Nothing in the repository sets it.
- The trigger is installed by running `installWeeklyTrigger` once. Re-running it replaces the schedule instead of adding a second one.
- The job runs as the account that set up the script. If that account loses Monitoring or Billing access, or the script's trigger permissions, the weekly email stops; Apps Script emails the script owner when a scheduled run fails.

## Setup and running

From the README:

1. Create the Apps Script project in the editor (clasp sign-in is blocked by district policy). Paste `Code.gs` over the default file and replace the manifest with `appsscript.json`, which declares the time zone and OAuth scopes `monitoring.read`, `script.external_request`, `script.send_mail` and `script.scriptapp`.
2. In Project Settings > Script Properties, set `GCP_PROJECT`, `BILLING_ACCOUNT` (cost link only) and `REPORT_TO`.
3. Run `previewReport` and approve the permissions. The report appears in the execution log.
4. Run `sendWeeklyReport` once to confirm the email arrives.
5. Run `installWeeklyTrigger` once to schedule the Monday 7 AM email.

The person running it needs Monitoring Viewer and `serviceusage.services.use` on the project (the script bills its Monitoring calls to that project), and Billing Account Viewer on the billing account (for the cost link to open). After changing `Code.gs` in the repo, paste it into the editor again; the repo copy does not update the deployed script by itself.

## Tests and validation

`scripts/vertex-usage-report/report.test.ts` loads `Code.gs` into a `vm` sandbox with a `module` object, so the tests run against the real file. Validation: `bun test scripts/vertex-usage-report` from the repository root.

**The suite runs only locally; it is not part of CI.** `report.test.ts` is run by hand with `bun test scripts/vertex-usage-report`. The only pull-request workflow that runs tests is `.github/workflows/psd-ci.yml`: its single job `psd-ci` calls the org reusable CI workflow with `working-directory: CloudRunBackend`, so the CI gate covers only the Cloud Run backend. The workflow's comments state that no repo-specific gate jobs exist. A change under `scripts/vertex-usage-report/` can therefore pass CI without these tests running. Run the suite locally whenever you change this folder.

Behavior matrix, by `describe` block:

- `reportWindows`: window starts are exactly 7 and 30 days before `now`; "since July 1" is this year's July after June and last year's before it (`since July 1 uses this year after July`, `since July 1 uses last year before July`).
- `summarize`: non-2xx counts as errors and totals sum all points (`counts non-2xx codes as errors and sums all points`); models stay separate and non-input/output token types are ignored (`keeps models apart and ignores other token types`); no series means no models.
- `formatErrors`: `shows count, rate and codes` and `zero errors is just 0`.
- `formatting`: `numbers get thousands separators` and `dates use the local day, not UTC`.
- `fetchSeries`: `sends the aggregation query and follows pages` checks the filter, alignment period, group-by fields and `pageToken` on the second request.
- `fetchJson_`: `bills the call to the LessonLens project` checks the `X-Goog-User-Project` header; `throws with the HTTP status on an error`.
- `sendWeeklyReport`: `emails the text and HTML report to REPORT_TO`; `stops without sending when REPORT_TO is not set`; `subject names the local date` (for `reportSubject`).
- `installWeeklyTrigger`: `replaces an earlier weekly trigger and schedules Mondays at 7`.
- `buildReport`: `reports each window and the billing link`; `a window with no traffic says so and skips the link without an account`; `escapes model names in HTML`.

Fixture rule: the test file uses 8-digit numbers to avoid the 7-digit student-number pattern that the secret scan flags (see the guardrails in [deployment and release](deployment-and-release.md#guardrails)).

## Change recipes

- **Add a metric or window.** Extend `reportWindows` or add a `fetchSeries` call in `buildReport`, then update `summarize` and the renderers. Add a case to `report.test.ts` that fixes the new window boundary or series shape, and keep the `/^2\d\d$/` error rule in `summarize` unchanged unless the error definition changes deliberately.
- **Change error classification.** Edit the `/^2\d\d$/` check in `summarize` and the matching test `counts non-2xx codes as errors and sums all points`.
- **Change the weekly email or schedule.** Edit `sendWeeklyReport`, `reportSubject` or `installWeeklyTrigger`, and update the matching `sendWeeklyReport` and `installWeeklyTrigger` tests. Any new recipient or extra content must be reviewed against the aggregate-only design: the email is the only place this report leaves the operator's editor.
- **Add another delivery channel.** Not present. It would need the same review of what the recipient may see.

Scope boundaries: this page covers only the Apps Script. Gemini behavior, Vertex location and the metrics' source are in [Cloud Run API](../backend/cloud-run-api.md); deploying the backend is in [deployment and release](deployment-and-release.md).
