---
type: Domain Model
title: Frameworks and techniques
description: The platform frameworks and Swift packages the macOS app is built on (SwiftUI, SwiftData, WhisperKit, Observation, AVFoundation), the seven bundled teaching frameworks and how techniques are defined and selected, and the coaching techniques and rating scale that drive the self-reflection flow, with pointers to where each is implemented.
tags: [frameworks, techniques, swiftui, swiftdata, whisperkit, swift-package-manager, reflection, coaching, tlac, danielson, rosenshine, avid, nbpts, psd-essentials, behavior-support]
openwiki:
  roles: [domain]
  change_kinds: [content, data-model, dependency]
  source_paths:
    - LessonLens/LessonLens/Core/Models/TeachingFramework.swift
    - LessonLens/LessonLens/Core/Models/Technique.swift
    - LessonLens/LessonLens/Core/Models/TechniqueEvaluation.swift
    - LessonLens/LessonLens/Core/Models/Reflection.swift
    - LessonLens/LessonLens/Core/Models/Analysis.swift
    - LessonLens/LessonLens/App/LessonLensApp.swift
    - LessonLens/LessonLens/App/ServiceContainer.swift
    - LessonLens/LessonLens/Features/Techniques/FrameworkRegistry.swift
    - LessonLens/LessonLens/Features/Techniques/TechniqueService.swift
    - LessonLens/LessonLens/Features/Techniques/Frameworks/TLACTechniques.swift
    - LessonLens/LessonLens/Features/Techniques/Views/FrameworkSelectionView.swift
    - LessonLens/LessonLens/Features/Analysis/AnalysisConfigurationSheet.swift
    - LessonLens/LessonLens/Features/Reflection/ReflectionFlowView.swift
    - LessonLens/LessonLens/Features/Reflection/ReflectionComparisonView.swift
    - LessonLens/LessonLens/Features/Reflection/SelfRatingPicker.swift
    - LessonLens/LessonLens/Features/Chat/ChatService.swift
    - LessonLens/LessonLens/Features/Transcription/TranscriptionService.swift
    - LessonLens/LessonLens/Features/Export/ExportService.swift
    - LessonLens/LessonLens.xcodeproj/project.pbxproj
    - LessonLens/Package.swift
    - LessonLens/LessonLensTests/IdleUnloaderTests.swift
    - shared/prompts/templates/components.ts
    - shared/prompts/templates/chat.ts
    - CloudRunBackend/src/routes/analyze.ts
    - CloudRunBackend/src/routes/chat.ts
  symbols: [TeachingFramework, Technique, TechniqueCategory, TechniqueEvaluation, RatingLevel, Reflection, TechniqueSelfRating, FrameworkRegistry.techniques, TechniqueService.getEnabledTechniques, TechniqueService.migrateIncompleteTeechniqueNames, ReflectionFlowView, ReflectionComparisonView, SelfRatingPicker, ChatService.buildReflectionSummary, TranscriptionService.transcribe, TranscriptionService.detectPauses, IdleUnloader, ServiceContainer, LessonLensApp]
  invariants:
    - Technique.id is the join key between prompts, backend replies, TechniqueEvaluation, Reflection self-ratings and focus ids; it must stay stable and unique across frameworks.
    - Framework definitions are compiled into the app; the backend treats techniques as opaque input (max 20 per request).
    - The lockfile Package.resolved is committed and excluded from wiki reading scope; swift-collections must not be re-resolved without a clean build and launch test.
  validation_commands:
    - xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-e119253b3c3737247dc63f2a
    resource: repo://.openwikiignore
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-d7d92599d8053b2c0c4ba2ac
    resource: repo://CloudRunBackend/src/input-limits.ts
  - id: openwiki-source-7697fd184e612d891a1d2779
    resource: repo://CloudRunBackend/src/routes/analyze.ts
  - id: openwiki-source-f8880910122b5e011b11ed1a
    resource: repo://CloudRunBackend/src/routes/chat.ts
  - id: openwiki-source-8ed08887fbe36c7ba512621d
    resource: repo://CloudRunBackend/tests/input-limits.test.ts
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-ce8b802c681005a324285eba
    resource: repo://LessonLens/LessonLens/App/LessonLensApp.swift
  - id: openwiki-source-ccfe048b537c7546adf6caa8
    resource: repo://LessonLens/LessonLens/App/ServiceContainer.swift
  - id: openwiki-source-8882850d608f776f1b737db7
    resource: repo://LessonLens/LessonLens/Core/Models/Analysis.swift
  - id: openwiki-source-9b4b4d921c1b1dd84da29731
    resource: repo://LessonLens/LessonLens/Core/Models/Reflection.swift
  - id: openwiki-source-6be0a3b0917337817d5b57f3
    resource: repo://LessonLens/LessonLens/Core/Models/TeachingFramework.swift
  - id: openwiki-source-4e8cf289fcd06e46d27e508f
    resource: repo://LessonLens/LessonLens/Core/Models/Technique.swift
  - id: openwiki-source-0e6751d0f40c4b85722c95ba
    resource: repo://LessonLens/LessonLens/Core/Models/TechniqueEvaluation.swift
  - id: openwiki-source-58aeaf97552d46d4d3d71892
    resource: repo://LessonLens/LessonLens/Core/Models/UserSettings.swift
  - id: openwiki-source-76b7e1e83acb393b18600817
    resource: repo://LessonLens/LessonLens/Features/Analysis/AnalysisService.swift
  - id: openwiki-source-fff11b7beb03c0dbfeb74159
    resource: repo://LessonLens/LessonLens/Features/Chat/ChatService.swift
  - id: openwiki-source-12fc1db33459b7eae294a9dd
    resource: repo://LessonLens/LessonLens/Features/Export/ExportService.swift
  - id: openwiki-source-eb5e472ac00cdf98f93e270d
    resource: repo://LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
  - id: openwiki-source-74f3a4e19e526e27e56d45f0
    resource: repo://LessonLens/LessonLens/Features/Reflection/ReflectionComparisonView.swift
  - id: openwiki-source-da38e6e403b6b520aafa2a71
    resource: repo://LessonLens/LessonLens/Features/Reflection/ReflectionFlowView.swift
  - id: openwiki-source-976113b6a7491645e5a9ad96
    resource: repo://LessonLens/LessonLens/Features/Techniques/FrameworkRegistry.swift
  - id: openwiki-source-53aff43cb6b63462ed4c5b46
    resource: repo://LessonLens/LessonLens/Features/Techniques/Frameworks/AVIDTechniques.swift
  - id: openwiki-source-06a0b473689cd01bbfc47512
    resource: repo://LessonLens/LessonLens/Features/Techniques/Frameworks/BehaviorSupportTechniques.swift
  - id: openwiki-source-4cb3e4f0014470a75cc55b03
    resource: repo://LessonLens/LessonLens/Features/Techniques/Frameworks/DanielsonTechniques.swift
  - id: openwiki-source-6aa7c5c671066e9fa3c82933
    resource: repo://LessonLens/LessonLens/Features/Techniques/Frameworks/NationalBoardTechniques.swift
  - id: openwiki-source-6cda6b32312a1c955ef9a937
    resource: repo://LessonLens/LessonLens/Features/Techniques/Frameworks/PSDEssentialsTechniques.swift
  - id: openwiki-source-b673fb47a585d5a87c3a535d
    resource: repo://LessonLens/LessonLens/Features/Techniques/Frameworks/RosenshineTechniques.swift
  - id: openwiki-source-f8fb2863262aed073538b796
    resource: repo://LessonLens/LessonLens/Features/Techniques/Frameworks/TLACTechniques.swift
  - id: openwiki-source-defe7cd304282f8dcecf661c
    resource: repo://LessonLens/LessonLens/Features/Techniques/TechniqueService.swift
  - id: openwiki-source-9e52a56b8281a04f8f209923
    resource: repo://LessonLens/LessonLens/Features/Transcription/TranscriptionService.swift
  - id: openwiki-source-c71d7631e5709fb8c265365c
    resource: repo://LessonLens/LessonLensTests/IdleUnloaderTests.swift
  - id: openwiki-source-72bc5e02e8c1b6197aebfa32
    resource: repo://LessonLens/Package.swift
  - id: openwiki-source-0e9ce1f07adad66fb0a62ada
    resource: repo://shared/prompts/builder.ts
  - id: openwiki-source-c74a128af95088b294cbab4c
    resource: repo://shared/prompts/templates/chat.ts
  - id: openwiki-source-96bcfd0a8b69fbfcbb615f27
    resource: repo://shared/prompts/templates/components.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Frameworks and techniques

