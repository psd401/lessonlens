---
type: Module
title: Backend input size limits (input-limits.ts)
description: Per-field size caps, the route-level count and transcript constants, and the 2 MiB, 16 KiB and 4 MiB body caps that the Cloud Run backend applies to user content before any Gemini call - which limit each route enforces, how the 400 and 413 errors are shaped, why oversized input is rejected rather than truncated, and which tests pin each cap.
tags: [backend, validation, limits, security, cost-control, gemini, body-size]
openwiki:
  roles: [architecture, testing]
  change_kinds: [input-validation, limits, public-api]
  source_paths:
    - CloudRunBackend/src/input-limits.ts
    - CloudRunBackend/src/index.ts
    - CloudRunBackend/src/routes/analyze.ts
    - CloudRunBackend/src/routes/analyze-video.ts
    - CloudRunBackend/src/routes/chat.ts
    - CloudRunBackend/src/routes/upload.ts
  symbols: [LIMITS, MAX_BODY_BYTES, AUTH_MAX_BODY_BYTES, SERVER_MAX_BODY_BYTES, checkTechniques, checkPauseData, checkChatFields, LimitError]
  test_paths:
    - CloudRunBackend/tests/input-limits.test.ts
  invariants:
    - Oversized user content is rejected with 400 (field caps and count constants) or 413 (body caps), never truncated, so the model never sees a silently cut transcript or technique.
    - Field caps run before any Gemini call; rejected requests make zero outbound generateContent calls.
    - The 2 MiB body cap is route middleware on /analyze/* and /chat/* registered in src/index.ts, so it runs before the route handler's auth and rate-limit code.
    - The 16 KiB body cap is route middleware on /auth/* and the 4 MiB Bun server cap applies to every route, including routes with no bodyLimit.
    - Any new request field that reaches a prompt needs a cap.
    - A request at every cap (20 techniques at max field sizes, 50 chat messages at 16,000 characters) is accepted.
  validation_commands:
    - cd CloudRunBackend && bun test tests/input-limits.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-d7d92599d8053b2c0c4ba2ac
    resource: repo://CloudRunBackend/src/input-limits.ts
  - id: openwiki-source-b4e27e927e55e72a82bedbeb
    resource: repo://CloudRunBackend/src/routes/analyze-video.ts
  - id: openwiki-source-7697fd184e612d891a1d2779
    resource: repo://CloudRunBackend/src/routes/analyze.ts
  - id: openwiki-source-f8880910122b5e011b11ed1a
    resource: repo://CloudRunBackend/src/routes/chat.ts
  - id: openwiki-source-59e278dc5446a9da032a7b87
    resource: repo://CloudRunBackend/src/routes/upload.ts
  - id: openwiki-source-8ed08887fbe36c7ba512621d
    resource: repo://CloudRunBackend/tests/input-limits.test.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Backend input size limits

`CloudRunBackend/src/input-limits.ts` is the backend's cost and abuse guard for prompt content (review finding SEC-05). The routes cap counts (techniques, pauses, chat messages) and transcript length with constants in the handlers; this module caps the strings inside those requests and the pause-data shape, so one authenticated request cannot make an oversized Gemini call. The module's header documents the sizing: the bundled techniques (58 across 7 frameworks, see [frameworks and techniques](../app/frameworks-and-techniques.md)) fit well within the caps, and the largest possible prompt is estimated at about 340k characters for `/analyze` and about 1M for `/chat`.

It belongs to the [Cloud Run API](cloud-run-api.md): the prompt routes call these checkers before they build a prompt with [shared prompts](shared-prompts.md). The body caps are registered in `src/index.ts`, outside the route files.

**Consult this page when** adding a field to a prompt route, raising a size limit, or changing what the app sends (the app-side sizes the caps were sized against).

## Limits

`LIMITS` is an `as const` object of character or item counts:

| Key | Limit | Applied to |
|---|---|---|
| `techniqueId`, `techniqueName` | 100 | `techniques[i].id`, `.name` |
| `techniqueDescription` | 1,500 | `techniques[i].description` |
| `techniqueListItems` | 12 items | `lookFors`, `exemplarPhrases` count |
| `techniqueListItem` | 300 | each look-for and exemplar phrase |
| `pauseText` | 300 | `pauseData.pauses[i].precedingText` / `followingText` |
| `chatMessage` | 16,000 | `messages[i].content` |
| `analysisSummary` | 40,000 | chat `analysis_summary` (required) |
| `techniqueEvaluationsSummary` | 40,000 | chat `technique_evaluations_summary` (optional) |
| `reflectionSummary` | 20,000 | chat `reflection_summary` (optional) |
| `techniqueNames`, `techniqueNameEntry` | 20 items, 100 each | chat `technique_names` |

Outside `LIMITS`, the module exports three body caps:

- `MAX_BODY_BYTES` is `2 * 1024 * 1024`, the total body cap for `/analyze/*` and `/chat/*`. `src/index.ts` registers it with Hono's `bodyLimit` middleware, which returns `{error: 'Request body too large', maxBytes}` with status 413. Because `/analyze/video` falls under `/analyze/*`, it gets the same cap.
- `AUTH_MAX_BODY_BYTES` is `16 * 1024`, the cap for the unauthenticated `/auth/*` routes. Their bodies hold one token, so `src/index.ts` registers a second `bodyLimit` with the same 413 shape and `maxBytes: AUTH_MAX_BODY_BYTES`.
- `SERVER_MAX_BODY_BYTES` is `2 * MAX_BODY_BYTES` (4 MiB). The default export of `src/index.ts` passes it as Bun's `maxRequestBodySize`, which applies to any route, including routes without a `bodyLimit` such as `/upload`. It is set above `MAX_BODY_BYTES` so the route middleware answers first with its JSON 413.

The transcript and count limits are not in `LIMITS`. They are literal constants inside the route handlers: a 100,000-character transcript cap in `routes/analyze.ts` and `routes/chat.ts`, a 20-technique cap in `routes/analyze.ts` and `routes/analyze-video.ts`, a 100-pause cap in `routes/analyze.ts`, and a 50-message cap in `routes/chat.ts`. Changing any of them means editing the handler, not `LIMITS`.

## How the checkers run

Each checker returns `null` when the input fits, or a `LimitError` (`{error, field, maxLength?, maxItems?}`) that the route sends back as a 400 JSON body. `checkString` reports `Missing field` for absent required values, `Field must be a string` for wrong types, and `Field too large`. `checkStringList` reports `Field must be a list` and `Too many items`. The `field` value is the path to the offending value, such as `techniques[0].description` or `messages[3].content`. Comparisons are inclusive: a value exactly at its cap passes.

`checkPauseData` also type-checks the numeric pause fields (`summary.count`, `averageDuration`, `maxDuration`, `totalPauseTime`, and each pause's `startTime`, `endTime`, `duration`) and returns `Field must be a number` for anything else. Its source comment gives the reason: a string in a numeric slot would pass through `.toString()` into the prompt without a length cap.

| Route | Order inside the handler (after the middleware) | Checker |
|---|---|---|
| `POST /analyze` | auth -> text rate limit -> JSON parse -> required fields -> transcript, technique and pause count constants -> field caps | `checkTechniques(techniques) ?? checkPauseData(pauseData)` |
| `POST /analyze/video` | auth -> video rate limit -> JSON parse -> required fields, storage configured, `gcsObject` ownership -> technique count (20) -> field caps | `checkTechniques(techniques)` (see [video analysis pipeline](video-analysis-pipeline.md)) |
| `POST /chat` | auth -> chat rate limit -> JSON parse -> required fields -> transcript and message-count constants -> field caps | `checkChatFields({...})` |

```mermaid
flowchart TD
    A["Request to /analyze/* or /chat/*"] --> B{"Body over 2 MiB?"}
    B -- yes --> C["413 Request body too large"]
    B -- no --> D["Route handler: auth and rate limit"]
    D --> E{"Count and transcript constants pass?"}
    E -- no --> F["400 with error and limit value"]
    E -- yes --> G{"Field caps pass?"}
    G -- no --> H["400 LimitError with field path"]
    G -- yes --> I["Build prompt and call Gemini"]
```

Caption: the order a prompt request passes through before any Gemini call. The rate-limit check runs before JSON parsing in each handler, so a request that later fails validation has already used a rate-limit slot.

`/chat` does not pass `transcript` through a checker; the only check is the `transcript.length` comparison in the handler. The same is true of `/analyze`. A non-string transcript therefore skips the type check that `checkString` would apply to the other fields.

## Invariants

- **Reject, do not truncate.** The module header states that a silently cut transcript or technique would corrupt the analysis. Every checker returns an error; none trims.
- **No Gemini call on rejection.** Tests assert that the fake `fetch` counter stays at 0 for every rejected case.
- **Body caps precede handler logic.** Because the `bodyLimit` middleware is registered in `src/index.ts`, an oversized body gets 413 before `verifySession` or `checkRateLimit` runs.
- **Limits are inclusive.** A field exactly at its cap is accepted (`20 techniques at every cap are accepted`, `a request at every cap is accepted`).
- **Checkers do not validate roles.** `checkChatFields` checks `messages[i].content` only; the `role` string is not validated here.
- **Every new prompt field needs a cap.** A request field that reaches a prompt must have a `LIMITS` entry or a checker call in its route; see the change recipes below.

## Tests

`CloudRunBackend/tests/input-limits.test.ts` imports `../src/index` through `./test-env` and posts real requests with a per-request JWT. Its fake `fetch` answers the metadata server and counts Gemini calls. The suites are:

- `/analyze field caps`: oversized technique description, too many look-fors, a non-string technique name, oversized pause text, pause-data type checks (string count, list count, missing summary, string duration), well-formed pause data accepted, and the maxed 20-technique acceptance case.
- `/analyze/video field caps`: an oversized technique name is rejected before Gemini (the request uses a `gcsObject` the caller owns, so the ownership check passes first).
- `/chat field caps`: oversized message, messages that are not a list, oversized analysis summary and reflection, and the at-every-cap acceptance case.
- `/auth body cap`: a body over 16 KiB gets 413 on `/auth/validate` and `/auth/refresh`, and a token-sized body still reaches the handler.
- `server body cap`: the default export's `maxRequestBodySize` is above `MAX_BODY_BYTES` and below 128 MiB, and a live `Bun.serve` with the exported config returns 413 for an oversized body on `/upload/initiate/gcs`, a route with no `bodyLimit`.
- `total body cap`: a body of `MAX_BODY_BYTES` characters gets 413 on both `/analyze` and `/chat`.

Coverage of each cap by this file:

| Cap | Enforced in | Covered by |
|---|---|---|
| `techniqueId` (100) | `/analyze`, `/analyze/video` | Acceptance at cap only (`20 techniques at every cap are accepted`) |
| `techniqueName` (100) | `/analyze`, `/analyze/video` | Rejection in `/analyze/video field caps`; acceptance at cap |
| `techniqueDescription` (1,500) | `/analyze` | Rejection (`an oversized technique description is rejected before Gemini`); acceptance at cap |
| `techniqueListItems` (12) | `/analyze` | Rejection of 13 look-fors (`too many look-fors is rejected`); acceptance at cap |
| `techniqueListItem` (300) | `/analyze` | Acceptance at cap only |
| `pauseText` (300) | `/analyze` (`checkPauseData`) | Rejection (`oversized pause text is rejected`) |
| pause numeric fields | `/analyze` (`checkPauseData`) | Rejections for a string `count`, a list `count`, a missing `summary`, and a string `duration`; acceptance of well-formed data |
| `chatMessage` (16,000) | `/chat` | Rejection (`an oversized message is rejected before Gemini`); acceptance at cap |
| `analysisSummary` (40,000) | `/chat` | Rejection (`an oversized summary is rejected`); acceptance at cap |
| `techniqueEvaluationsSummary` (40,000) | `/chat` | Acceptance at cap only |
| `reflectionSummary` (20,000) | `/chat` | Rejection (`an oversized reflection is rejected`); acceptance at cap |
| `techniqueNames` (20 items) and `techniqueNameEntry` (100) | `/chat` | Acceptance at cap only |
| `MAX_BODY_BYTES` (2 MiB) | `/analyze/*`, `/chat/*` | `total body cap` |
| `AUTH_MAX_BODY_BYTES` (16 KiB) | `/auth/*` | `/auth body cap` |
| `SERVER_MAX_BODY_BYTES` (4 MiB) | every route, via Bun | `server body cap` |
| Transcript length (100,000), technique count (20), pause count (100), message count (50) | route handlers | No rejection case in this file. The maxima are accepted in `20 techniques at every cap are accepted` (transcript 100,000, 20 techniques) and `a request at every cap is accepted` (50 messages); the `total body cap` case uses an oversized body, not a count. |

Run this suite whenever you change a cap; it is the only focused check of these limits. Changes to the count or transcript constants in the handlers should add rejection cases, because this file does not reject them today.

## Change recipes

- **Add a capped field.** Add a key to `LIMITS`, call the matching checker in the route (or extend `checkTechniques`, `checkPauseData` or `checkChatFields`), and add two tests: a rejection that asserts the `field` path and zero Gemini calls, and an acceptance case at the cap. Any new request field that reaches a prompt needs this cap before it is sent to Gemini.
- **Raise a limit.** First confirm the app still sends content within the new size; the module header records the bundled technique sizes the caps were chosen from. Then recompute the worst-case prompt estimate in the header and check the request-body implication: `MAX_BODY_BYTES` must stay larger than the sum of field caps the route can receive. `SERVER_MAX_BODY_BYTES` is derived from `MAX_BODY_BYTES`, so raising the route cap also raises the server cap.
- **Change a count or transcript constant.** Edit the constant in `routes/analyze.ts`, `routes/analyze-video.ts` or `routes/chat.ts`; these are not in `LIMITS`, so `LIMITS` alone will not change them.

Scope boundaries: rate limiting (per-user counts, in-process store) is in [Cloud Run API](cloud-run-api.md); prompt escaping of user content inside data tags is in [shared prompts](shared-prompts.md) (SEC-06), not in this module; the 2 GB video file cap is enforced twice but is not in `LIMITS`: the app rejects an oversized compressed copy in `VideoAnalysisService` (`compressedTooLarge`, `maxUploadSize`), and the backend rejects a `fileSize` above its `MAX_FILE_SIZE` (2 GB) with a 400 in `POST /upload/initiate/gcs` (`routes/upload.ts`), see [video analysis pipeline](video-analysis-pipeline.md).

Validation: `cd CloudRunBackend && bun test tests/input-limits.test.ts` for a focused check; run `bun test` for the full backend suite only when a shared type or route wiring changes. The [build, test and CI](../operations/build-test-ci.md) page lists the whole suite.
