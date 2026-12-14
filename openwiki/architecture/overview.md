---
type: Architecture Overview
title: LessonLens system architecture and product invariants
description: End-to-end view of the three-part LessonLens system (macOS app, Cloud Run Gemini proxy on Vertex AI, shared prompt module), its analyze and video request flows, and the non-negotiable invariants (no backend user data, Vertex AI only, on-device transcription, domain lock, coaching-not-evaluation copy, no infrastructure identifiers in public source).
tags: [architecture, privacy, data-flow, invariants, gemini, vertex-ai]
openwiki:
  roles: [architecture]
  change_kinds: [cross-system, privacy, api-contract]
  source_paths:
    - AGENTS.md
    - README.md
    - LessonLens/LessonLens/App/ServiceContainer.swift
    - LessonLens/LessonLens/Features/Authentication/AuthService.swift
    - CloudRunBackend/src/index.ts
    - CloudRunBackend/src/routes/auth.ts
    - CloudRunBackend/src/routes/analyze.ts
    - CloudRunBackend/src/routes/analyze-video.ts
    - CloudRunBackend/src/routes/upload.ts
    - CloudRunBackend/src/gemini-client.ts
    - shared/prompts/index.ts
    - Dockerfile
    - cloudbuild.yaml
  invariants:
    - Transcription is on-device; audio never leaves the Mac. The backend receives only transcript text, chat context and, for video analysis, a compressed video copy that is deleted after analysis.
    - The backend stores no transcripts, results, reflections or chats; it keeps no persistent user data.
    - Gemini is called only through Vertex AI (us multi-region in the documented deployment); the AI Studio API-key path is removed.
    - No administrator or evaluator can see a teacher's data; copy stays "coaching, not evaluation".
    - Sign-in is limited to the district Google Workspace domain: the client sends an hd hint and the backend enforces it.
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:10:37.721Z
sources:
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-28c75502134f6cf8f836bf77
    resource: repo://cloudbuild.yaml
  - id: openwiki-source-d5ba3e009047989538e5c9e2
    resource: repo://CloudRunBackend/src/gcp-auth.ts
  - id: openwiki-source-e24df4bf2730ec49889d8f82
    resource: repo://CloudRunBackend/src/gemini-client.ts
  - id: openwiki-source-9a9d31af9fa9ad3b4facb124
    resource: repo://CloudRunBackend/src/gemini-error.ts
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-d7d92599d8053b2c0c4ba2ac
    resource: repo://CloudRunBackend/src/input-limits.ts
  - id: openwiki-source-b4e27e927e55e72a82bedbeb
    resource: repo://CloudRunBackend/src/routes/analyze-video.ts
  - id: openwiki-source-7697fd184e612d891a1d2779
    resource: repo://CloudRunBackend/src/routes/analyze.ts
  - id: openwiki-source-685781d12d1cade200eef27a
    resource: repo://CloudRunBackend/src/routes/auth.ts
  - id: openwiki-source-59e278dc5446a9da032a7b87
    resource: repo://CloudRunBackend/src/routes/upload.ts
  - id: openwiki-source-24501bc19559b7de7ae7c066
    resource: repo://CloudRunBackend/src/video-storage.ts
  - id: openwiki-source-e019ebd836e0a5533f2beb8e
    resource: repo://CloudRunBackend/tests/auth.test.ts
  - id: openwiki-source-201d42a07030e42fd8c7e047
    resource: repo://CloudRunBackend/tests/gemini-logging.test.ts
  - id: openwiki-source-67a4d1cac8d9f6b5b3aa40ee
    resource: repo://CloudRunBackend/tests/prompt-wording.test.ts
  - id: openwiki-source-bb1ebe868e35e9e500714501
    resource: repo://Dockerfile
  - id: openwiki-source-1f2994ce2c818471371d726c
    resource: repo://docs/DEPLOYMENT.md
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-ccfe048b537c7546adf6caa8
    resource: repo://LessonLens/LessonLens/App/ServiceContainer.swift
  - id: openwiki-source-76b7e1e83acb393b18600817
    resource: repo://LessonLens/LessonLens/Features/Analysis/AnalysisService.swift
  - id: openwiki-source-3e4f534a90641bc31231dd07
    resource: repo://LessonLens/LessonLens/Features/Analysis/VideoAnalysisService.swift
  - id: openwiki-source-81080e5d1aa16fd0b751cd95
    resource: repo://LessonLens/LessonLens/Features/Analysis/VideoCompressionService.swift
  - id: openwiki-source-768c305cf10d1e7bf119a54c
    resource: repo://LessonLens/LessonLens/Features/Authentication/AuthService.swift
  - id: openwiki-source-35b931922426bb9666739ed8
    resource: repo://LessonLens/LessonLens/Features/Legal/TermsAndPrivacyView.swift
  - id: openwiki-source-9e52a56b8281a04f8f209923
    resource: repo://LessonLens/LessonLens/Features/Transcription/TranscriptionService.swift
  - id: openwiki-source-72bc5e02e8c1b6197aebfa32
    resource: repo://LessonLens/Package.swift
  - id: openwiki-source-065a385f7d3d5b82b1dcf653
    resource: repo://scripts/setup.sh
