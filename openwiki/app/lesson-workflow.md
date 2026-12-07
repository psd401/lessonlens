---
type: Workflow
title: Lesson workflow (record/import -> transcribe -> analyze)
description: The core teacher pipeline in the macOS app - capture or import audio/video, on-device WhisperKit transcription with pause detection, text or video analysis through the backend, status lifecycle, re-analysis copies and failure handling.
tags: [recording, transcription, whisperkit, analysis, status-lifecycle]
openwiki:
  roles: [workflow, domain]
  change_kinds: [lifecycle, api-client, transcription]
  source_paths:
    - LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
    - LessonLens/LessonLens/Features/Recording/RecordingService.swift
    - LessonLens/LessonLens/Features/Recording/AudioImportService.swift
    - LessonLens/LessonLens/Features/Recording/VideoImportService.swift
    - LessonLens/LessonLens/Features/Recording/AudioExtractionService.swift
    - LessonLens/LessonLens/Features/Transcription/TranscriptionService.swift
    - LessonLens/LessonLens/Features/Analysis/AnalysisService.swift
    - LessonLens/LessonLens/Features/Analysis/VideoAnalysisService.swift
    - LessonLens/LessonLens/Core/Models/Recording.swift
  symbols: [RecordingDetailView, TranscriptionService.transcribe, TranscriptionService.detectPauses, IdleUnloader, AnalysisService.analyze, VideoAnalysisService.analyzeVideo, VideoAnalysisMethod, Recording.statusAfterInterruptedProcessing, Recording.deleteWithMedia, Recording.removeUnreferencedMedia, Recording.replaceAudioFile, Recording.unusedMediaFiles, GeneralSettingsTab.findUnusedFiles]
  test_paths:
    - LessonLens/LessonLensTests/PauseDetectionTests.swift
    - LessonLens/LessonLensTests/PauseBackfillTests.swift
    - LessonLens/LessonLensTests/IdleUnloaderTests.swift
    - LessonLens/LessonLensTests/VideoAnalysisServiceTests.swift
    - LessonLens/LessonLensTests/InterruptedProcessingTests.swift
    - LessonLens/LessonLensTests/InterruptedRecordingTests.swift
    - LessonLens/LessonLensTests/MediaCleanupTests.swift
  invariants:
    - Recorded or extracted audio files are never uploaded; transcription stays on-device, and only transcript text (text analysis) or a 720p compressed video copy (Video Analysis) goes to the backend.
    - A pause is a gap of at least 3.0 seconds between consecutive transcript segments.
    - Every failure path returns the recording to a retryable status rather than leaving it in a processing status.
    - The WhisperKit model stays loaded only while a transcription runs or within the 5-minute idle grace period; a failed load is not cached.
  validation_commands:
    - xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/PauseDetectionTests
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-b4e27e927e55e72a82bedbeb
    resource: repo://CloudRunBackend/src/routes/analyze-video.ts
  - id: openwiki-source-ce8b802c681005a324285eba
    resource: repo://LessonLens/LessonLens/App/LessonLensApp.swift
  - id: openwiki-source-ccfe048b537c7546adf6caa8
    resource: repo://LessonLens/LessonLens/App/ServiceContainer.swift
  - id: openwiki-source-507c26208f6fdb56922e580a
    resource: repo://LessonLens/LessonLens/Core/Models/Recording.swift
  - id: openwiki-source-76b7e1e83acb393b18600817
    resource: repo://LessonLens/LessonLens/Features/Analysis/AnalysisService.swift
  - id: openwiki-source-3e4f534a90641bc31231dd07
    resource: repo://LessonLens/LessonLens/Features/Analysis/VideoAnalysisService.swift
  - id: openwiki-source-81080e5d1aa16fd0b751cd95
    resource: repo://LessonLens/LessonLens/Features/Analysis/VideoCompressionService.swift
  - id: openwiki-source-e997ffa306d6ed4ce5c178db
    resource: repo://LessonLens/LessonLens/Features/Recording/AudioExtractionService.swift
  - id: openwiki-source-c7c0e499f9ea1c3068dd4071
    resource: repo://LessonLens/LessonLens/Features/Recording/AudioImportService.swift
  - id: openwiki-source-aa3c62e277a2fa2830f435b4
    resource: repo://LessonLens/LessonLens/Features/Recording/NewRecordingView.swift
  - id: openwiki-source-eb5e472ac00cdf98f93e270d
    resource: repo://LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
  - id: openwiki-source-e996e58357dba5616e2d4c45
    resource: repo://LessonLens/LessonLens/Features/Recording/RecordingService.swift
  - id: openwiki-source-873fe79869dba1e1daa46ad9
    resource: repo://LessonLens/LessonLens/Features/Recording/VideoImportService.swift
  - id: openwiki-source-9e52a56b8281a04f8f209923
    resource: repo://LessonLens/LessonLens/Features/Transcription/TranscriptionService.swift
  - id: openwiki-source-c71d7631e5709fb8c265365c
    resource: repo://LessonLens/LessonLensTests/IdleUnloaderTests.swift
  - id: openwiki-source-eff263c525ee586db49a996c
    resource: repo://LessonLens/LessonLensTests/InterruptedProcessingTests.swift
  - id: openwiki-source-24b3b235f3e56d8b14f5ed3e
    resource: repo://LessonLens/LessonLensTests/MediaCleanupTests.swift
  - id: openwiki-source-95933f71406286821854873c
    resource: repo://LessonLens/LessonLensTests/PauseDetectionTests.swift
  - id: openwiki-source-b92153c59c6378d6bcdc477a
    resource: repo://LessonLens/LessonLensTests/VideoAnalysisServiceTests.swift
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Lesson workflow

