---
type: Application Feature
title: Settings, How It Works and Terms/Privacy views
description: The macOS Settings window (General, Techniques, Account, About), the UserSettings SwiftData preferences it persists, the How It Works explainer and the in-app Terms of Use and Privacy Policy view - what each controls, which preferences are actually read, and the watch-outs before changing them.
tags: [settings, preferences, user-settings, privacy, legal, onboarding, macos]
openwiki:
  roles: [domain, architecture]
  change_kinds: [preferences, content, legal-text]
  source_paths:
    - LessonLens/LessonLens/Features/Settings/SettingsView.swift
    - LessonLens/LessonLens/Core/Models/UserSettings.swift
    - LessonLens/LessonLens/App/LessonLensApp.swift
    - LessonLens/LessonLens/Core/Views/ContentView.swift
    - LessonLens/LessonLens/Features/HowItWorks/HowItWorksView.swift
    - LessonLens/LessonLens/Features/Legal/TermsAndPrivacyView.swift
  symbols: [SettingsView, GeneralSettingsTab, GeneralSettingsTab.findUnusedFiles, TechniquesSettingsTab, AccountSettingsTab, AboutTab, UserSettings, UserSettings.enabledTechniqueIds, UserSettings.setEnabledTechniqueIds, Recording.unusedMediaFiles, HowItWorksView, TermsAndPrivacyView, MainView]
  invariants:
    - UserSettings is keyed by the signed-in user's email; without a current user, SettingsView loads nothing and saves nothing.
    - Every change in the Settings window calls saveSettings(), which writes the whole settings row, so the row always mirrors the window's state.
    - Storing an empty technique list for a framework reads back as the full default list, so "Deselect All" does not survive a reload.
    - Only showTimestamps, selectedFrameworkId, per-framework technique selections and includeRatingsInAnalysis are read by app code; the other UserSettings fields are persisted but have no readers.
  validation_commands:
    - xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build
verified:
  - by: openwiki/0.9.0
    at: 2026-11-30T08:10:20.767Z
sources:
  - id: openwiki-source-33a86ef0cc98ee39aa8f569e
    resource: repo://docs/TERMS_AND_PRIVACY_DRAFT.md
  - id: openwiki-source-ce8b802c681005a324285eba
    resource: repo://LessonLens/LessonLens/App/LessonLensApp.swift
  - id: openwiki-source-507c26208f6fdb56922e580a
    resource: repo://LessonLens/LessonLens/Core/Models/Recording.swift
  - id: openwiki-source-58aeaf97552d46d4d3d71892
    resource: repo://LessonLens/LessonLens/Core/Models/UserSettings.swift
  - id: openwiki-source-efccee545cbdbcdaaff95b52
    resource: repo://LessonLens/LessonLens/Core/Views/ContentView.swift
  - id: openwiki-source-408eb064cd506d5962f16045
    resource: repo://LessonLens/LessonLens/Features/Analysis/AnalysisConfigurationSheet.swift
  - id: openwiki-source-a38221807b4cd985a78d50c4
    resource: repo://LessonLens/LessonLens/Features/HowItWorks/HowItWorksView.swift
  - id: openwiki-source-35b931922426bb9666739ed8
    resource: repo://LessonLens/LessonLens/Features/Legal/TermsAndPrivacyView.swift
  - id: openwiki-source-eb5e472ac00cdf98f93e270d
    resource: repo://LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
  - id: openwiki-source-76a285fb541eb8d7547ecc88
    resource: repo://LessonLens/LessonLens/Features/Settings/SettingsView.swift
  - id: openwiki-source-50e5f76413c27d6013f75ec6
    resource: repo://LessonLens/LessonLens/Resources/LessonLens-Release.entitlements
  - id: openwiki-source-b858e46076e2fdba89db310e
    resource: repo://LessonLens/LessonLens/Resources/LessonLens.entitlements
  - id: openwiki-source-24b3b235f3e56d8b14f5ed3e
    resource: repo://LessonLens/LessonLensTests/MediaCleanupTests.swift
  - id: openwiki-source-065a385f7d3d5b82b1dcf653
    resource: repo://scripts/setup.sh
generated: { by: "openwiki/0.9.0", at: "2026-11-30T08:10:20.767Z" }
---

# Settings, How It Works and Terms/Privacy views

These are the app's preference and explanatory surfaces. They share one boundary: they do not call the [Cloud Run API](../backend/cloud-run-api.md), and their only persistent state is the `UserSettings` row in SwiftData. The rest of the app reads that row when it builds an analysis or renders a transcript, so changes here have effects in the [lesson workflow](lesson-workflow.md) and the [frameworks catalog](frameworks-and-techniques.md).

