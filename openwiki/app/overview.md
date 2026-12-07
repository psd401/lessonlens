---
type: Application
title: macOS app overview (structure, DI, SwiftData model)
description: Layout of the native SwiftUI + SwiftData LessonLens app - the LessonLens app and LessonLensTests targets, entry point, ServiceContainer dependency injection, AppConfiguration, launch-time repairs, the SwiftData entity model and its storage locations.
tags: [macos, swiftui, swiftdata, architecture, data-model, xcode, testing]
openwiki:
  roles: [architecture, domain]
  change_kinds: [persistence, lifecycle, navigation]
  source_paths:
    - LessonLens/LessonLens/App/LessonLensApp.swift
    - LessonLens/LessonLens/App/AppState.swift
    - LessonLens/LessonLens/App/ServiceContainer.swift
    - LessonLens/LessonLens/Core/Models/Recording.swift
    - LessonLens/LessonLens/Core/Views/ContentView.swift
    - LessonLens/LessonLens/Core/Theme/PSDTheme.swift
    - LessonLens/LessonLens/Core/Theme/PSDTypography.swift
    - LessonLens/LessonLens.xcodeproj/project.pbxproj
    - LessonLens/LessonLens.xcodeproj/xcshareddata/xcschemes/LessonLens.xcscheme
    - LessonLens/Package.swift
  symbols: [LessonLensApp, AppState, ServiceContainer, AppConfiguration, Recording, RecordingStatus, Transcript, Analysis, TechniqueEvaluation, Reflection, ChatSession, ChatMessage, Technique, PersistentStore, Recording.finalizeInterruptedRecordings, PSDTheme.ratingColor, PSDFonts.registerFonts]
  test_paths:
    - LessonLens/LessonLensTests/InterruptedProcessingTests.swift
    - LessonLens/LessonLensTests/InterruptedRecordingTests.swift
    - LessonLens/LessonLensTests/PauseBackfillTests.swift
    - LessonLens/LessonLensTests/PersistentStoreTests.swift
    - LessonLens/LessonLensTests/MediaCleanupTests.swift
  invariants:
    - Deleting a Recording cascades to its transcript, analysis (and technique evaluations), reflection and chat sessions (and messages).
    - If the ModelContainer cannot open, the store files are renamed to a timestamped LessonLens-backup file and an empty store is created; nothing is deleted. If that rename itself fails, the app stops rather than run on a temporary store.
    - At launch no recording may remain in uploading/transcribing/analyzing or recording; launch repair never deletes audio files.
  validation_commands:
    - xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-eddfb15e13b4b881856c547a
    resource: repo://LessonLens/LessonLens.xcodeproj/xcshareddata/xcschemes/LessonLens.xcscheme
  - id: openwiki-source-514c3f5076439762bac03155
    resource: repo://LessonLens/LessonLens/App/AppState.swift
  - id: openwiki-source-ce8b802c681005a324285eba
    resource: repo://LessonLens/LessonLens/App/LessonLensApp.swift
  - id: openwiki-source-ccfe048b537c7546adf6caa8
    resource: repo://LessonLens/LessonLens/App/ServiceContainer.swift
  - id: openwiki-source-8882850d608f776f1b737db7
    resource: repo://LessonLens/LessonLens/Core/Models/Analysis.swift
  - id: openwiki-source-b5713656a9ace0b079e0b850
    resource: repo://LessonLens/LessonLens/Core/Models/ChatSession.swift
  - id: openwiki-source-507c26208f6fdb56922e580a
    resource: repo://LessonLens/LessonLens/Core/Models/Recording.swift
  - id: openwiki-source-0e6751d0f40c4b85722c95ba
    resource: repo://LessonLens/LessonLens/Core/Models/TechniqueEvaluation.swift
  - id: openwiki-source-d2cbd7dcfa25ad29a900a097
    resource: repo://LessonLens/LessonLens/Core/Theme/PSDTheme.swift
  - id: openwiki-source-44da41dc6a7a622599ac06df
    resource: repo://LessonLens/LessonLens/Core/Theme/PSDTypography.swift
  - id: openwiki-source-efccee545cbdbcdaaff95b52
    resource: repo://LessonLens/LessonLens/Core/Views/ContentView.swift
  - id: openwiki-source-dbbbcbbd0da072da8b621e30
    resource: repo://LessonLens/LessonLens/Resources/Info.plist
  - id: openwiki-source-50e5f76413c27d6013f75ec6
    resource: repo://LessonLens/LessonLens/Resources/LessonLens-Release.entitlements
  - id: openwiki-source-b858e46076e2fdba89db310e
    resource: repo://LessonLens/LessonLens/Resources/LessonLens.entitlements
  - id: openwiki-source-eff263c525ee586db49a996c
    resource: repo://LessonLens/LessonLensTests/InterruptedProcessingTests.swift
  - id: openwiki-source-2aa8a75c72027c704e3c820e
    resource: repo://LessonLens/LessonLensTests/InterruptedRecordingTests.swift
  - id: openwiki-source-9ffeec7bf2c766af1e77fc0b
    resource: repo://LessonLens/LessonLensTests/PersistentStoreTests.swift
  - id: openwiki-source-72bc5e02e8c1b6197aebfa32
    resource: repo://LessonLens/Package.swift
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# macOS app overview

