---
type: Feature
title: Growth dashboard
description: The macOS Growth dashboard - how completed analyses are filtered by teaching framework, how the overall trend and per-technique rating history are built from the teacher's local SwiftData store, and how GrowthPatternAnalyzer classifies techniques into strength, improving, needs-attention and changed insights.
tags: [macos, swiftui, growth, analytics, frameworks, swiftdata]
openwiki:
  roles: [domain, architecture]
  change_kinds: [ui, analytics, pattern-rules]
  source_paths:
    - LessonLens/LessonLens/Features/Growth/GrowthDashboardView.swift
    - LessonLens/LessonLens/Core/Models/Analysis.swift
    - LessonLens/LessonLens/Core/Models/TechniqueEvaluation.swift
    - LessonLens/LessonLens/Core/Views/ContentView.swift
  symbols: [GrowthDashboardView, OverallTrendSection, TechniqueBreakdownSection, PatternsInsightsSection, GrowthPatternAnalyzer, GrowthPattern, PatternCategory, Analysis.averageRating, Analysis.frameworkId]
  invariants:
    - Only recordings with status complete and an analysis are considered; a recording analysed with no framework (frameworkId empty) never appears.
    - Frameworks offered in the picker are exactly those with at least one completed analysis, listed in TeachingFramework enum order; the initial selection is tlac and is switched to the first available framework only when tlac has no completed analysis.
    - Pattern analysis needs at least two recordings for the selected framework, and a technique needs at least two rated evaluations to produce an insight.
    - Pattern categories are checked in a fixed order - consistent strength first, then improving, then needs attention, then changed - and the first match wins.
    - Recordings reach the analyzer in createdAt ascending order (the @Query sort), so first and last ratings reflect chronological order; the breakdown sorts its ratings explicitly.
  validation_commands:
    - xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build
verified:
  - by: openwiki/0.9.0
    at: 2026-11-30T08:10:20.767Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-8882850d608f776f1b737db7
    resource: repo://LessonLens/LessonLens/Core/Models/Analysis.swift
  - id: openwiki-source-efccee545cbdbcdaaff95b52
    resource: repo://LessonLens/LessonLens/Core/Views/ContentView.swift
  - id: openwiki-source-0a16d2875b16c29b28eba789
    resource: repo://LessonLens/LessonLens/Features/Growth/GrowthDashboardView.swift
  - id: openwiki-source-eb5e472ac00cdf98f93e270d
    resource: repo://LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
generated: { by: "openwiki/0.9.0", at: "2026-11-30T08:10:20.767Z" }
---

# Growth dashboard

The Growth dashboard is the teacher's longitudinal view: it shows how the ratings from their completed analyses change over time, for one teaching framework at a time. It is a read-only SwiftUI screen in `Features/Growth/` that reads the local SwiftData store directly through `@Query`. It does not call the [Cloud Run API](../backend/cloud-run-api.md), makes no network request of its own, and stores nothing of its own. The data it shows exists only on the teacher's Mac, in the store described in [persistent store](persistent-store.md). The data is produced by the [lesson workflow](lesson-workflow.md), and the frameworks it groups by are defined in [frameworks and techniques](frameworks-and-techniques.md).