**Consult this page when** adding a user preference, changing which technique is enabled by default, or editing the privacy and legal copy shown in the app.

## Where each surface lives

- **Settings window.** `LessonLensApp` declares a macOS `Settings` scene that shows `SettingsView` (with the shared `ModelContainer` and `ServiceContainer`). It is separate from the main window.
- **How It Works and Terms/Privacy.** These are not separate windows. `MainView` in `Core/Views/ContentView.swift` has `showingHowItWorks` and `showingTermsAndPrivacy` flags set from the sidebar. The detail pane checks them in this order: selected recording, Terms, How It Works, Framework Explorer, Growth dashboard, New Recording, Welcome.

```mermaid
flowchart TD
    S[Sidebar selection] --> R{selectedRecording set?}
    R -- yes --> RD[RecordingDetailView]
    R -- no --> T{showingTermsAndPrivacy?}
    T -- yes --> TP[TermsAndPrivacyView]
    T -- no --> H{showingHowItWorks?}
    H -- yes --> HW[HowItWorksView]
    H -- no --> F{Framework Explorer / Growth / New Recording}
    F --> W[WelcomeView otherwise]
```

*Detail-pane precedence in `MainView`: a selected recording always wins over the informational views.*

## Settings tabs

`SettingsView` is a `TabView` with four tabs. It is 500x400 and has no tests.

| Tab | Controls | Persisted where |
|---|---|---|
| General (`GeneralSettingsTab`) | "Show timestamps in transcript" toggle; a button that opens the recordings folder in Finder; "Remove Unused Files…", which lists and deletes recording files no session uses after confirmation | `UserSettings.showTimestamps`; the cleanup writes nothing to SwiftData |
| Techniques (`TechniquesSettingsTab`) | Framework segmented picker; per-technique toggles grouped by `TechniqueCategory`; Select All / Deselect All; info popover with look-fors and up to three example phrases | `selectedFrameworkId` and `frameworkTechniqueSelectionsData` (JSON map from framework raw value to technique ids) |
| Account (`AccountSettingsTab`) | Shows name and email from `AppState.currentUser`; Sign Out calls `appState.signOut()` | Not stored here; sign-in state lives in [auth and config](auth-and-config.md) |
| About (`AboutTab`) | Version and build from the bundle, district and "Powered by WhisperKit and Gemini" credits | Nothing |

The General tab's storage label reads `~/Library/Application Support/com.peninsula.lessonlens/`, but the "Open Recordings Folder" button opens the `Recordings` subfolder of that directory. Keep the two in step if the storage location changes.