This page covers two things. The first half lists the platform frameworks and Swift packages the macOS app is built on. The second half catalogs the bundled teaching frameworks and the coaching techniques that the self-reflection flow uses. For the end-to-end reflection, chat and export experience, see [Self-reflection, coaching chat and report export](reflection-chat-export.md); for the surrounding app architecture, see [App overview](overview.md).

## Platform frameworks and packages

| Framework or package | Role in the app | Where it is implemented |
|---|---|---|
| SwiftUI | All screens and the app entry point. `LessonLensApp` is an `App` with a `WindowGroup` for the main window and a `Settings` scene on macOS. | `App/LessonLensApp.swift`, `Features/Reflection/`, `Features/Techniques/Views/` |
| SwiftData | Persistence of every session object as `@Model` classes. The store is created in `LessonLensApp`; the store file handling is described in [Persistent store](persistent-store.md). | `Core/Models/*.swift`, `App/LessonLensApp.swift` |
| Observation (`@Observable`) | `ServiceContainer` is the app-wide dependency container, injected into the view tree with `.environment(ServiceContainer.shared)`. | `App/ServiceContainer.swift` |
| `ObservableObject` / `@Published` | Long-running services (transcription, video analysis, chat) publish progress and errors to SwiftUI. | `Features/Transcription/TranscriptionService.swift`, `Features/Analysis/VideoAnalysisService.swift`, `Features/Chat/ChatService.swift` |
| WhisperKit (Swift package) | On-device speech-to-text. Audio never leaves the Mac for transcription. | `Features/Transcription/TranscriptionService.swift` |
| AVFoundation | Recording, audio extraction from video, and video compression before upload. | `Features/Recording/RecordingService.swift`, `Features/Recording/AudioExtractionService.swift`, `Features/Analysis/VideoCompressionService.swift` |
| SwiftUI `ImageRenderer` and Core Graphics | Rendering the PDF report export. | `Features/Export/ExportService.swift`, `Features/Export/PDF/` |
| `URLSession` and `Codable` | JSON calls to the Cloud Run backend (analysis, chat, upload). | `Features/Chat/ChatService.swift`, `Features/Analysis/AnalysisService.swift` |
| XCTest | App-hosted unit tests in the `LessonLensTests` target. | `LessonLensTests/` |