**Consult this page when** changing what counts as a trend or insight, adding a chart, or filtering analyses. Ground rules for the underlying model are in the [app overview](overview.md#data-model).

## Entry point

`ContentView` holds `showingGrowthDashboard`. The sidebar's "Growth" button clears the other detail selections and sets it to `true`; the detail pane then shows `GrowthDashboardView()` when no recording is selected and the terms, how-it-works and framework-explorer screens are not showing. The view has no parameters and does not receive data from its caller; it queries SwiftData itself.

## Inputs

- `@Query(sort: \Recording.createdAt) allRecordings` - all recordings, oldest first. `completedRecordings` keeps `status == .complete`.
- `Analysis.frameworkId` - the `TeachingFramework.rawValue` stored on the analysis. `filteredRecordings` keeps completed recordings whose analysis `frameworkId` equals `selectedFramework`.
- `Analysis.averageRating` - mean of the non-nil `TechniqueEvaluation.rating` values for that analysis; nil when there are no evaluations or none has a rating. Used by the trend strip.
- `TechniqueEvaluation.techniqueId`, `techniqueName`, `rating` - the per-technique history. Evaluations with a nil rating are skipped everywhere. Ratings are 1-5 integers.

`Analysis.frameworkId` defaults to an empty string on the model. Analyses that have no framework value never match a framework filter and never appear in the picker, so they are invisible to the dashboard. That is a consequence of the additive-property pattern described in the [app overview](overview.md#data-model), not a bug to fix silently.

## Framework value is written at save time

`frameworkId` is not derived by the dashboard. `RecordingDetailView` assigns `analysis.frameworkId = framework.rawValue` immediately before it attaches the analysis to the recording, sets the recording status to `.complete`, and saves the model context. Both the text-analysis path and the video path do this. The dashboard therefore depends on the analysis being saved after a successful run; a recording whose analysis failed keeps a non-complete status and is not counted.

## Screen states

```mermaid
flowchart TD
    A[allRecordings] --> B{any completed analysis with frameworkId?}
    B -->|no| C[Empty state: complete first analysis]
    B -->|yes| D[Framework segmented picker]
    D --> E{recordings for selected framework}
    E -->|0| F[No analyses found for framework]
    E -->|1| G[Complete one more analysis to see trends]
    E -->|2 or more| H[Overall trend strip]
    H --> I[Technique breakdown sorted by latest rating]
    I --> J[Patterns and insights]
```

Caption: the dashboard renders one of three empty states or the full set of sections; the trend, breakdown and insight sections appear only with two or more recordings for the selected framework.

- **Framework picker.** `availableFrameworks` is derived from the distinct `frameworkId` values across completed recordings, intersected with `TeachingFramework.allCases` so the order follows the enum. The selection state starts as `.tlac`. `.onAppear` switches it to the first available framework only when the current selection is not among the available frameworks; if `tlac` has completed analyses it stays selected even when another framework comes first in the list.
- **Overall trend.** `OverallTrendSection` draws one circle per recording with a non-nil `averageRating`, coloured with `PSDTheme.ratingColor(Int(avg.rounded()))`, shows the average to one decimal, and labels it with the recording date.
- **Technique breakdown.** `TechniqueBreakdownSection` groups ratings by `techniqueId`, sorts each technique's ratings by recording `createdAt`, and lists techniques so the lowest most recent rating appears first ("needs attention at top"). Only techniques with at least one rated evaluation appear, so the fallback of 5 in the sort key is never reached in practice.

## Pattern classification

`GrowthPatternAnalyzer.analyze(recordings:)` is a pure static function. It returns `[]` for fewer than two recordings. It builds each technique's rating history in the order the recordings are passed in, which is the `createdAt` order from the view's query, and skips unrated evaluations. For each technique with at least two ratings it applies the first matching rule below, where `first` and `last` are the first and last ratings of that history and `avg` is their mean:

```mermaid
flowchart TD
    S[technique ratings, chronological] --> Q1{all ratings 4 or higher?}
    Q1 -->|yes| P1[consistentStrength]
    Q1 -->|no| Q2{last rating above first?}
    Q2 -->|yes| P2[improving]
    Q2 -->|no| Q3{average 2.5 or lower?}
    Q3 -->|yes| P3[needsAttention]
    Q3 -->|no| Q4{last rating below first?}
    Q4 -->|yes| P4[changed]
    Q4 -->|no| N[no insight]
```

Caption: the rule order matters. A technique that is not improving and averages 2.5 or lower becomes `needsAttention`, even if it declined; `changed` is reached only for a decline with an average above 2.5. A flat technique with an average above 2.5 that is not all 4 or higher gets no insight.

The result is sorted as needs attention, changed, improving, consistent strength. Each `GrowthPattern` carries a `PatternCategory` (SF Symbol icon and colour) and a Markdown insight string rendered through `MarkdownParser.inline`, so the insight text may contain `**bold**` markers. The insight copy is written to coach: it names the technique, cites the sessions, and points to the next coaching chat ("Keep it up.", "This momentum is encouraging.", "worth revisiting", "Consider focusing your next coaching chat here"). It is not a score, a ranking of teachers, or a judgement of the teacher. The copy does quote the raw 1-5 rating values and uses the internal category name "needs attention" as its section grouping, so new copy should stay in the coaching register and avoid adding evaluative labels.

Caveats for changes:

- `GrowthPattern.id` is a fresh `UUID()` on every analysis run, so pattern identity is not stable across renders; do not key persisted state on it.
- The analyzer and `PatternsInsightsSection` run on every SwiftUI body evaluation; there is no caching.
- The classification ignores recording dates beyond ordering. Two sessions a month apart count the same as two consecutive days.
- The analyzer does not sort its input itself; correctness of "first" and "last" depends on the caller passing recordings in `createdAt` order, which the view's query provides.

## Change guidance

- **Adjusting thresholds or categories:** edit `GrowthPatternAnalyzer.analyze` and the `PatternCategory` switch (`icon`, `color`) together; the sort order list lives in the same function. Keep the rule order documented above in sync.
- **Adding a chart or section:** add a sibling struct beside `OverallTrendSection`, feed it the same `filteredRecordings`, and keep the screen-state branching in `GrowthDashboardView.body`.
- **Changing framework grouping:** the filter key is `Analysis.frameworkId`, written by `RecordingDetailView` when an analysis is saved (see [lesson workflow](lesson-workflow.md)). A change to that key or to `TeachingFramework.rawValue` changes which history a teacher sees, so treat it as a data-compatibility change and check [frameworks and techniques](frameworks-and-techniques.md) first.
- **Chat hand-off:** the insight text asks the teacher to pick a focus for their next coaching chat; the chat itself is documented in [reflection, chat and export](reflection-chat-export.md).

## Tests and validation

- There is no test that names `GrowthDashboardView`, `GrowthPatternAnalyzer`, `GrowthPattern` or the framework filter in `LessonLens/LessonLensTests/`. Changes here are verified by reasoning against the rules above; a pure-function unit test of `GrowthPatternAnalyzer.analyze` is the narrowest addition if the rules change.
- Narrow check: `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build` (macOS with Xcode only; the Swift app is not run in CI, see [build, test and CI](../operations/build-test-ci.md)).
- Not normally needed: the Cloud Run backend and shared prompts, because the dashboard reads only locally stored analyses.
