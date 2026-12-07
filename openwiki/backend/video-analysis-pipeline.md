---
type: Workflow
title: Video analysis pipeline (Cloud Storage + Vertex AI)
description: How lesson videos travel from the Mac to Gemini - 720p compression, backend-issued Cloud Storage resumable upload, ownership-checked /analyze/video on Vertex AI, and deletion of the uploaded object once analysis has started. Covers the failure paths in analyze-video.ts and which rejections leave the object in the bucket.
tags: [video, vertex-ai, cloud-storage, privacy, upload]
openwiki:
  roles: [workflow, integration]
  change_kinds: [upload, ownership-check, lifecycle]
  source_paths:
    - CloudRunBackend/src/video-storage.ts
    - CloudRunBackend/src/routes/upload.ts
    - CloudRunBackend/src/routes/analyze-video.ts
    - LessonLens/LessonLens/Features/Analysis/VideoAnalysisService.swift
    - LessonLens/LessonLens/Features/Analysis/VideoCompressionService.swift
  symbols: [createVideoStorage, userHash, VideoStorage.isOwnedBy, videoMetadataFor, LONG_VIDEO_SECONDS, analyzeFromCloudStorage, VideoAnalysisService.analyzeVideo]
  test_paths:
    - CloudRunBackend/tests/video-routes.test.ts
    - CloudRunBackend/tests/video-storage.test.ts
    - LessonLens/LessonLensTests/VideoAnalysisServiceTests.swift
  invariants:
    - A caller can only analyze objects under uploads/<sha256(userId)[0..32]>/ that match <uuid>.<ext>; foreign or malformed names get 404 before any Cloud Storage or Vertex call.
    - Once a request reaches analyzeFromCloudStorage, the uploaded object is deleted in a finally block whether analysis succeeded or failed. Requests rejected earlier (auth, rate limit, validation, ownership) do not delete it.
    - Video is analyzed on Vertex AI from its gs:// URI; the video route is the only route that sends video bytes to the model.
  validation_commands:
    - cd CloudRunBackend && bun test tests/video-routes.test.ts tests/video-storage.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-9a9d31af9fa9ad3b4facb124
    resource: repo://CloudRunBackend/src/gemini-error.ts
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-b4e27e927e55e72a82bedbeb
    resource: repo://CloudRunBackend/src/routes/analyze-video.ts
  - id: openwiki-source-59e278dc5446a9da032a7b87
    resource: repo://CloudRunBackend/src/routes/upload.ts
  - id: openwiki-source-24501bc19559b7de7ae7c066
    resource: repo://CloudRunBackend/src/video-storage.ts
  - id: openwiki-source-ec6d502cea1e0eace87ecaeb
    resource: repo://CloudRunBackend/tests/video-routes.test.ts
  - id: openwiki-source-3c4c89801cafeaacc85d6dbf
    resource: repo://CloudRunBackend/tests/video-storage.test.ts
  - id: openwiki-source-3e4f534a90641bc31231dd07
    resource: repo://LessonLens/LessonLens/Features/Analysis/VideoAnalysisService.swift
  - id: openwiki-source-81080e5d1aa16fd0b751cd95
    resource: repo://LessonLens/LessonLens/Features/Analysis/VideoCompressionService.swift
  - id: openwiki-source-35b931922426bb9666739ed8
    resource: repo://LessonLens/LessonLens/Features/Legal/TermsAndPrivacyView.swift
  - id: openwiki-source-b92153c59c6378d6bcdc477a
    resource: repo://LessonLens/LessonLensTests/VideoAnalysisServiceTests.swift
  - id: openwiki-source-065a385f7d3d5b82b1dcf653
    resource: repo://scripts/setup.sh
  - id: openwiki-source-0e9ce1f07adad66fb0a62ada
    resource: repo://shared/prompts/builder.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Video analysis pipeline

Video is the only lesson *media* that leaves the Mac; transcripts and other text go to the text-analysis and chat routes instead (see [architecture overview](../architecture/overview.md)). The design goal, stated in the README privacy promise and the `video-storage.ts` header, is that the video sits in a private temporary bucket in the district's own Google Cloud project, is readable only by Vertex AI, carries no user details in its name, and is deleted as soon as analysis finishes. The code enforces the naming, ownership and delete-after-analysis parts. Bucket privacy, IAM and the 1-day lifecycle rule are set up by `scripts/setup.sh`, not by the backend, so the backend cannot check them at runtime.