### SwiftData models

`LessonLensApp` registers nine model types in its schema: `Recording`, `Transcript`, `Analysis`, `TechniqueEvaluation`, `Technique`, `UserSettings`, `Reflection`, `ChatSession` and `ChatMessage`. Unit tests run inside the app host and use an in-memory `ModelContainer` when `XCTestConfigurationFilePath` is set, so tests never open the teacher's real store.

Lists and nested values are stored as JSON `Data` columns with computed accessors. This pattern appears in `Reflection` (`selfRatingsData`, `focusTechniqueIdsData`), `Analysis` (strengths, growth areas, next steps) and `TechniqueEvaluation` (evidence, suggestions). Changing the shape of one of these structs changes what old rows decode to, so treat them as stored data, not free-form UI state.

### Swift packages and dependency pins

- The Xcode project declares WhisperKit as a remote Swift package (`XCRemoteSwiftPackageReference`, repository `argmaxinc/WhisperKit`, `upToNextMajorVersion` from `0.9.0`) and links its `WhisperKit` product into the `LessonLens` target.
- `LessonLens/Package.swift` is a legacy manifest that also names WhisperKit from `0.9.0`, but the Xcode build does not use it. Edit the Xcode project, not this file, when changing dependencies.
- The lockfile `LessonLens/LessonLens.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved` is committed. `.gitignore` ignores `Package.resolved` except that path, and `.openwikiignore` keeps it out of wiki reading scope. This page does not restate its resolved versions.
- **Pin warning (from `AGENTS.md`):** swift-collections 1.7.0 crashed the app at launch on macOS 26.7 with Xcode 27.0 (dyld `Symbol not found: _swift_initBorrow`); 1.3.0 works. Do not run Xcode's "Update to Latest Package Versions" and do not re-resolve packages without a clean build and a launch test.