generated: { by: "openwiki/0.9.0", at: "2026-12-14T08:10:37.721Z" }
---

# LessonLens system architecture

LessonLens is a voluntary, privacy-first AI coaching tool for Peninsula School District teachers on Apple Silicon Macs: record or import a lesson, get Gemini feedback against a chosen teaching framework, reflect, and chat with a coach. It is **explicitly not an evaluation tool** (`AGENTS.md`, `README.md`).

## Components

| Component | Tech | Role | Page |
|---|---|---|---|
| macOS app | SwiftUI, SwiftData, WhisperKit | All durable user data, UI, on-device transcription, orchestration | [App overview](../app/overview.md) |
| Cloud Run API | Bun + Hono | Auth, rate limiting, prompt building, Gemini on Vertex AI proxy | [Cloud Run API](../backend/cloud-run-api.md) |
| Video pipeline | Cloud Storage + Vertex AI | Temporary video upload and analysis | [Video analysis pipeline](../backend/video-analysis-pipeline.md) |
| Shared prompts | TypeScript | Prompt builders imported by the Cloud Run backend | [Shared prompts](../backend/shared-prompts.md) |
| Ops tooling | bash, Docker, Cloud Build, GH Actions | Build, deploy, sign, release, public docs | [Build/test/CI](../operations/build-test-ci.md), [Deployment/release](../operations/deployment-and-release.md) |

The repository has three deployable or shared parts: the macOS app under `LessonLens/`, the Bun service under `CloudRunBackend/`, and `shared/prompts/`, which the backend imports through relative paths. The root `Dockerfile` copies `shared/` into the image so those `../../../shared` imports resolve at runtime, so the import paths must not change. Route handlers such as `CloudRunBackend/src/routes/analyze.ts` import `buildAnalysisPrompt` and the other builders from `shared/prompts/index.ts`.

`LessonLens/Package.swift` is a legacy manifest. The Xcode build does not use it: `LessonLens/LessonLens.xcodeproj` references the WhisperKit Swift package directly. Do not treat that manifest as the build definition.

## Runtime data flow

```mermaid
flowchart LR
    subgraph Mac["Teacher's Mac (durable lesson data stays here)"]
        REC[Record / import audio or video] --> WK[WhisperKit transcription]
        WK --> SD[(SwiftData + media files)]
        REC --> CMP[720p compression]
    end
    WK -- transcript text + techniques --> API
    CMP -- PUT video via signed session URL --> GCS[(Temp Cloud Storage bucket)]
    SD -- full session context per call --> API
    API[Cloud Run API - no persistent store] -- prompt --> GEM[Gemini on Vertex AI]
    API -- gs:// URI --> VTX[Vertex AI]
    GCS --> VTX
    API -- delete after analysis --> GCS
    API -- JSON analysis / chat reply --> SD
    Mac -. Google OAuth + ID token .-> API
```

