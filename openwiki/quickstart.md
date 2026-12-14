---
type: Quickstart
title: LessonLens wiki quickstart
description: Entry point for the LessonLens knowledge base - what the product and repository are, how this wiki is organized, a task-routing table from change intent to pages, source entry points, tests and validation commands, and the backlog of undocumented areas.
tags: [quickstart, navigation, lessonlens]
openwiki:
  roles: [repository]
  change_kinds: [navigation]
  source_paths:
    - README.md
    - CLAUDE.md
    - AGENTS.md
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:10:37.721Z
sources:
  - id: openwiki-source-6d4b4e707b8d60b6ccfa3425
    resource: repo://.github/workflows/openwiki-update.yml
  - id: openwiki-source-0df6f5b747e0a9ae30ca1500
    resource: repo://.github/workflows/psd-ci-jobs.yml
  - id: openwiki-source-e119253b3c3737247dc63f2a
    resource: repo://.openwikiignore
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-a2371d6362e5db4bc834ad03
    resource: repo://CLAUDE.md
  - id: openwiki-source-28c75502134f6cf8f836bf77
    resource: repo://cloudbuild.yaml
  - id: openwiki-source-e019ebd836e0a5533f2beb8e
    resource: repo://CloudRunBackend/tests/auth.test.ts
  - id: openwiki-source-bb1ebe868e35e9e500714501
    resource: repo://Dockerfile
  - id: openwiki-source-46d01876d1fa34d1c533cbac
    resource: repo://docs/help/help-steps.js
  - id: openwiki-source-bc62655db0132b82f5ac6883
    resource: repo://docs/help/index.html
  - id: openwiki-source-9ac2136e2bfdf697ada8e6ff
    resource: repo://docs/history/history.js
  - id: openwiki-source-9392894c427523127ec1953b
    resource: repo://docs/history/index.html
  - id: openwiki-source-c71d7631e5709fb8c265365c
    resource: repo://LessonLens/LessonLensTests/IdleUnloaderTests.swift
  - id: openwiki-source-72bc5e02e8c1b6197aebfa32
    resource: repo://LessonLens/Package.swift
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
generated: { by: "openwiki/0.9.0", at: "2026-12-14T08:10:37.721Z" }
---

# LessonLens wiki quickstart

**What it is.** LessonLens is a voluntary, privacy-first AI coaching tool for Peninsula School District teachers: a native macOS app (SwiftUI + SwiftData, on-device WhisperKit transcription) that sends transcripts (or a temporary compressed video) through a stateless Bun/Hono proxy on Cloud Run to Gemini, then guides the teacher through reflection, a self-vs-AI comparison, and a coaching chat. It is **not** an evaluation tool; nobody but the teacher sees the data. Product rules and the data-flow diagram are in [architecture overview](architecture/overview.md).

**Repository map.** The layout below follows `AGENTS.md`, the source of truth for conventions.