The pipeline is orchestrated by `RecordingDetailView` (private methods `startTranscription`, `startAnalysis(of:...)`, `startVideoAnalysis`, `startAudioExtractionAndTranscription`, `reanalyzeAsNewSession`, `deleteRecording`), which calls services obtained from the [`ServiceContainer`](overview.md). Each service owns one concern and talks to the [Cloud Run API](../backend/cloud-run-api.md) with a bearer token from `AuthService.getValidSession(updating:)` ([auth and config](auth-and-config.md)).

## Inputs

| Input | Service | Rules |
|---|---|---|
| Live recording | `RecordingService` (AVAudioRecorder, level metering, mic permission) | 5-90 minutes (`validateDuration`, `AppConfiguration`); release app needs the `audio-input` entitlement |
| Audio import | `AudioImportService.importAudioFile` | m4a/mp3/wav/aiff/caf; same 5-90 minute bounds (`ImportError`) |
| Video import | `VideoImportService.importVideoFile` | mp4/mov/m4v/webm, `maxFileSize` 10 GB, duration validated; creates `Recording(mediaType: .video, status: .recorded)` reusing the file name for both audio and video paths |

A live session is inserted as a `Recording` with status `recording` when capture starts, becomes `recorded` when the teacher stops, and is deleted if the teacher discards it. The recorder also stops by itself at the 90-minute limit (the duration timer in `RecordingService`); `NewRecordingView` then saves the session as `recorded`, just as the Stop button does. Imports are created directly as `recorded`.

### Capture, import and result views

The entry points live in `ContentView`'s toolbar **Add** menu: New Recording, Import Audio (`fileImporter` filtered by `AudioImportService.supportedTypes`) and Import Video (a sheet hosting `VideoImportView`). New Recording shows `NewRecordingView` in the detail pane. It drives `services.recordingService` for permission, start, stop and cancel, and reads its published `currentDuration` and `audioLevel`. Its own `minDuration`/`maxDuration` constants (5 and 90 minutes) mirror the service bounds; cancelling mid-recording asks for confirmation first. `VideoImportView` previews the chosen file with `NativeVideoPlayer` and shows a 5-20 minute recommendation, which is advisory; the hard checks run in `VideoImportService.importVideoFile`, which it calls before handing the new `Recording` back to `ContentView`.

Inside `RecordingDetailView`, `VideoPlayerView` plays the recording's video when there is one. Once an `Analysis` exists the detail view renders `AnalysisFeedbackView` as coaching feedback for the teacher alone: summary, strengths and growth areas, technique evaluations (ratings shown only when `Analysis.ratingsIncluded`), next steps, and a **Coaching Chats** card. That card opens `ChatListView` as a sheet; the chat flow itself is documented in [reflection, chat and export](reflection-chat-export.md).

## Status lifecycle

`RecordingStatus` has eight cases: `recording`, `recorded`, `uploading`, `transcribing`, `transcribed`, `analyzing`, `complete` and `failed`. Only `uploading`, `transcribing` and `analyzing` are processing states (`RecordingStatus.isProcessing`). The detail view chooses its action panel from the status, so each state shows one set of actions.