The Mac is the only durable store of lesson content. The backend has no database; it keeps in-memory rate-limit counters (reset on restart and per instance). A video object lives in Cloud Storage only from upload until its analysis call finishes; an upload that never reaches `/analyze/video` is removed only by the bucket's 1-day lifecycle rule. Text analysis sends the transcript to `/analyze`; video is uploaded through `/upload/initiate/gcs` and analyzed by `/analyze/video`; chat sends the full session context on every call to `/chat`. Results come back as JSON and are written to SwiftData, whose file location and recovery rules are in [persistent store](../app/persistent-store.md). See [lesson workflow](../app/lesson-workflow.md) for the sequence and status lifecycle.

## Analyze request flow

```mermaid
sequenceDiagram
    participant App as LessonLens app
    participant API as Cloud Run API
    participant VX as Gemini on Vertex AI
    App->>API: POST /analyze with Bearer session token and transcript
    API->>API: verify session token and check text rate limit
    API->>API: enforce input caps and build analysis prompt
    API->>VX: generateContent with prompt and JSON response type
    VX-->>API: candidates with JSON text and usage metadata
    API->>API: parse model JSON and map to snake_case fields
    API-->>App: 200 analysis JSON or 4xx 5xx error
```

Caption: text analysis, from the app's `POST /analyze` call through Cloud Run to Gemini on Vertex AI and back as JSON. The video path is different: see below.

- **Text (`POST /analyze`).** The route in `CloudRunBackend/src/routes/analyze.ts` verifies the session token, applies the per-user text rate limit, validates the transcript and technique list, builds the prompt, calls Gemini through the shared Vertex client, and maps the reply to the app's snake_case response. `GET /analyze/rate-limit` reports the same counter without consuming it.
- **Video (`POST /upload/initiate/gcs`, then `POST /analyze/video`).** The app asks the backend for a Cloud Storage resumable session, PUTs the compressed file straight to that session URL, and then sends the returned object name to `/analyze/video`. The backend sends the object to Vertex AI as a `gs://` URI and deletes it in a `finally` block. Video analysis uses its own rate limit and does not touch the text route's counter.
- The app side is in `LessonLens/LessonLens/Features/Analysis/AnalysisService.swift` (text) and `VideoAnalysisService.swift` (upload, PUT, analyze). Detail for both paths: [Cloud Run API](../backend/cloud-run-api.md) and [video analysis pipeline](../backend/video-analysis-pipeline.md).

## Cross-cutting contracts

- **Auth:** Google OAuth (PKCE, `ASWebAuthenticationSession`) -> `POST /auth/validate` -> HS256 session JWT (access token, 7 d) + refresh token (30 d) kept in the macOS Keychain. Every route except the unauthenticated health check `/` and the `/auth` routes requires `Authorization: Bearer`. Refresh tokens carry the original Google sign-in time forward so a session cannot be extended past `MAX_SESSION_DAYS` without a new Google sign-in. Details: [auth and config](../app/auth-and-config.md), [Cloud Run API](../backend/cloud-run-api.md).
- **Domain lock:** the app adds `hd` to the Google authorization request; the backend rejects any token whose `hd` claim, email domain, or `email_verified` does not match the configured domain (see invariants below).
- **Wire format:** the app sends camelCase (analysis, video, upload) or snake_case (chat) request keys; responses are snake_case and decoded with `CodingKeys`. The model's JSON schema lives in [shared prompts](../backend/shared-prompts.md). Changes cross three layers: template, route mapper, Swift Codable struct.
- **Rate limits:** per-user per-hour in-memory counters (text 20, video 5, chat 50 by default, all overridable by environment variables); deliberately courtesy throttling, not abuse protection.
- **Configuration:** district-specific values (backend host, OAuth client prefix, domain, bundle ID, team) are injected from git-ignored `Local.xcconfig` into `Info.plist`; none are in app source. The backend is configured purely by environment variables, and its startup checks refuse to run with unsafe values.
- **Build artifact:** `cloudbuild.yaml` builds the root `Dockerfile` and pushes it to Artifact Registry; it does not deploy. Deployment is a separate `gcloud run deploy` step, run by hand or by `scripts/setup.sh` ([deployment and release](../operations/deployment-and-release.md)).
- **Techniques are data:** frameworks are compiled into the app ([frameworks and techniques](../app/frameworks-and-techniques.md)) and sent to the backend as definitions that are checked against size limits, so adding a framework needs no backend code change.