- `LessonLens/` - the macOS app. `LessonLens/LessonLens.xcodeproj` builds the app from `LessonLens/LessonLens/` (`App/`, `Core/`, `Features/`, `Resources/`). Unit tests live in `LessonLens/LessonLensTests/` (the `LessonLensTests` target, hosted by the app and run by the shared scheme). `LessonLens/Config/` holds the git-ignored `Local.xcconfig` (see [Auth and district config](app/auth-and-config.md)).
- `LessonLens/Package.swift` - a **legacy** SwiftPM manifest. The Xcode build does not use it and the project file does not reference it; do not treat it as the build definition.
- `CloudRunBackend/` - the Bun + Hono backend for Cloud Run (`src/`, `tests/`). The only Dockerfile is the root `Dockerfile`. `cloudbuild.yaml` builds it from the repository root and pushes the image under a version tag and a `latest` tag; it does not deploy. `gcloud run deploy --source .` also builds from the root and is a separate, manual step (see [Deployment and release](operations/deployment-and-release.md)).
- `shared/prompts/` - prompt builders imported by the backend via `../../../shared`. The Dockerfile copies `shared/` so those relative paths resolve; do not change them. The Cloudflare alternative was removed (see [Cloudflare Worker (removed)](backend/cloudflare-worker.md)).
- `scripts/` - setup, app-config, sign, package and notarize helpers, plus [Vertex AI usage report](operations/vertex-usage-report.md) (`vertex-usage-report/`, an Apps Script project).
- `docs/` - public-facing and deployment documents. `docs/help/` and `docs/history/` are the GitHub Pages teacher tutorial and project timeline. Routine copy lives in `help-steps.js` and `history.js`, not in the HTML; each page loads its data file by script tag. The data files carry the version markers: `appVersion` (currently 1.3.1) in `help-steps.js`, and `currentVersions` (currently App v1.3.1, Server v1.4.7) in `history.js`. `docs/DEPLOYMENT.md` and `docs/DEPLOYMENT_CHECKLIST.md` are deployment guides. `docs/TERMS_AND_PRIVACY_DRAFT.md` is the terms and privacy text the README links to.
- Root `RELEASING.md`, `THIRD-PARTY-LICENSES.md`, and `.github/workflows/` (CI gate and OpenWiki refresh).

**Draft collateral.** Files named `*-draft.md` (and `press-kit-draft/`) are productization or communications collateral, not app code. `.openwikiignore` keeps them out of wiki reading; the one allowed exception is `docs/TERMS_AND_PRIVACY_DRAFT.md`, which is re-included because the app and README point to it. Do not infer app behavior from other draft files.

**Source of truth and OpenWiki use.** `AGENTS.md` holds the full project notes: layout, build and release, guardrails, the public-docs update checklist, and the OpenWiki usage guidance. `CLAUDE.md` contains only the import line `@AGENTS.md`, so Claude-based tooling reads the same notes; edit conventions in `AGENTS.md`, not in `CLAUDE.md`. Per the OpenWiki section of `AGENTS.md`, do not preload or enumerate the wiki at task start; retrieve pages when the task needs them, and treat source code and tests as authoritative over wiki prose. This wiki is regenerated by the `.github/workflows/openwiki-update.yml` workflow, which runs on pushes to `main`, on a weekly cron (`0 8 * * 1`), and on manual `workflow_dispatch`. That workflow calls the org reusable OpenWiki workflow `PSD401/.github/.github/workflows/reusable-openwiki.yml`, pinned to v1.24.0. Do not hand-edit generated pages; change the source or docs instead. This wiki is derived from source and tests (git history was not available when it was generated).

## Wiki map

| Section | Pages |
|---|---|
| Architecture | [System architecture and invariants](architecture/overview.md) |
| macOS app | [App overview, startup, data model](app/overview.md) - [Persistent store, migration and recovery](app/persistent-store.md) - [Lesson workflow and status lifecycle](app/lesson-workflow.md) - [Auth and district config](app/auth-and-config.md) - [Frameworks and techniques](app/frameworks-and-techniques.md) - [Reflection, chat, export](app/reflection-chat-export.md) - [Growth dashboard](app/growth-dashboard.md) - [Settings, explainer and legal](app/settings-and-legal.md) |
| Backend | [Cloud Run API](backend/cloud-run-api.md) - [Video analysis pipeline](backend/video-analysis-pipeline.md) - [Input size limits](backend/input-limits.md) - [Shared prompts](backend/shared-prompts.md) - [Cloudflare Worker (removed)](backend/cloudflare-worker.md) |
| Operations | [Build, test, CI](operations/build-test-ci.md) - [Deployment, release, public docs](operations/deployment-and-release.md) - [Vertex AI usage report](operations/vertex-usage-report.md) |
| Testing | [Test suites and what they protect](testing/test-suites.md) - backend Bun suites (`CloudRunBackend/tests/`) and macOS XCTest suites (`LessonLens/LessonLensTests/`) |

## Task routing