```mermaid
stateDiagram-v2
    [*] --> recording: capture starts
    [*] --> recorded: import audio or video
    [*] --> transcribed: re-analysis copy
    recording --> recorded: stop or auto-stop at 90 min
    recording --> [*]: discard or missing audio at launch
    recorded --> transcribing: Start Transcription or Audio Only
    transcribing --> transcribed: transcript saved
    transcribing --> recorded: failure
    transcribed --> analyzing: Configure and Analyze
    analyzing --> complete: analysis saved
    analyzing --> transcribed: text analysis failure or cancel
    recorded --> uploading: Video Analysis
    uploading --> analyzing: upload finished
    uploading --> recorded: failure or cancel
    analyzing --> recorded: video analysis failure
    complete --> [*]
```

Caption: Status transitions driven by `RecordingDetailView`, `NewRecordingView` and launch recovery in `Recording.swift`. `recorded` and `transcribed` are the resting states that failures return to. Launch recovery is not drawn: it moves any `uploading`, `transcribing` or `analyzing` session to its last finished step (see below).

Notes on the transitions:

- **Transcription** (`startTranscription`, `startAudioExtractionAndTranscription`): the status becomes `transcribing`. Success stores the transcript and sets `transcribed`. Any error reverts to `recorded` and reports a transcription error.
- **Text analysis** (`startAnalysis(of:)`): the status becomes `analyzing` as soon as the analysis starts, before the session token is requested. Success clears `reflection` and `chatSessions`, stores the analysis with its `frameworkId`, and sets `complete`. Cancellation (`AuthError.cancelled`) and every other error revert to `transcribed`.
- **Video analysis** (`startVideoAnalysis`): the status becomes `uploading` (the panel shows "Preparing Video..." during compression and "Uploading Video..." during upload). When the upload finishes, `onUploadComplete` moves it to `analyzing`. The analysis is saved and the status set to `complete` without waiting for the transcript, which is attached later on a best-effort basis. Any failure reverts to `recorded`, not `transcribed`, so the teacher picks the method again.
- **`failed`** is defined, has a display label and a `FailedRecordingView` branch, but no code assigns it. Failure handlers always revert to the last resting state instead.
- **Launch recovery** runs from `LessonLensApp.init`: `TranscriptionService.backfillMissingPauses`, then `Recording.resetInterruptedProcessing`, then `Recording.finalizeInterruptedRecordings` (covered by `InterruptedProcessingTests` and `InterruptedRecordingTests`). Reset maps any processing status to the last finished step: `complete` if an analysis exists, `transcribed` if a transcript exists, otherwise `recorded`. Finalize settles a session still at `recording`: if its audio file exists it becomes `recorded` with the file's duration (0 if the file can't be read), and if the file is gone the session is deleted. Launch recovery never deletes an audio file.

Completed sessions offer **Re-analyze**, which makes a new `Recording` copy titled `"<title> (Re-analysis <date>)"` (sharing the media file and copying `segmentsData`/`pausesData`) so the original feedback, reflection and chats are kept; plain re-analysis of a `transcribed` recording, and any new analysis, clears `reflection` and `chatSessions` on the target recording.

## Transcription (on-device)

`TranscriptionService` wraps WhisperKit: `loadModel()` uses `config.whisperModel` (`openai_whisper-large-v3`, downloaded on demand) or, when `DEV_USE_BUNDLED_MODEL=1` and a bundled folder is found, `openai_whisper-base`. `transcribe` runs `DecodingOptions(language: "en", wordTimestamps: true, chunkingStrategy: .vad)`, maps results to `TranscriptSegment`s (confidence = `exp(avgLogprob)`), and derives `TranscriptPause`s with `detectPauses(in:threshold:)` where `pauseThreshold = 3.0` s (`preceding`/`following` text are 5-word snippets). `detectPauses` is `nonisolated static` so stored segments can be reprocessed without Whisper (`backfillMissingPauses`). Progress comes from a 0.5 s timer polling `whisperKit.progress`. Bundled model files are in an ignored resources path and are not documented here.

A failed model load surfaces as `TranscriptionError.modelLoadFailed`; a failed decode surfaces as `processingFailed`. Both reach the detail view as a transcription error, and the recording reverts to `recorded`.

### Model residency (idle unloading)

The Whisper model is several GB, so `TranscriptionService` does not keep it for the app's lifetime. Its `model` property is an `IdleUnloader<WhisperKit>` built with a 5-minute `idleDelay` around `loadModel()`. `transcribe` calls `model.begin()` before any work and `model.end()` in a `defer`, so the countdown starts however the transcription exits. `IdleUnloader` (in the same file, generic over `Resource`, `@MainActor`) has these rules:

- Concurrent `begin()` calls share one in-flight load.
- A `begin()` during the grace period reuses the loaded model and cancels the pending unload.
- The model is released only when the last use ends and the delay passes with no new use.
- A failed load ends its own use inside `begin()` and is not cached, so the next use retries.