A native macOS 14+ app (Apple Silicon, for WhisperKit) written in SwiftUI with SwiftData. Everything a teacher creates lives locally; the only network peers are the [Cloud Run API](../backend/cloud-run-api.md) and Google sign-in. Product rules are in the [architecture overview](../architecture/overview.md).

## Source layout (`LessonLens/LessonLens/`)

| Area | Role | Deeper page |
|---|---|---|
| `App/` | `LessonLensApp` (`@main`, with the `PersistentStore` enum defined in the same file), `AppState`, `ServiceContainer`/`AppConfiguration` | this page; store location and recovery in [persistent store](persistent-store.md) |
| `Core/Models/` | SwiftData `@Model` types + `TeachingFramework` enum | this page |
| `Core/Views/ContentView.swift` | auth gate, `MainView` split view, sidebar, welcome | this page |
| `Core/Theme/`, `Core/Services/KeychainService.swift` | PSD branding (`PSDColors`, `PSDTheme`, `PSDFonts`), Keychain wrapper | [auth and config](auth-and-config.md) |
| `Features/Recording`, `Transcription`, `Analysis` | capture/import, WhisperKit, backend analysis | [lesson workflow](lesson-workflow.md) |
| `Features/Techniques` | frameworks and technique definitions | [frameworks and techniques](frameworks-and-techniques.md) |
| `Features/Reflection`, `Chat`, `Export` | self-reflection wizard, coaching chat, PDF/Markdown export | [reflection, chat and export](reflection-chat-export.md) |
| `Features/Growth` | growth dashboard (completed recordings filtered by `analysis.frameworkId`) | [growth dashboard](growth-dashboard.md) |
| `Features/HowItWorks`, `Legal`, `Settings` | explainer, terms/privacy view, Settings window and `UserSettings` preferences | [settings, explainer and legal](settings-and-legal.md) |

## Targets and tests

The Xcode project `LessonLens/LessonLens.xcodeproj` is the build definition: it drives builds, code signing and tests. It declares two native targets, and their file membership is recorded in `project.pbxproj`:

- `LessonLens` (target `6001`), the application, built from `LessonLens/LessonLens/`. Its Sources build phase (lines 626-700) lists most Swift files individually, so a new file in the app folders needs a Sources entry unless it sits in a synchronized folder. `Core/Models` is the exception: it is a file-system-synchronized group attached to this target (lines 527-529), so files added there join the app without an edit to the project file. The same group also appears in the Resources phase (build file `0024`). WhisperKit is linked as a package product of this target (`3001`), resolved from an `XCRemoteSwiftPackageReference` that requires 0.9.0 or later.
- `LessonLensTests` (target `A006`), the unit-test bundle, built from `LessonLens/LessonLensTests/` through a synchronized group (`A002`, lines 551-553). Its Sources phase is empty (line 701), so its test files are compiled through that synchronized membership. Its `TEST_HOST` and `BUNDLE_LOADER` point at the app executable, so the tests run inside the app process, and the target depends on `LessonLens`.

The shared `LessonLens` scheme's test action runs the `LessonLensTests` testable, so `xcodebuild ... test` with `-scheme LessonLens` covers the unit tests. Its Run action sets `DEV_USE_BUNDLED_MODEL=1`. While XCTest is running, `sharedModelContainer` uses an in-memory store (see [startup](#startup-and-wiring)), so tests never open the teacher's real store.

`LessonLens/Package.swift` is a legacy SwiftPM manifest that also names a `LessonLens` executable and a `LessonLensTests` test target. It is not the build definition: the Xcode project has no reference to it, and build settings, target membership, signing and the WhisperKit dependency are maintained in `project.pbxproj` (see [build, test and CI](../operations/build-test-ci.md)). Unit tests cover launch repairs, store recovery, media cleanup, pause detection and backfill, idle model unloading, Markdown parsing and video analysis responses. No automated test covers the theme.

## Startup and wiring