<!-- openwiki: broken internal link [persistent-store.md#other-stores-and-unused-file-cleanup] heading anchor "other-stores-and-unused-file-cleanup" does not exist in "persistent-store.md". Fix the href or restore the target, then delete this comment. -->
"Remove Unused Files…" is the only destructive control in Settings. It is implemented in `GeneralSettingsTab.findUnusedFiles` and `removeUnusedFiles` on top of `Recording.unusedMediaFiles` and `Recording.removeUnreferencedMedia`, and it refuses to run while `PersistentStore.hasOtherStore` reports a set-aside or legacy store. The rules, guards and tests are in [lesson workflow](lesson-workflow.md#unused-file-cleanup-settings) and [persistent store](persistent-store.md#other-stores-and-unused-file-cleanup).

### How a change is saved

`SettingsView` keeps its own `@State` copy of the preferences. `loadSettings()` fetches the `UserSettings` row whose `userEmail` matches `AppState.currentUser.email`, or inserts a new row with defaults (framework `tlac`, all techniques enabled). Each `onChange` handler calls `saveSettings()`, which copies the state into the row and calls `modelContext.save()`. Switching the framework reloads the technique set for the new framework before saving.

## UserSettings (SwiftData model)

`Core/Models/UserSettings.swift` is a `@Model` with one row per user. Its fields fall into three groups:

- **Read by app code:** `showTimestamps` (transcript rendering in `RecordingDetailView`), `includeRatingsInAnalysis` (default for the analysis configuration sheet, which both `AnalysisConfigurationSheet` and `RecordingDetailView` read and write), and the framework and technique selections.
- **Persisted but not read:** `defaultRecordingTitle`, `autoStartTranscription`, `autoStartAnalysis`, `compactFeedbackView`. A search of `LessonLens/` finds no reader for them, so changing them has no effect today. Wire a reader before exposing them in the UI.
- **Legacy:** `enabledTechniquesData` is the pre-per-framework list, kept only as a fallback for TLAC.

`selectedFramework` falls back to `.tlac` when the stored raw value is unknown. `enabledTechniqueIds(for:)` returns the stored list for a framework when it is non-empty, then the legacy list for TLAC, then `FrameworkRegistry.defaultEnabledIds(for:)`. Technique ids are the join key used by the backend and by reflections, so the stored ids must match the registry ([frameworks and techniques](frameworks-and-techniques.md)).

## How It Works (`HowItWorksView`)

A static explainer with three steps (record or import; choose a framework; receive feedback) and a privacy panel. The copy says that audio is transcribed on-device and never uploaded, that video is sent to Google for analysis and deleted afterward, and that LessonLens is voluntary and not an evaluation tool. Those claims describe the data flow in the [architecture overview](../architecture/overview.md). If the pipeline changes, update this copy and the Terms view together.

## Terms of Use and Privacy (`TermsAndPrivacyView`)

The full policy is hardcoded Swift text in `TermsAndPrivacyView.swift`, not loaded from `docs/`. It has a visible "DRAFT - Pending Legal Review" banner, a "Last Updated" date and 13 numbered sections: overview, eligibility (`@psd401.net` only), voluntary use, data collected, processing, who can see data, retention and deletion, third-party services, student data, AI disclaimer, security, policy changes, and contact.

Section 4 and section 5 describe what the app sends and stores, so they must match the behavior in [lesson workflow](lesson-workflow.md) and [auth and config](auth-and-config.md). Treat any edit to this text as a legal-review change: the banner and date are intentional and should only be changed with the review.

## Change recipes

- **Add a user preference that changes behavior:** add a stored property with a default to `UserSettings` (a defaulted property migrates in place; if the store still fails to open it is set aside, see [persistent store](persistent-store.md)), add a control in the matching `SettingsView` tab, copy it into `@State` in `loadSettings()`, write it back in `saveSettings()`, and add the reader where the behavior lives.
- **Change default technique selection:** the defaults come from `FrameworkRegistry.defaultEnabledIds`; changing the stored-empty fallback in `UserSettings.enabledTechniqueIds(for:)` affects every framework.
- **Edit legal or explainer copy:** edit the Swift strings in the two views; no tests cover them. Keep the claims consistent with the data-flow rules in the [architecture overview](../architecture/overview.md).

## Watch out for

- **Deselect All is not durable.** `saveSettings()` stores `[]`, but `enabledTechniqueIds(for:)` treats an empty stored list as "unset" and returns every technique for the framework. After the Settings window reloads, all techniques are enabled again. Fix this in `UserSettings` if empty selections must be respected.
- **No current user, no settings.** `loadSettings()` returns early when `appState.currentUser` is nil, so Settings edits made in that state are not saved.
- **Settings is a second `ModelContainer` consumer.** It shares the same schema as the main window (`LessonLensApp`); a schema change must update both.
- **Terms section 11 does not match the build.** `TermsAndPrivacyView` says local data is stored "within the application's sandboxed storage", but Release builds are deliberately unsandboxed (`LessonLens/LessonLens/Resources/LessonLens-Release.entitlements` declares only the audio-input entitlement, while the Debug `LessonLens.entitlements` enables the app sandbox) and the store lives in the shared Application Support folder ([persistent store](persistent-store.md), [deployment and release](../operations/deployment-and-release.md)). Do not "fix" the sentence in code alone; it is legal copy that needs review.
- **Terms retention wording does not match the bucket rule.** The in-app Terms text (Section 5.2 video paragraph) says a failed deletion is backstopped "within about two days". `scripts/setup.sh` creates the upload bucket with a 1-day `Delete` lifecycle rule ([video analysis pipeline](../backend/video-analysis-pipeline.md)). Confirm the intended retention with legal review before changing either side; do not edit the Swift copy to match the script alone.
- **The Terms draft is stale on video.** `docs/TERMS_AND_PRIVACY_DRAFT.md` says video is uploaded to Google's Gemini Files API. The shipped path sends video to a temporary Google Cloud Storage bucket that the backend analyzes on Vertex AI and then deletes ([video analysis pipeline](../backend/video-analysis-pipeline.md)); the in-app `TermsAndPrivacyView` already names Google Cloud Storage. Flag the draft for legal review rather than editing the Swift text to match it.

## Validation

- Narrow: there are no focused unit tests for these views or for `UserSettings`; the cleanup helpers behind "Remove Unused Files…" are covered by `MediaCleanupTests` (`xcodebuild ... test -only-testing:LessonLensTests/MediaCleanupTests`). A build is the minimal check: `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build`.
- Manual check for preference changes: open Settings, toggle a value, relaunch, and confirm it persists. For technique selection, confirm that Deselect All behaves as described above.
- Expensive or unnecessary: running the full Swift test target is not needed for copy-only changes.