## Invariants to protect when changing anything

Each invariant below was checked against source. `AGENTS.md` is guidance; where it and the code differ, the code is authoritative. Invariant-level test evidence is summarized in the [test suites](../testing/test-suites.md) page. The focused backend tests behind these invariants are `CloudRunBackend/tests/auth.test.ts` (session token types, `MAX_SESSION_DAYS`), `CloudRunBackend/tests/prompt-wording.test.ts` (coaching wording), `CloudRunBackend/tests/video-routes.test.ts` and `video-storage.test.ts` (video upload ownership and deletion), and `CloudRunBackend/tests/gemini-client.test.ts` (Vertex host selection). No backend test in the repository exercises the `hd` domain check on `/auth/validate`, so that invariant rests on code review.

1. **No backend user data.** Do not add server-side persistence of lesson content, transcript or reply text in logs, or cross-user visibility. `describeGeminiError` and `logUnusableGeminiResponse` log only status codes and enum-style fields, never transcripts or model replies.
2. **Audio never leaves the Mac; video is temporary.** Do not upload audio. The upload endpoint accepts only the four video MIME types. The Cloud Storage object is deleted in a `finally` after analysis succeeds or fails. An upload that never reaches `/analyze/video` is not deleted by the backend; the bucket's 1-day lifecycle rule removes it as a backstop.
3. **Vertex AI only.** All Gemini calls go to the Vertex AI `generateContent` endpoint in the Cloud Run project, authenticated as the runtime service account. The repository contains no Gemini Developer API (API-key) path; do not reintroduce one. The backend's own fallback for an unset `VERTEX_LOCATION` is `global`, which is not a multi-region. The documented deployment sets `VERTEX_LOCATION=us` (the setup script defaults to `us`, and `docs/DEPLOYMENT.md` sets it explicitly), which keeps ML processing in the United States. Keep that setting when deploying.
4. **Domain lock on both sides.** The client sends the `hd` hint on sign-in, but that is only a hint. The server is the enforcement point: `/auth/validate` requires `hd` to equal the allowed domain, the email domain to match, and `email_verified` to be true, and it returns 403 otherwise. Never add a dev auth bypass.
5. **Coaching, not evaluation.** All user-facing and prompt copy stays growth-oriented, with no superlatives and no evaluative framing. `shared/prompts` is pinned by `CloudRunBackend/tests/prompt-wording.test.ts`, which rejects evaluation-system labels such as "Proficient" and "Distinguished" and checks that the rating scale describes how a technique was carried out, not the teacher.
6. **Backend startup checks.** The service throws at startup unless `JWT_SECRET` is at least 32 characters, `GOOGLE_CLIENT_ID` is non-empty, and `MAX_SESSION_DAYS` is a whole number of at least 1. Keep these checks; `CloudRunBackend/tests/auth.test.ts` covers the `MAX_SESSION_DAYS` case.
7. **No infrastructure identifiers in public source.** Backend URLs, project numbers, OAuth client IDs and Apple Team IDs belong in the git-ignored `LessonLens/Config/Local.xcconfig`, not in source, `Info.plist` or `project.pbxproj`. `AGENTS.md` also lists the allowed domain among the district values that come from `Local.xcconfig` (the app reads it from `LLAllowedDomain`). Two existing source-level values do not follow that pattern and are not exempted by `AGENTS.md`: the backend defaults `ALLOWED_DOMAIN` to `psd401.net` in `CloudRunBackend/src/index.ts` when the variable is unset, and `cloudbuild.yaml` hardcodes a `us-west1` Artifact Registry repository path (with `$PROJECT_ID` substituted). Treat them as known exceptions to be reconciled, not as precedent: do not add new identifiers, and verify these two values against the rule before changing them.

## Where to go next

- Teacher-facing flow and status lifecycle: [lesson workflow](../app/lesson-workflow.md); post-analysis features: [reflection, chat, export](../app/reflection-chat-export.md).
- Backend endpoints, environment variables and rate limits: [Cloud Run API](../backend/cloud-run-api.md); video path: [video analysis pipeline](../backend/video-analysis-pipeline.md).
- Operating and releasing: [deployment and release](../operations/deployment-and-release.md).