Run commands from the repository root. Backend checks use bun (`bun test`, optionally with a file path to narrow); Swift checks need macOS + Xcode and are not in CI. The backend job `psd-ci-cloudrun-backend` is the only service job in the CI gate, and the Swift app is not covered by it. Which suites exist and what each protects is mapped in [test suites](testing/test-suites.md).

| Change area / intent | Page | Entry points | Key symbols | Focused tests | Minimal validation |
|---|---|---|---|---|---|
| Session tokens, access/refresh token types, `/auth/refresh`, `MAX_SESSION_DAYS` session cap | [Cloud Run API](backend/cloud-run-api.md) - [auth and config](app/auth-and-config.md) | `CloudRunBackend/src/routes/auth.ts`, `src/index.ts` (`env`) | `issueTokens`, `tokenTypeOf`, `verifySession`, `auth_time` | `tests/auth.test.ts` (token type separation, refresh cap, startup check) | `cd CloudRunBackend && bun test tests/auth.test.ts` |
| Add/change a Cloud Run endpoint, auth rule, rate limit, env var | [Cloud Run API](backend/cloud-run-api.md) | `CloudRunBackend/src/index.ts`, `src/routes/*.ts` | `env`, `checkRateLimit`, `verifySession`, `authRoutes` | `tests/index.test.ts` (HTTP surface, rate limiter, startup validation) | `cd CloudRunBackend && bun test tests/index.test.ts` |
| Gemini client (Vertex AI endpoint by location, metadata-server auth), model ids, error handling | [Cloud Run API](backend/cloud-run-api.md) | `src/gemini-client.ts`, `src/gcp-auth.ts`, `src/gemini-error.ts` | `createGeminiClient`, `vertexHost`, `createMetadataAuth`, `describeGeminiError` | `tests/gemini-client.test.ts` | `cd CloudRunBackend && bun test tests/gemini-client.test.ts` |
| Backend log lines about Gemini failures or unusable replies (what may be logged) | [Cloud Run API](backend/cloud-run-api.md) | `CloudRunBackend/src/gemini-error.ts` | `readGeminiJson`, `logUnusableGeminiResponse`, `logUnparseableGeminiText`, `describeGeminiError` | `tests/gemini-logging.test.ts` (no reply content in `console.error`) | `cd CloudRunBackend && bun test tests/gemini-logging.test.ts` |
| Video upload/analysis, Cloud Storage, ownership checks, deletion | [Video pipeline](backend/video-analysis-pipeline.md) | `src/routes/upload.ts`, `src/routes/analyze-video.ts`, `src/video-storage.ts` | `createVideoStorage`, `isOwnedBy`, `userHash`, `videoMetadataFor`, `analyzeFromCloudStorage` | `tests/video-routes.test.ts`, `tests/video-storage.test.ts` | `cd CloudRunBackend && bun test tests/video-routes.test.ts tests/video-storage.test.ts` |
| Edit prompt wording or the model JSON schema | [Shared prompts](backend/shared-prompts.md) | `shared/prompts/builder.ts`, `templates/*.ts`, `types.ts` | `buildAnalysisPrompt`, `buildVideoAnalysisPrompt`, `buildChatPrompt`, `RESPONSE_SCHEMA_*` | `tests/prompt-wording.test.ts` (coaching-not-evaluation wording of rendered prompts); route tests use fake replies | `cd CloudRunBackend && bun test tests/prompt-wording.test.ts`; if schema changed also `bun test` and Swift tests |
| WhisperKit model load/unload timing, idle grace period, memory use during transcription | [Lesson workflow](app/lesson-workflow.md) | `Features/Transcription/TranscriptionService.swift` (`model`, `transcribe`, `loadModel`), same file `IdleUnloader` | `IdleUnloader.begin`, `IdleUnloader.end`, `IdleUnloader.loaded`, `TranscriptionService.transcribe` | `IdleUnloaderTests` (e.g. `testUnloadsAfterTheIdleDelay`, `testConcurrentUsesShareOneLoad`) | `xcodebuild -quiet -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/IdleUnloaderTests` |
| Recording/import/transcription/analysis orchestration, statuses, launch recovery of interrupted sessions | [Lesson workflow](app/lesson-workflow.md) | `Features/Recording/RecordingDetailView.swift`, `Features/Transcription/TranscriptionService.swift`, `Features/Analysis/*Service.swift`, `Core/Models/Recording.swift` | `RecordingStatus`, `resetInterruptedProcessing`, `finalizeInterruptedRecordings`, `detectPauses`, `backfillMissingPauses`, `VideoAnalysisService.analyzeVideo` | `InterruptedProcessingTests`, `InterruptedRecordingTests`, `PauseDetectionTests`, `PauseBackfillTests`, `VideoAnalysisServiceTests` | `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/VideoAnalysisServiceTests` |
| Recording/import screens, video preview, analysis result screen, coaching chat list | [Lesson workflow](app/lesson-workflow.md) - [Reflection, chat, export](app/reflection-chat-export.md) | `Core/Views/ContentView.swift` (Add menu), `Features/Recording/NewRecordingView.swift`, `Features/Recording/VideoImportView.swift`, `Features/Analysis/AnalysisFeedbackView.swift`, `Features/Chat/ChatListView.swift` | `NewRecordingView`, `VideoImportView`, `AnalysisFeedbackView`, `ChatListView` | none (manual check) | `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build` |
| Brand colors, rating palette (`PSDTheme.ratingColor`), card style, logos | [App overview](app/overview.md) (Theme and shared UI) | `Core/Theme/PSDTheme.swift`, `Core/Theme/PSDViewModifiers.swift` | `PSDTheme.ratingColor`, `PSDTheme.ratingNeedsBorder`, `PSDTheme.accent`, `psdCard()` | none (manual check) | app build |
| SwiftData models, schema change, app startup, services wiring | [App overview](app/overview.md) | `App/LessonLensApp.swift`, `App/ServiceContainer.swift`, `Core/Models/*.swift` | `ModelContainer` schema list, `ServiceContainer`, `AppConfiguration.load` | `PauseBackfillTests`, `InterruptedProcessingTests`, `InterruptedRecordingTests` | build, then launch Debug app (a store that fails to open is set aside, not deleted) |
| Store folder/file name, `default.store` migration, backup or launch storage notices | [Persistent store](app/persistent-store.md) | `App/LessonLensApp.swift` (`PersistentStore`), `App/AppState.swift` (`StorageError`) | `PersistentStore.openContainer`, `PersistentStore.setAside`, `PersistentStore.isLessonLensStore`, `PersistentStore.launchIssue` | `PersistentStoreTests` | `xcodebuild -quiet -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/PersistentStoreTests` |
| Deleting a recording, re-extracting audio, shared media files, media cleanup on delete, Settings "Remove Unused Files…" | [Lesson workflow](app/lesson-workflow.md) - [App overview](app/overview.md) - [Settings](app/settings-and-legal.md) - [Persistent store](app/persistent-store.md) | `Core/Models/Recording.swift` (Media File Cleanup extension), `Features/Recording/RecordingDetailView.swift` (`deleteRecording`), `Features/Settings/SettingsView.swift` (`GeneralSettingsTab.findUnusedFiles`) | `Recording.deleteWithMedia`, `Recording.removeUnreferencedMedia`, `Recording.unusedMediaFiles`, `Recording.replaceAudioFile(with:in:directory:)`, `PersistentStore.hasOtherStore` | `MediaCleanupTests` (e.g. `testUnusedFilesAreFoundAndFilesInUseAreNot`, `testOtherStoreBlocksCleanup`) | `xcodebuild -quiet -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/MediaCleanupTests` |
| Sign-in, tokens, Keychain, district config (`Local.xcconfig`) | [Auth and config](app/auth-and-config.md) | `Features/Authentication/AuthService.swift`, `Core/Services/KeychainService.swift`, `Config/*.xcconfig`, `Resources/Info.plist` | `AuthService.getValidSession`, `AppConfiguration.load`, `LL*` plist keys | backend `CloudRunBackend/tests/auth.test.ts` for token rules; app sign-in is manual | `bash scripts/check-app-config.sh <built .app>` |
| Add/edit a teaching framework or technique | [Frameworks and techniques](app/frameworks-and-techniques.md) | `Core/Models/TeachingFramework.swift`, `Features/Techniques/FrameworkRegistry.swift`, `Features/Techniques/Frameworks/*.swift` | `TeachingFramework`, `FrameworkRegistry.techniques`, `Technique` | none | app build |
| Settings window, `UserSettings` preferences, How It Works or Terms/Privacy copy | [Settings, explainer and legal](app/settings-and-legal.md) | `Features/Settings/SettingsView.swift`, `Core/Models/UserSettings.swift`, `Features/HowItWorks/HowItWorksView.swift`, `Features/Legal/TermsAndPrivacyView.swift`, `Core/Views/ContentView.swift` (`MainView`) | `SettingsView`, `UserSettings.enabledTechniqueIds(for:)`, `UserSettings.setEnabledTechniqueIds`, `TermsAndPrivacyView` | none (manual check) | app build (`xcodebuild ... build`) |
| Growth dashboard: framework filter, trend strip, technique history, pattern insights (strength, improving, needs attention, changed) | [Growth dashboard](app/growth-dashboard.md) | `Features/Growth/GrowthDashboardView.swift`, `Core/Views/ContentView.swift` (`showingGrowthDashboard`), `Core/Models/TechniqueEvaluation.swift` | `GrowthDashboardView`, `GrowthPatternAnalyzer.analyze`, `PatternCategory`, `Analysis.frameworkId` | none (manual check; no Growth test in `LessonLensTests`) | `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build` |
| Reflection wizard, coaching chat, PDF/Markdown export | [Reflection, chat, export](app/reflection-chat-export.md) | `Features/Reflection/*`, `Features/Chat/ChatService.swift`, `ChatPanelView.swift`, `Features/Export/ExportService.swift` | `ReflectionFlowView`, `ChatService.formatTimestampedTranscript`, `PDFPagePacker.packIntoPages` | `MarkdownParserTests` | `xcodebuild ... test -only-testing:LessonLensTests/MarkdownParserTests` |
| Docker/Cloud Run deploy, signing, release, help/history sites | [Deployment and release](operations/deployment-and-release.md) | `Dockerfile` (root, the only one), `cloudbuild.yaml`, `scripts/*.sh`, `RELEASING.md`, `docs/help/help-steps.js`, `docs/history/history.js` | n/a | n/a | `bash scripts/check-app-config.sh <app>`; deploys are conditional/manual |
| Public help or history copy, `docs/` deployment guides, README/screenshots, release doc updates | [Deployment and release](operations/deployment-and-release.md) - [Build, test, CI](operations/build-test-ci.md) | `docs/help/help-steps.js`, `docs/history/history.js`, `docs/DEPLOYMENT.md`, `docs/DEPLOYMENT_CHECKLIST.md`, `README.md`, `AGENTS.md` (public-docs checklist) | `appVersion`, `updated`, `currentVersions` | none (manual check) | check quoted UI labels against app source; `bash scripts/check-app-config.sh <app>` after release builds |
| Repo layout, legacy `LessonLens/Package.swift`, `*-draft.md` collateral, `CLAUDE.md`/`AGENTS.md` conventions, OpenWiki usage | [Quickstart](quickstart.md) - [Deployment and release](operations/deployment-and-release.md) | `AGENTS.md`, `CLAUDE.md`, `.openwikiignore`, `LessonLens/Package.swift`, `.github/workflows/openwiki-update.yml` | n/a | n/a | read `AGENTS.md` before changing conventions; confirm the Xcode build still uses `LessonLens.xcodeproj` |
| Gemini usage, error or token totals, cost link (Apps Script report) | [Vertex AI usage report](operations/vertex-usage-report.md) | `scripts/vertex-usage-report/Code.gs`, `scripts/vertex-usage-report/appsscript.json` | `buildReport`, `reportWindows`, `fetchSeries`, `summarize`, `formatErrors` | `scripts/vertex-usage-report/report.test.ts` (window boundaries, error grouping, paging, escaping) | `bun test scripts/vertex-usage-report` |
| Backend test files, adding a backend test, or finding which Bun suite protects a behavior | [Test suites](testing/test-suites.md) | `CloudRunBackend/tests/*.test.ts`, `CloudRunBackend/tests/test-env.ts` | n/a | the backend suite (`bun test` runs every file) | `cd CloudRunBackend && bun install --frozen-lockfile && bun test` |
| Swift XCTest suites in `LessonLensTests` (adding or running a macOS unit test) | [Test suites](testing/test-suites.md) - [Build, test, CI](operations/build-test-ci.md) | `LessonLens/LessonLensTests/*.swift`, `LessonLens/LessonLens.xcodeproj` (shared scheme test action) | `LessonLensTests` target | `xcodebuild ... test -only-testing:LessonLensTests/<SuiteName>` | `xcodebuild -quiet -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test` (macOS + Xcode; not run in CI) |
| CI, dependency pins, test commands | [Build, test, CI](operations/build-test-ci.md) | `.github/workflows/psd-ci.yml`, `.github/workflows/psd-ci-jobs.yml`, `package.json` files | n/a | the backend Bun suites (the only tests CI runs) | see page |
| Secret scanning, student-PII commit rules, pre-commit hook | [Deployment and release](operations/deployment-and-release.md) | `.gitleaks.toml`, `.githooks/pre-commit`, `.gitleaksignore` | `psd-student-number`, `psd-student-numeric-email` | n/a | `gitleaks git --pre-commit --staged --no-banner` (only if gitleaks is installed) |