```mermaid
stateDiagram-v2
    [*] --> Unloaded
    Unloaded --> Loading: begin, no model loaded
    Loading --> Loaded: load succeeds
    Loading --> Unloaded: load fails, use ended, nothing cached
    Loaded --> Loaded: begin or end while uses remain
    Loaded --> GracePeriod: last end, idle timer starts
    GracePeriod --> Loaded: begin, timer cancelled
    GracePeriod --> Unloaded: idle delay passes with no uses
```

Caption: `IdleUnloader` residency states for the WhisperKit model. `TranscriptionService.transcribe` drives it through `begin()` and `end()`.

Tests: `PauseDetectionTests` (gap at/above threshold detected, below ignored, unsorted input ordered, single segment none), `PauseBackfillTests` (backfill only when missing, idempotent). `IdleUnloaderTests` pins the residency rules: `testUnloadsAfterTheIdleDelay`, `testAUseDuringTheGracePeriodReusesTheModel`, `testConcurrentUsesShareOneLoad`, `testItStaysLoadedUntilTheLastUseEnds`, `testAFailedLoadEndsItsUseAndTheNextUseRetries`, `testReloadsAfterUnloading`. These use short delays, so they run quickly without WhisperKit.

## Text analysis

`AnalysisService.analyze` POSTs `{transcript, techniques[{id,name,description,lookFors,exemplarPhrases}], includeRatings, pauseData}` to `/analyze` (300 s timeout; `pauseData` is nil when there are no pauses). The body carries transcript text and a pause summary only; no audio is sent. It decodes the snake_case reply into `Analysis` + `TechniqueEvaluation`s (matching technique names by id). Status mapping: 200 ok; 429 `rateLimited`; 401/403 auth failure; 5xx `serviceUnavailable`. The backend limits (100k-char transcript, 20 techniques, 100 pauses) are in [Cloud Run API](../backend/cloud-run-api.md). After success the caller stores `analysis.frameworkId = framework.rawValue`, which the [Growth dashboard](growth-dashboard.md) filters on.

## Video analysis

Video recordings have two analysis paths, chosen by the buttons in `VideoAnalysisOptionsView`:

- **Video Analysis** (`showingVideoAnalysisConfig` then `startVideoAnalysis`) uploads a copy of the video. `VideoAnalysisService.analyzeVideo` compresses the file to a 720p copy (`AVAssetExportPreset1280x720`), rejects an empty or larger-than-2 GB copy (`maxUploadSize`), asks `/upload/initiate/gcs` for a Cloud Storage upload URL, PUTs the copy to it, and then calls `/analyze/video` with the object name and the recording's duration (600 s timeout). The backend deletes the uploaded object in a `finally` block after analysis, and the client deletes its local compressed copy. The compressed copy keeps the video's audio track, so the video content, including speech, goes to Gemini through the backend in this path.
- **Audio Only** (`startAudioExtractionAndTranscription`) extracts the audio track on-device, replaces the recording's audio file, and transcribes it locally. Only the resulting text later goes to `/analyze`, through the text path above. No audio file is uploaded.

`VideoAnalysisMethod` (`geminiVideo`, `geminiText`, with cost strings) is defined in `VideoAnalysisService.swift`, but nothing else references it. The visible choice is the two `AnalysisMethodCard`s in `VideoAnalysisOptionsView`, which carry the same cost labels and call the two actions above. Treat the enum as dead code unless a caller is added.

In `startVideoAnalysis`, the analysis and an on-device transcript extraction (`extractAndTranscribe`: `AudioExtractionService` then `TranscriptionService`) run in parallel. The analysis is saved immediately and `status` becomes `complete` without waiting; the transcript is attached later on a best-effort basis (needed for chat; chat extracts it on demand for video-only recordings). Transcript failures are swallowed with `try?`, so a missing transcript never blocks the analysis. If the analysis throws, the transcript task is cancelled.

Errors are classified by `VideoAnalysisError`. `offersTranscriptFallback` is true for `compressionFailed`, `compressedTooLarge` and `videoRejected`. A `videoRejected` error comes from the backend returning 502 with an upstream 400, which means Vertex rejected the video itself, for example because it is too long. For these, `videoFallbackMessage` shows an inline notice with an **Analyze from Transcript** button (it runs Audio Only) instead of an alert. Other video errors revert the status to `recorded` and raise an alert.

## Media files and cleanup