## On-device transcription with WhisperKit

`TranscriptionService` is a `@MainActor` `ObservableObject` that wraps WhisperKit:

- The model name comes from `AppConfiguration.load()` (`openai_whisper-large-v3`). Setting the environment variable `DEV_USE_BUNDLED_MODEL=1` switches development builds to a bundled `openai_whisper-base` copy.
- `performTranscription` decodes in English with temperature 0 and fallback, uses voice-activity-detection chunking, and requests word timestamps. Segments become `TranscriptSegment` values with confidence derived from the average log probability.
- Model residency is handled by `IdleUnloader<WhisperKit>` (defined in the same file, `@MainActor`). `transcribe` calls `begin()` before work and `end()` in a `defer`. The model stays loaded for 5 minutes after the last use. Concurrent uses share a single load, and a failed load ends its own use so the next call retries.
- Pauses are gaps of at least `pauseThreshold` (3.0 seconds) between consecutive segments. `backfillMissingPauses` rebuilds pauses for saved transcripts that lack them; `LessonLensApp.init` runs it on every launch.
- Recordings are written at 44.1 kHz; WhisperKit resamples internally.

## Teaching frameworks and techniques (catalog)

### What is shipped

`TeachingFramework` (a `String` enum, raw value stored in `Analysis.frameworkId`) has seven cases, each with `displayName`, `shortName`, `description` and `learnMoreURL`:

| Case | Source file | Notes |
|---|---|---|
| `tlac` | `Frameworks/TLACTechniques.swift` | Curated subset (comment: the 10 techniques most identifiable from dialogue) of Lemov's Teach Like a Champion |
| `danielson` | `DanielsonTechniques.swift` | Domains 2 and 3 components |
| `rosenshine` | `RosenshineTechniques.swift` | Principles of Instruction |
| `avid` | `AVIDTechniques.swift` | WICOR |
| `nationalBoard` | `NationalBoardTechniques.swift` | Five Core Propositions |
| `psdEssentials` | `PSDEssentialsTechniques.swift` | ids prefixed `psd-` (e.g. `psd-formative-assessment-feedback`) |
| `behaviorSupport` | `BehaviorSupportTechniques.swift` | proactive/responsive behaviour strategies |

The product-facing description and attribution (trademarks are owned by the framework originators; the app is not affiliated) are in the root `README.md`.

### How a technique is defined

Each framework file exposes `static func createTechniques() -> [Technique]`. A `Technique` is a SwiftData `@Model` with `id` (unique, e.g. `no-opt-out`), `name`, `category` (`TechniqueCategory`: questioning, engagement, feedback, management, instruction, differentiation), `descriptionText`, `frameworkId`, `sortOrder`, and JSON-backed `lookFors` / `exemplarPhrases`. These last two are exactly what the prompt builder prints for the model ([shared prompts](../backend/shared-prompts.md)), so their wording is prompt content.

### Selection path

`FrameworkRegistry` (pure static switch over the enum) is the single place mapping a framework to its technique list; it also offers `allTechniques()`, `techniquesByCategory`, `defaultEnabledIds` (all ids) and lookup by id. `TechniqueService` (held by the [service container](overview.md)) caches per-framework lists and provides `getEnabledTechniques(for:enabledIds:)`, which is what the [lesson workflow](lesson-workflow.md) passes to `AnalysisService`/`VideoAnalysisService`. The user picks framework and techniques in `AnalysisConfigurationSheet` / `FrameworkSelectionView` / `TechniqueChecklistView` (last choices persisted via `UserSettings`, edited in the [Settings window](settings-and-legal.md)). `FrameworkExplorerView` is the read-only browser. The [Growth dashboard](growth-dashboard.md) filters completed analyses by `Analysis.frameworkId`.

`TechniqueService.initializeTechniquesInDatabase` seeds built-in techniques into SwiftData once (called from `ContentView.onAppear`), and `migrateIncompleteTeechniqueNames` (typo is in the symbol name) is a one-time `UserDefaults`-guarded fix that replaces evaluation names that stored only a code like `3b` with the full technique name.

### How technique ids flow through analysis

One `Technique.id` string travels from the registry to the model and back. The app selects ids, the backend only passes them through, and the app matches the returned ids to build the stored evaluations.