### Cross-boundary reminders

- A wire-contract change (request/response key, new field) spans: template in `shared/prompts/templates/components.ts` -> route mapper -> Swift Codable structs -> SwiftData model. A new request field that reaches a prompt also needs a size cap in `CloudRunBackend/src/input-limits.ts` (see [input size limits](backend/input-limits.md)). Verify with backend tests plus the Swift `VideoAnalysisServiceTests`; there is no automated end-to-end test, so smoke-test against a dev backend when the contract changes.
- The shipped surface for the backend is the Docker image built from the repo root (`shared/` must be copied); a change that typechecks inside `CloudRunBackend/` can still break the image if the `../../../shared` layout moves. Conditional check: `cd CloudRunBackend && bun run build`.
- A backend version bump is a multi-file change: the image version tag in `cloudbuild.yaml` and the `Server` version shown in `docs/history/history.js` (`currentVersions`) are maintained by hand, and the public history update checklist in `AGENTS.md` applies. Confirm both match the release before merging.
- The macOS app's real consumer-facing configuration comes from `Local.xcconfig` -> `Info.plist` -> `AppConfiguration.load()`; a feature that "works in tests" can still fail sign-in if the keys are empty.

## Backlog

Areas identified but not given dedicated coverage (source anchor - reason):

- `scripts/setup.sh` monitoring/alerting section - summarized, not step-by-step; see `docs/DEPLOYMENT.md` (partly stale versus the Vertex/Cloud Storage path).
- `CloudRunBackend` bucket and IAM provisioning beyond what `scripts/setup.sh` creates - the Cloud Storage lifecycle rule is described in [video pipeline](backend/video-analysis-pipeline.md); other project IAM is not in the repository.
- Git history and `.xcodeproj` build settings (`project.pbxproj`) - not available to this generation run (history excluded by `.openwikiignore` rules; project file not inspected).
- `THIRD-PARTY-LICENSES.md` (root) - attribution list for Swift and JavaScript dependencies and bundled assets; a legal reference, not runtime behavior. The former `.github/workflows/license-check.yml` is no longer in the repository, so no automated license gate is described in [build, test and CI](operations/build-test-ci.md); verify any license-compliance expectation with the maintainers before relying on it.