This page extends the [Cloud Run API](cloud-run-api.md); the app side is described in [lesson workflow](../app/lesson-workflow.md). The former Gemini Files API upload path has been removed from both the backend and the app; an app build that still sends `geminiFileName` is rejected (see below).

## End-to-end sequence (current path)

```mermaid
sequenceDiagram
    participant App as VideoAnalysisService
    participant API as Cloud Run API
    participant GCS as Cloud Storage bucket
    participant V as Vertex AI
    App->>App: compress to 720p MP4 (temp copy)
    App->>API: POST /upload/initiate/gcs {contentType, fileSize}
    API->>GCS: start resumable upload (uploads/hash/uuid.ext)
    API-->>App: {uploadUrl, objectName}
    App->>GCS: PUT file (streamed from disk)
    App->>API: POST /analyze/video {gcsObject, techniques, durationSeconds}
    API->>API: isOwnedBy(userId, gcsObject)
    API->>GCS: GET metadata (content type)
    API->>V: generateContent(fileData gs:// URI + prompt)
    V-->>API: JSON analysis
    API->>GCS: DELETE object (finally)
    API-->>App: snake_case analysis
    App->>App: delete local compressed copy
```

1. **Compression (app)** - `VideoCompressionService.compressForUpload` exports a 720p MP4 (`AVAssetExportPreset1280x720`) into `tmp/LessonLensUploads` under a new UUID name; the original recording is never modified. `VideoAnalysisService` rejects an empty result (`compressionFailed`) or one over 2 GB (`compressedTooLarge`; `maxUploadSize`). Progress: compression fills 0-30% of the upload bar, upload 30-100%.
2. **Initiate** - `POST /upload/initiate/gcs` (`routes/upload.ts`) returns 503 when no bucket is configured, then requires `contentType` and `fileSize`, an allowed type (`video/mp4`, `video/quicktime`, `video/x-m4v`, `video/webm`) and `fileSize` at most 2 GB (`MAX_FILE_SIZE`). The client's file name is ignored: `videoStorage.newObjectName` builds `uploads/<userHash>/<uuid>.<ext>`, and the backend starts the resumable session and returns `{uploadUrl, objectName}`.
3. **Upload** - the app PUTs the file directly to the returned session URL with `URLSession.upload(for:fromFile:)`. The backend is not in this step. If the PUT fails, the app throws `uploadFailed` and never calls `/analyze/video`, so the object stays in the bucket until the lifecycle rule removes it.
4. **Analyze gate** - `POST /analyze/video` (`routes/analyze-video.ts`) runs these checks in order before any Cloud Storage call (see [failure handling](#failure-handling-in-analyze-videots) for the status codes):
   - session check (`verifySession`, 401);
   - per-user rate limit under `rate:video:<userId>` (default 5 per hour, `VIDEO_RATE_LIMIT_PER_HOUR`; 429 with `retry_after`). The counter is taken before the body is parsed, and it is in-process memory that resets on restart;
   - JSON parse, then `gcsObject` and a non-empty `techniques` list (400 `Missing gcsObject or techniques`; a request with only the old `geminiFileName` lands here);
   - `videoStorage` configured (503 otherwise);
   - `isOwnedBy(userId, gcsObject)` (404 `Upload not found` if not the caller's);
   - at most 20 techniques, then `checkTechniques` for the per-field caps in [input size limits](input-limits.md) (400).
5. **Analyze from Cloud Storage** - `analyzeFromCloudStorage` calls `getObject` (404 if missing), rejects a stored content type that is not in `VIDEO_EXTENSIONS` (400 `Unsupported video type`), and then sends one Vertex `generateContent` request with a `fileData` part (`gs://<bucket>/<object>`), the prompt, `temperature` 0.4, `maxOutputTokens` 8192 and `responseMimeType: application/json`. The same shared Gemini client serves text and chat; no other route sends video bytes to the model.
6. **Long videos** - when the app sends `durationSeconds` above `LONG_VIDEO_SECONDS` (45 min), `videoMetadataFor` adds `videoMetadata: {fps: 0.5}`. The code comment estimates this saves about a third of input tokens on mostly static lessons. Non-numeric or missing values use Vertex's default.
7. **Cleanup** - the `finally` block in `analyzeFromCloudStorage` calls `deleteObject`; a 404 counts as success, and any other delete error is only logged, so the client response is unchanged. The bucket's 1-day lifecycle rule is only a backstop.

## Ownership and object naming

- `userHash` is the first 32 hex characters of `sha256(userId)`, and `userFolder` is `uploads/<userHash>/`. The object name is `<folder><uuid>.<ext>`, with the extension taken from `VIDEO_EXTENSIONS`. The name therefore never contains the user ID or the client's file name.
- `isOwnedBy` is the only ownership check. It requires the exact caller folder as a prefix and then matches the remainder against a strict `<uuid>.(mp4|mov|m4v|webm)` pattern. This rules out other users' folders, `..` segments, nested paths and other extensions.
- The check runs before `getObject`, and a failing check returns 404 with no Cloud Storage or Vertex calls. Because no delete happens on that path, another user's object is never removed by a request from someone else.

## Failure handling in analyze-video.ts

`analyzeFromCloudStorage` wraps the Storage read, the Vertex call and the response formatting in one `try`. The `catch` turns any thrown error into a 500, and the `finally` deletes the object in every case that reaches it.

| Condition | Response | Object deleted? |
|---|---|---|
| Missing session, rate limit exceeded, invalid JSON, missing `gcsObject`/`techniques` | 401 / 429 / 400 | No (not reached) |
| Bucket not configured | 503 | No |
| Not owned by caller, or technique limits exceeded | 404 / 400 | No |
| `getObject` returns null (already gone) | 404 `Upload not found` | Delete attempted; 404 counts as success |
| Stored content type not a video type | 400 `Unsupported video type` | Yes |
| Vertex returns non-OK | 502 `{error, status}`, where `status` is Vertex's HTTP status (from `describeGeminiError`) | Yes |
| Vertex returns no candidates (safety block or empty) | 502 `Video analysis blocked or failed`, no `status` field | Yes |
| Candidate has no text | 502 `Empty response from analysis service`, no `status` | Yes |
| Reply text is not parseable JSON | 502 `Invalid response format from analysis service`, no `status` | Yes |
| Any thrown error (Storage non-404 error, network failure) | 500 `Video analysis failed` | Delete attempted in `finally` |

Delete failures are logged (`Failed to delete uploaded video`) and never change the response. The `Video analysis blocked` and other body-level 502s carry no `status`, so the app maps them to a service error, not to `videoRejected` (see below).

Server-side logs follow the same privacy rule as the other Gemini routes: `describeGeminiError` logs only the HTTP status and Gemini's enum-style reasons, and the unparseable-reply path logs only the error name and reply length, so video analysis content is not written to logs.

## Error contract with the app

`VideoAnalysisService.handleAnalysisResponse` maps the backend reply:

- 200 -> parsed `Analysis`;
- 429 -> `rateLimited`;
- 401/403 -> `apiError` with "Authentication failed";
- 502 whose body has `status == 400` -> `videoRejected` (for example, video too long for the model);
- any other 502 and all 5xx -> `serviceUnavailable`.

`VideoAnalysisError.offersTranscriptFallback` is true for `compressionFailed`, `compressedTooLarge` and `videoRejected`. Those cases make `RecordingDetailView` offer an inline "analyze from transcript" option instead of an alert. The other errors do not offer it. Keep these in sync with the backend if you change status codes; `VideoAnalysisServiceTests` pins the mapping.

## App-side lifecycle and cancellation

- The app deletes its local 720p copy in a `defer` after every attempt, including failures and cancellation.
- `cancelAnalysis` cancels the compressor's export session and the analysis task, then resets state. It does not call any backend delete. There is no client-facing delete route: `upload.ts` exposes only `/initiate/gcs`, and `analyze-video.ts` exposes only `POST /` and `GET /rate-limit`.
- Consequently the only deletion paths are the backend `finally` after analysis begins and the bucket lifecycle rule. An upload that never reaches `/analyze/video` (failed PUT, app quit, cancel between upload and analyze) is removed only by the lifecycle rule.

## Cleanup and retention

- `scripts/setup.sh` Step 5 creates or updates the bucket with uniform bucket-level access, public access prevention, zero soft-delete, a 1-day `Delete` lifecycle rule, and `roles/storage.objectAdmin` for the runtime service account. A bucket created by hand may lack the lifecycle rule, and the backend does not check for it.
- The in-app Terms text (`TermsAndPrivacyView`) says the bucket "automatically deletes any upload within about two days". That does not match the 1-day rule in `setup.sh`; see [settings and legal](../app/settings-and-legal.md). Confirm the intended retention with legal review before changing either side.

## Retired Gemini Files API path

Earlier versions used the Gemini Files API (`/upload/initiate`, `/upload/status`, `DELETE /upload/:fileName` and `/analyze/video` with `geminiFileName`). That code, its `gemini-files.ts` module and its `legacy-video-routes.test.ts` suite are gone from the repository. Do not reintroduce a `geminiFileName` path. The app's `VideoAnalysisServiceTests` asserts that the request body never contains `geminiFileName`. The root `README.md` endpoint table still says `/analyze/video` serves "Gemini Files API for older apps"; that statement is stale and the source above is authoritative.

## Configuration

- `VIDEO_BUCKET` is read in `src/index.ts`. When it is empty, `videoStorage` is `null`, and both `/upload/initiate/gcs` and `/analyze/video` return 503.
- `VIDEO_RATE_LIMIT_PER_HOUR` defaults to 5; `GEMINI_VIDEO_MODEL` selects the model for video calls; `VERTEX_LOCATION` is shared with the other Vertex routes.
- The `/analyze/*` body cap in `src/index.ts` also applies to `/analyze/video`, so the JSON request is capped at the prompt-route body limit.

## Invariants and watch-outs

- Ownership is derived solely from the object name. Never accept a client-supplied object name without `isOwnedBy`.
- Only requests that reach `analyzeFromCloudStorage` delete their object. A rejected request (for example, one that fails the technique limits) leaves its own upload in the bucket until the lifecycle rule removes it.
- Do not log video analysis content. `formatVideoAnalysis` and the Gemini error helpers log only sizes, statuses and enum fields.
- Video output reuses the text-analysis response schema (`RESPONSE_SCHEMA_*` in [shared prompts](shared-prompts.md)), and the route maps it to snake_case keys, so one Swift decoder shape serves both.
- The rate limiter is in-process: a restart or a second instance resets the video count.

## Tests

| Behaviour | Test location |
|---|---|
| `/upload/initiate/gcs` returns session URL + caller-folder object name; validation rejects unsupported types and oversize files before Storage is called | `tests/video-routes.test.ts` > `POST /upload/initiate/gcs` |
| `/analyze/video` with `gcsObject`: Vertex gets the `gs://` URI, the object is deleted on success | `tests/video-routes.test.ts` > `sends the gs:// video to Vertex, ...` |
| Another user's object returns 404 with no Storage or Vertex call (so nothing is deleted) | `tests/video-routes.test.ts` > `another user's object is not found ...` |
| A Vertex rejection returns 502 with Vertex's status and the object is still deleted | `tests/video-routes.test.ts` > `a Vertex rejection ... is still deleted` |
| Missing upload returns 404 without Vertex | `tests/video-routes.test.ts` > `a missing upload returns 404 ...` |
| Long videos (over 45 min) get `fps: 0.5`; short, missing or string lengths use the default | `tests/video-routes.test.ts` > `long videos are sampled at 0.5 fps ...` |
| Old `geminiFileName` request rejected with 400 before Vertex | `tests/video-routes.test.ts` > `an older app sending geminiFileName ...` |
| Object-name format, ownership predicate (folder, `..`, non-UUID, extension, extra path), `gs://` URI, Storage REST calls, 404-as-success on delete | `tests/video-storage.test.ts` > `object names`, `Cloud Storage requests` |
| Swift request body (rounded `durationSeconds`, no `geminiFileName`), error mapping and transcript-fallback flags | `LessonLensTests/VideoAnalysisServiceTests.swift` |

No test covers a pre-analysis rejection of the caller's own object (for example, the technique-limit 400) to confirm that the object is left for the lifecycle rule. Run Swift tests only when the app side changes (macOS runner required; see [build, test and CI](../operations/build-test-ci.md)).