1. `UserSettings.enabledTechniqueIds(for:)` returns the saved selection for the framework. An empty saved selection falls back to every id from `FrameworkRegistry.defaultEnabledIds`.
2. `RecordingDetailView` calls `TechniqueService.getEnabledTechniques(for:enabledIds:)`, which filters the registry's technique list by those ids. Ids that match no registry entry are dropped here, so they never reach the backend.
3. `AnalysisService.performAnalysis` encodes each technique as a `TechniqueDefinition` (`id`, `name`, `description`, `lookFors`, `exemplarPhrases`) and posts it to `/analyze` with `includeRatings` and any pause data. The video path does the same through `VideoAnalysisService`.
4. `analyze.ts` enforces the request caps, then `buildAnalysisPrompt` prints each technique's `ID:` line. The route copies the `techniqueId` from the model's JSON into `technique_id` without checking it against the request ids.
5. `AnalysisService.parseAnalysisResponse` looks up each returned `technique_id` in the sent techniques to set the display name. If nothing matches, the raw id is used as the name. Each reply becomes a `TechniqueEvaluation` whose `techniqueId` is the returned value.

```mermaid
sequenceDiagram
    participant US as UserSettings
    participant RD as RecordingDetailView
    participant TS as TechniqueService
    participant AS as AnalysisService
    participant BE as analyze route
    participant GM as Gemini
    US->>RD: enabled ids for framework
    RD->>TS: getEnabledTechniques for framework and ids
    TS-->>RD: registry techniques with matching ids
    RD->>AS: analyze with techniques
    AS->>BE: POST analyze with TechniqueDefinition id
    BE->>GM: prompt lists ID per technique
    GM-->>BE: technique_evaluations with techniqueId
    BE-->>AS: technique_id per evaluation
    AS-->>RD: TechniqueEvaluation with techniqueId and name
```

Caption: the same technique id is selected in the app, sent as `id`, echoed by the model, and stored on the `TechniqueEvaluation`; nothing in this path renames it.

### Analysis rating scale

When a technique is observed, the model rates how fully it was carried out, not how often. `RatingLevel` is the app-side copy of the scale and must match `RATING_SCALE` in `shared/prompts/templates/components.ts`:

| Rating | Label | Meaning |
|---|---|---|
| 1 | Emerging | Attempted, with few look-fors present. |
| 2 | Developing | Used with some look-fors present; key elements missing, or uneven when it came up more than once. |
| 3 | Established | Used as intended, with most look-fors present. |
| 4 | Refining | Used as intended, with attention to finer points such as timing, wording and follow-through. |
| 5 | Extending | Used as intended and taken further: adapted to individual students, or students took it up themselves with little prompting. |

A technique that did not come up has `wasObserved = false` and no rating ("Not observed"). `TechniqueEvaluation.rating` is optional for this reason, and `Analysis.averageRating` skips unrated evaluations.

## Coaching techniques in the reflection flow

The reflection wizard takes its technique list from the analysis, not from the framework catalog. Every `TechniqueEvaluation` on the `Analysis` becomes a self-rating row, including techniques the AI marked as not observed, so the teacher can still rate them.

```mermaid
flowchart TD
    A["Analysis with TechniqueEvaluation rows"] --> B["ReflectionFlowView steps 1 to 5"]
    B --> C["Submit saves Reflection and sets recording.reflection"]
    B --> D["Skip saves Reflection with wasSkipped"]
    C --> E["ReflectionComparisonView shows self vs AI"]
    C --> F["ChatService.buildReflectionSummary adds teacher context"]
    D --> G["Feedback shown with no reflection in chat"]
```

Caption: how the reflection data produced from one analysis is reused in the comparison view and the coaching chat.

### Steps and defaults

`ReflectionFlowView` is a five-step wizard (`totalSteps = 5`):

1. **What went well**: free text.
2. **What to change**: free text.
3. **Self-rating**: one `SelfRatingPicker` per technique, 1 to 5 stars, using the `RatingLevel` labels. Each row starts at `3` (Established).
4. **Focus**: the teacher picks techniques to prioritize. `toggleFocusTechnique` refuses a third selection, so the "Select up to 2" warning in the view cannot appear in practice.
5. **Review**, then **Submit Reflection**.