```mermaid
flowchart TD
    A[LessonLensApp.init] --> B[sharedModelContainer with 9 model types]
    B -->|XCTest host| T[In-memory store]
    B -->|app launch| P[PersistentStore.openContainer]
    P -->|open fails| C[Set store aside as LessonLens-backup file, reopen empty]
    A --> D[TranscriptionService.backfillMissingPauses]
    D --> E[Recording.resetInterruptedProcessing]
    E --> G[Recording.finalizeInterruptedRecordings]
    A --> F[ContentView]
    F -->|AppState.isAuthenticated| H[MainView]
    F -->|else| I[LoginView]
    F --> J[onAppear: initializeTechniquesInDatabase and migrateIncompleteTeechniqueNames]
```

- `ServiceContainer.shared` (a `@MainActor @Observable` singleton injected through `EnvironmentValues.serviceContainer`) constructs every service with the same `AppConfiguration`: `AuthService`, `RecordingService`, `AudioImportService`, `VideoImportService`, `TranscriptionService`, `AnalysisService`, `VideoAnalysisService`, `AudioExtractionService`, `TechniqueService`, `ExportService`, `ChatService`. New services belong here and views reach them via `@Environment(\.serviceContainer)`.
- `AppConfiguration.load()` reads `LLBackendHost`, `LLGoogleClientIDPrefix`, `LLAllowedDomain` from Info.plist (populated from xcconfig - see [auth and config](auth-and-config.md)) and hard-codes recording bounds (5-90 minutes), `whisperModel = "openai_whisper-large-v3"` and `devUseBundledModel` from env `DEV_USE_BUNDLED_MODEL=1`. An empty host becomes `backend-not-configured.invalid`.
- `LessonLensApp.sharedModelContainer` builds the `ModelContainer` for the nine model types. Under XCTest it returns an in-memory container. Otherwise it calls `PersistentStore.openContainer`, which opens the store in the app folder and returns an optional `StorageError` issue. `LessonLensApp`'s `onAppear` registers the bundled fonts and shows that issue once per launch through `AppState.handleError`.
- `AppState` (`@MainActor ObservableObject`) holds global auth/recording/error state. On init it restores a Keychain session; an expired access token leaves `isAuthenticated=false` but keeps the stored session so `AuthService.getValidSession` can try the 30-day refresh token.
- `AppState.swift` also defines the typed error enums (`AppError` wrapping `RecordingError`, `TranscriptionError`, `AnalysisError`, `NetworkError`, `ImportError`, `VideoImportError`, `VideoAnalysisError`, `StorageError`) surfaced by `ContentView`'s single alert. Copy in these messages must stay "coaching, not evaluation".
- `ContentView` shows `MainView` when `appState.isAuthenticated` and `LoginView` otherwise. Its `onAppear` seeds the technique catalogue in the database and migrates incomplete technique names from older analyses.

## Data model

```mermaid
erDiagram
    Recording ||--o| Transcript : cascade
    Recording ||--o| Analysis : cascade
    Recording ||--o| Reflection : cascade
    Recording ||--o{ ChatSession : cascade
    Analysis ||--o{ TechniqueEvaluation : cascade
    ChatSession ||--o{ ChatMessage : cascade
    Technique }o..o{ TechniqueEvaluation : "matched by techniqueId string"
```

- `Recording` (`@Attribute(.unique) id`): `title`, `duration`, `audioFilePath`, optional `videoFilePath` (both **relative** names under `~/Library/Application Support/com.peninsula.lessonlens/Recordings/`, resolved by `absoluteAudioPath`/`absoluteVideoPath`), `mediaType` (`audio|video`), `status`, `isImported`.
- `RecordingStatus`: `recording, recorded, uploading, transcribing, transcribed, analyzing, complete, failed`; `isProcessing` = uploading/transcribing/analyzing; `canBeAnalyzed` = `transcribed` with a transcript. Lifecycle diagram in [lesson workflow](lesson-workflow.md).
- `Transcript`: `fullText`, JSON-encoded `segmentsData` (`TranscriptSegment` with start/end/confidence) and `pausesData` (`TranscriptPause`). `Analysis`: summary, `strengthsData`/`growthAreasData`/`actionableNextStepsData` JSON arrays, `modelUsed`, `ratingsIncluded`, `frameworkId`. `TechniqueEvaluation`: `techniqueId`, denormalised `techniqueName`, optional `rating` (1-5), `wasObserved`, JSON `evidence`/`suggestions`. `Reflection`: `whatWentWell`, `whatToChange`, `isComplete`, `wasSkipped`, JSON `selfRatings` + `focusTechniqueIds`. `ChatSession`/`ChatMessage` (role string `user|assistant`). `UserSettings` holds preferences, including the selected framework.
- Array-valued fields are stored as `Data` with computed `[T]` accessors; follow that pattern for new list fields.
- The whole schema is listed in `LessonLensApp.sharedModelContainer`; a new `@Model` must be added there.