A `Recording` stores bare file names (`audioFilePath`, `videoFilePath`) that resolve inside the app's `Recordings` folder (`Recording.recordingsDirectory`, under Application Support). All deletion and audio replacement goes through the "Media File Cleanup" extension in `Core/Models/Recording.swift`, not ad-hoc `FileManager` calls:

- `Recording.deleteWithMedia` runs when the teacher deletes a session (`RecordingDetailView.deleteRecording`). It captures both file names, deletes the recording and saves, and removes the files only after the save succeeds. If the save fails, the delete is rolled back and no file is removed, so the session stays in the library with its media.
- `replaceAudioFile(with:in:directory:)` runs after on-device extraction (`RecordingDetailView`, and `ChatPanelView` when chat extracts audio on demand). It points the recording at the new audio, saves, then removes the previous audio file. It never removes the video.
- `Recording.removeUnreferencedMedia` deletes a named file only when no remaining recording uses it as its audio or video. It skips empty names, names containing `/`, `.` and `..`, so nothing outside the folder can be touched. It returns the names it removed.

### Unused-file cleanup (Settings)

Files left behind by older deletes and re-extractions can be reclaimed from **Settings > General > Remove Unused Files…** (`GeneralSettingsTab.findUnusedFiles`). The flow is deliberately conservative:

1. `PersistentStore.hasOtherStore(appSupport:)` runs first. If a set-aside `LessonLens-backup-*.store` or an unreadable/LessonLens `default.store` exists, or the `com.peninsula.lessonlens` folder cannot be listed, the cleanup refuses with a "can't confirm" message, because sessions in that other store still point at these files. See [persistent store](persistent-store.md).
2. `Recording.unusedMediaFiles(in:directory:now:)` lists regular files in `Recordings/` that no recording uses as audio or video, with their sizes. It skips anything modified or attribute-changed in the last 10 minutes (a recording, import or extraction may still be writing it, or its session is not saved yet), so a freshly copied import whose source had an old modification date is not offered. Folders are skipped. It returns nil when the folder or the recordings cannot be read, and the UI then reports that nothing was removed.
3. The teacher confirms in an alert. `removeUnusedFiles` then recomputes the unused set and removes only names still unused, through `removeUnreferencedMedia`, so a file that came into use while the dialog was open is kept.

Focused tests in `MediaCleanupTests`: `testUnusedFilesAreFoundAndFilesInUseAreNot`, `testRecentFilesAreNotOffered`, `testAFreshImportCopyIsNotOfferedEvenWithAnOldModificationDate`, `testFoldersAreNotOffered`, `testOtherStoreBlocksCleanup`, `testUnlistableFolderBlocksCleanup`. The SwiftUI alert and button are not tested.

Invariants the tests pin (`LessonLensTests/MediaCleanupTests.swift`): a video session's deletion removes both the original video and the extracted audio; re-analysis copies share their original's files, so a shared file survives until its last user is deleted (`testSharedFilesStayUntilTheLastSessionUsingThemIsDeleted`); a new video import uses the video as its own audio until extraction, and replacing it must keep the video (`testFirstExtractionKeepsTheVideoItReplacesAsAudio`). Store-level file recovery is a separate concern; see [persistent store](persistent-store.md).

Change guidance: a file is only protected from cleanup while a saved `Recording` references it or it was touched in the last 10 minutes, so any new code that writes into `Recordings/` must save the referencing recording promptly. Do not add a cleanup path that skips `hasOtherStore`, since sessions in a set-aside store still reference these files.

## Change guidance

- Adding a pipeline step: keep status transitions reversible and add the new processing status to `RecordingStatus.isProcessing` and `statusAfterInterruptedProcessing`, otherwise launch recovery will miss it.
- Adding a failure path: revert to `recorded` or `transcribed`, as the existing handlers do. Assigning `failed` would show `FailedRecordingView`, which no current flow reaches, and would bypass the retry actions.
- Changing the request/response shape with the backend: update `AnalysisService`/`VideoAnalysisService` Codable structs, the route mappers, and [shared prompts](../backend/shared-prompts.md) together; `VideoAnalysisServiceTests` has request-body and status-mapping tests, there is no equivalent for `AnalysisService`.
- Long transcriptions or Whisper behaviour cannot be exercised in CI (WhisperKit models, macOS); rely on the pure static helpers for unit tests.
- Changing when the model is loaded or released: edit `IdleUnloader` or its use in `TranscriptionService.transcribe`, not `loadModel()` alone. Validate with `xcodebuild -quiet -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/IdleUnloaderTests` (macOS and Xcode only; it is not in CI).
- Keep copy "coaching, not evaluation" in any user-visible message you touch.