**Skip to Feedback** is available on every step. It inserts a `Reflection` with `isComplete = false` and `wasSkipped = true` and links it to the recording, so the flow does not show again for that analysis.

Submitting creates a `Reflection` with the text, the `TechniqueSelfRating` array and the focus ids, saves the model context, and links the reflection to the `Recording`. A save failure is reported through `AppState.handleError`.

### Where the reflection is reused

- `RecordingDetailView` shows `ReflectionFlowView` only while `recording.reflection == nil`. Once a reflection exists, a completed (not skipped) reflection shows `ReflectionComparisonView` above the feedback.
- `ReflectionComparisonView` lists self-ratings beside the AI ratings with a delta. The AI column shows "--" when the technique has no AI rating. The table is shown only when `Analysis.ratingsIncluded` is true.
- `ChatService.buildReflectionSummary` returns nil unless the reflection is complete and not skipped. Otherwise it summarizes what went well, what to change and the focus techniques, and the chat request sends that block as `reflection_summary`. The `/chat` route passes it into the coaching prompt as `<teacher_reflection>` content.
- Re-analysis clears the reflection and chat session, so reflection data always refers to the analysis it was written against.

### Invariants and failure modes

- Self-ratings, focus ids, `TechniqueEvaluation.techniqueId` and the prompt's `techniqueId` all use `Technique.id`. Renaming an id orphans stored reflections, so keep ids stable.
- `Reflection.selfRatings` and `focusTechniqueIds` decode with `try?`. Malformed JSON therefore reads as an empty list rather than an error.
- Reflection content stays on the Mac. The backend stores no reflection data; it only receives the summary inside a chat request.

## Change recipes

- **Add or edit a technique**: edit the framework file; keep `id` unchanged for existing techniques (saved `TechniqueEvaluation.techniqueId`, `Reflection.selfRatings` and `focusTechniqueIds` reference it); set `frameworkId` and a unique `sortOrder`. Because the seeding in SwiftData only runs when no built-in rows exist, edits to existing rows do not rewrite stored `Technique` records, but analysis uses the registry (code) definitions, not the stored rows.
- **Add a framework**: add a `TeachingFramework` case with all five computed properties, a `*Techniques.swift` file, a case in `FrameworkRegistry.techniques(for:)`; then check exhaustive `switch` sites compile (build). Update the README framework list and `docs/help` content if user-visible.
- **Change the rating scale**: update `RatingLevel`, `RATING_SCALE` in `shared/prompts/templates/components.ts`, and the chat summary labels together. Stored ratings are integers 1 to 5, so the scale's numbers must not change.
- **Change reflection steps**: edit `totalSteps` and the `switch` in `ReflectionFlowView`. Keep the `Reflection` JSON fields compatible with older rows.
- **Upgrade WhisperKit or other packages**: follow the pin warning above, then run a clean build and launch the Debug app to check for dyld errors.
- Keep the request caps in mind (`CloudRunBackend/src/routes/analyze.ts` and `CloudRunBackend/src/input-limits.ts`). `/analyze` rejects more than 20 techniques, a transcript over 100,000 characters or more than 100 pauses with HTTP 400, and it also rejects any technique whose id, name or description, or any look-for or exemplar phrase, exceeds its field cap. The largest bundled framework has 10 techniques (58 in total), so enabling a whole framework stays under the 20-technique cap today.

## Verification

- Build: `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build`. The Swift app is not part of CI, so run this on a Mac.
- No unit tests cover the framework catalog or the reflection wizard. Adding a framework therefore has no automated test: after adding a `*Techniques.swift` file, run the build, then verify manually in the Framework Explorer, enable its techniques, run an analysis on a short transcript and check that the evaluations show the expected names. Validate reflection changes by completing, skipping and re-opening a reflection.
- Backend request caps are covered by `CloudRunBackend/tests/input-limits.test.ts`, which includes a case where 20 maximum-size techniques are accepted.
- `IdleUnloaderTests` pins the WhisperKit residency rules (idle unload, grace-period reuse, shared concurrent loads, retry after a failed load). Run it with `-only-testing:LessonLensTests/IdleUnloaderTests` after changing `TranscriptionService` load behaviour.