## Launch-time repairs (tested)

- `Recording.resetInterruptedProcessing(in:)` - any recording left in a processing status by a quit/crash returns to the last finished step (`analysis != nil` -> `complete`, `transcript != nil` -> `transcribed`, else `recorded`). Tests: `InterruptedProcessingTests` (`testMidProcessRecordingsFallBackToLastFinishedStep`, `testSettledRecordingsAreLeftAlone`).
- `Recording.finalizeInterruptedRecordings(in:directory:)` - settles recordings left at `recording` by a quit or crash mid-recording (nothing can be recording at launch). If the audio file exists the recording becomes `recorded` with the file's duration, or duration 0 when the file cannot be read, so the teacher can see it and delete it. If the audio file is gone, the recording row is deleted. No audio file is removed here. Tests: `InterruptedRecordingTests` (`testARecordingWithItsAudioBecomesRecordedWithTheFilesDuration`, `testAnUnreadableFileIsKeptAndTheSessionShownWithNoDuration`, `testARecordingWhoseAudioIsGoneIsDeleted`).
- `TranscriptionService.backfillMissingPauses(in:)` - rebuilds pauses from stored segments for old transcripts; idempotent. Tests: `PauseBackfillTests`.

`LessonLensApp.init` runs these three repairs in order: pause backfill, `resetInterruptedProcessing`, then `finalizeInterruptedRecordings`.

## Hazards

- **Schema change has a visible cost.** An incompatible `@Model` edit makes the store fail to open. The store is then renamed to a `LessonLens-backup-*.store` file and the teacher starts with an empty library and a notice; the sessions are kept, but they are no longer shown. Prefer additive properties with defaults (as `mediaType`, `ratingsIncluded`, `frameworkId` do) and discuss before changing schema. The recovery rules and tests are in [persistent store](persistent-store.md).
- Release builds are intentionally **not sandboxed**. The Release configuration uses `LessonLens-Release.entitlements`, which omits the app sandbox key, while the Debug configuration uses `LessonLens.entitlements`, which enables it. Release also turns the hardened runtime on (`ENABLE_HARDENED_RUNTIME = YES`); Debug turns it off. The store lives at `~/Library/Application Support/com.peninsula.lessonlens/LessonLens.store` (an older `default.store` is moved in on first launch), alongside the `com.peninsula.lessonlens/Recordings` folder (see [deployment and release](../operations/deployment-and-release.md)).
- Re-analysis creates a *copy* `Recording` that shares the original's media file; deleting a session removes a media file only when no other recording uses it as audio or video (see [media files and cleanup](lesson-workflow.md#media-files-and-cleanup)).

## Theme and shared UI

`Core/Theme/` holds the PSD brand layer used across feature views. `PSDTheme` (`PSDTheme.swift`) is the semantic palette: `accent` (a darker Sea Glass in light mode for WCAG AA contrast), backgrounds, feedback colors and `ratingColor(_:)`, the 1-5 scale from red through driftwood, meadow to whulge. `ratingNeedsBorder(_:)` returns true only for level 3, which would otherwise disappear on the page background. Recording and error states stay plain red by design, since they are functional rather than branded. `PSDTypography.swift` defines `PSDFonts`, whose `registerFonts()` is called from `LessonLensApp`'s `onAppear` to register the bundled Josefin Sans and Josefin Slab fonts (a font that fails to register is logged, not fatal) and provides the semantic font helpers. `PSDViewModifiers.swift` provides the `psdCard()` modifier and `LessonLensLogoView`/`PSDLogoView`, which fall back to SF Symbols when the logo PNGs are missing from the bundle. The rating palette is shared by `AnalysisFeedbackView`, the PDF/Markdown export views, the [growth dashboard](growth-dashboard.md), and the self-rating and comparison views in the [reflection flow](reflection-chat-export.md).

Change notes: a new rating color or palette entry belongs in `PSDTheme`, not in a view. No automated test covers the theme; verify visually with the Debug app build (see [build, test and CI](../operations/build-test-ci.md)).

## Where to start

UI navigation: `ContentView.swift` (`MainView`, `SidebarView`, `WelcomeView`). Persistence: `Core/Models/*`, with store location and recovery (`PersistentStore`, in `App/LessonLensApp.swift`) described in [persistent store](persistent-store.md). Cross-cutting services: `ServiceContainer.swift`. Run `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' test` (macOS only) for model or lifecycle changes.
