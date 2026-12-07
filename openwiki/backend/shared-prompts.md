---
type: Module
title: Shared prompts (shared/prompts)
description: Prompt builders for text analysis, video analysis and coaching chat that the Cloud Run backend imports through ../../../shared relative paths; covers template layout, the JSON response contract with the Swift app, the wait-time pause rule, the coaching-wording test, and why the import paths and the Dockerfile shared/ copy must not change.
tags: [prompts, gemini, shared, typescript, coaching-tone]
openwiki:
  roles: [architecture, domain]
  change_kinds: [prompt, response-schema, public-api]
  source_paths:
    - shared/prompts/index.ts
    - shared/prompts/builder.ts
    - shared/prompts/types.ts
    - shared/prompts/templates/components.ts
    - shared/prompts/templates/text-analysis.ts
    - shared/prompts/templates/video-analysis.ts
    - shared/prompts/templates/chat.ts
  symbols: [buildAnalysisPrompt, buildVideoAnalysisPrompt, buildChatPrompt, processTemplate, TechniqueDefinition, PauseData, GeminiGenerateResponse]
  test_paths:
    - CloudRunBackend/tests/prompt-wording.test.ts
  invariants:
    - The Cloud Run backend imports from ../../../shared/prompts; the Dockerfile copies shared/ to keep that relative path valid.
    - Model output keys are camelCase (techniqueId, wasObserved); route handlers convert to snake_case for the app.
    - Rendered analysis and chat prompts keep coaching wording and never ask the model to evaluate the teacher (pinned by tests/prompt-wording.test.ts).
  validation_commands:
    - cd CloudRunBackend && bun test tests/prompt-wording.test.ts
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-d7d92599d8053b2c0c4ba2ac
    resource: repo://CloudRunBackend/src/input-limits.ts
  - id: openwiki-source-5e5d42a6972ffe6e153f9a1c
    resource: repo://CloudRunBackend/src/model-json.ts
  - id: openwiki-source-b4e27e927e55e72a82bedbeb
    resource: repo://CloudRunBackend/src/routes/analyze-video.ts
  - id: openwiki-source-7697fd184e612d891a1d2779
    resource: repo://CloudRunBackend/src/routes/analyze.ts
  - id: openwiki-source-f8880910122b5e011b11ed1a
    resource: repo://CloudRunBackend/src/routes/chat.ts
  - id: openwiki-source-8f61208731e9e80fc684106f
    resource: repo://CloudRunBackend/tests/model-json.test.ts
  - id: openwiki-source-51c0bc454c522cff44ef395b
    resource: repo://CloudRunBackend/tests/prompt-builder.test.ts
  - id: openwiki-source-67a4d1cac8d9f6b5b3aa40ee
    resource: repo://CloudRunBackend/tests/prompt-wording.test.ts
  - id: openwiki-source-bb1ebe868e35e9e500714501
    resource: repo://Dockerfile
  - id: openwiki-source-4e8cf289fcd06e46d27e508f
    resource: repo://LessonLens/LessonLens/Core/Models/Technique.swift
  - id: openwiki-source-0e6751d0f40c4b85722c95ba
    resource: repo://LessonLens/LessonLens/Core/Models/TechniqueEvaluation.swift
  - id: openwiki-source-76b7e1e83acb393b18600817
    resource: repo://LessonLens/LessonLens/Features/Analysis/AnalysisService.swift
  - id: openwiki-source-3e4f534a90641bc31231dd07
    resource: repo://LessonLens/LessonLens/Features/Analysis/VideoAnalysisService.swift
  - id: openwiki-source-b92153c59c6378d6bcdc477a
    resource: repo://LessonLens/LessonLensTests/VideoAnalysisServiceTests.swift
  - id: openwiki-source-0e9ce1f07adad66fb0a62ada
    resource: repo://shared/prompts/builder.ts
  - id: openwiki-source-458139733ce09f658008f636
    resource: repo://shared/prompts/index.ts
  - id: openwiki-source-c74a128af95088b294cbab4c
    resource: repo://shared/prompts/templates/chat.ts
  - id: openwiki-source-96bcfd0a8b69fbfcbb615f27
    resource: repo://shared/prompts/templates/components.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Shared prompt module

`shared/prompts` is the single place prompt wording and prompt assembly live for the backend. Edit **templates** to change what Gemini is asked; edit **builder.ts** only to change how the pieces are assembled. The module is consumed by the [Cloud Run API](cloud-run-api.md) routes (`routes/analyze.ts`, `analyze-video.ts`, `chat.ts`). A former Cloudflare variant also used it, but that variant is no longer in the repository ([removed](cloudflare-worker.md)).

## Hard constraint: import paths and the Dockerfile copy

- The backend imports the module by relative path. The routes use `../../../shared/prompts` from `CloudRunBackend/src/routes/`, and `input-limits.ts` and the tests use `../../shared/prompts`.
- The root `Dockerfile` (the only Dockerfile in the repository) runs `COPY shared/ ./shared/` with `WORKDIR /app`, which places the module at `/app/shared`. The backend is copied to `/app/CloudRunBackend`, so the relative paths resolve inside the image. The Dockerfile comment records this dependency explicitly.
- **Do not change the `../../../shared` (or `../../shared`) import paths, and do not change or remove the `COPY shared/` line, unless both are changed together.** A move of either side breaks the container build or the imports at runtime. Cloud Build (`cloudbuild.yaml`) and `gcloud run deploy --source .` both build from the repository root with this Dockerfile, so any relocation must keep the `shared/` directory next to `CloudRunBackend/` in the build context ([deployment](../operations/deployment-and-release.md)).

## Public surface

`shared/prompts/index.ts` re-exports exactly: types (`TechniqueDefinition`, `PauseInfo`, `PauseData`, `TextAnalysisPromptOptions`, `VideoAnalysisPromptOptions`, `ChatPromptOptions`, `ChatMessage`, `GeminiGenerateResponse`) and the functions `buildAnalysisPrompt`, `buildVideoAnalysisPrompt`, `buildChatPrompt`. A new builder or type is not reachable by the routes until it is added to `index.ts`.

| Builder | Input | Output | Used by |
|---|---|---|---|
| `buildAnalysisPrompt` | transcript, techniques, `includeRatings`, optional `pauseData` | one prompt string | `POST /analyze` |
| `buildVideoAnalysisPrompt` | techniques, `includeRatings` | prompt string (the video itself is a separate `fileData` part) | `POST /analyze/video` |
| `buildChatPrompt` | transcript, analysis and evaluation summaries, optional reflection summary, messages, technique names | `{systemPrompt, messages}` with role `assistant` mapped to Gemini's `model` | `POST /chat` |

## Assembly rules (`builder.ts`)

- `processTemplate` performs a single-pass `{{var}}` substitution with a function replacer. Values are inserted literally (`$&`-style patterns are not expanded), and a value that contains `{{otherKey}}` is not expanded again.
- Escaping of user content (SEC-06): `insideTag(tag, content)` rewrites any closing `</tag>` inside the content to `&lt;/tag>` before the content is placed in a template. It is applied to the transcript, the pause details (`pause_details`), the chat transcript, `analysis_summary`, `technique_evaluations` and the teacher reflection (`teacher_reflection`).
- Technique fields (`name`, `description`, look-fors, exemplar phrases) are inlined without escaping, on purpose. The `formatTechnique` comment records that the backend's size caps in [input limits](input-limits.md) bound them, and that a server-side allowlist would have to change with every app framework update.
- Text prompt order: `TEXT_ANALYSIS_SYSTEM` → transcript section → pause section (**only if** `pauseData` is present *and* a technique with `id === 'wait-time'` is selected) → techniques header and each technique (name, ID, description, look-fors, exemplar phrases) → response schema (with or without ratings) → `RATING_SCALE` when ratings are on → guidelines.
- Video prompt: the same structure without transcript and pause sections, using `VIDEO_ANALYSIS_SYSTEM` and `GUIDELINES_VIDEO_BASE` (which asks for timestamps and non-verbal behaviours).
- Chat: `CHAT_SYSTEM_PROMPT` (technique names injected) + `CHAT_CONTEXT_SECTION`. The app-built `reflection_summary` string is trimmed and appended inside `<teacher_reflection>` via `CHAT_REFLECTION_DATA_SECTION`. The exported `CHAT_REFLECTION_SECTION` template is imported by `builder.ts` but not used, because the Swift `ChatService.buildReflectionSummary` already produces the heading text ([reflection and chat export](../app/reflection-chat-export.md)).

### Wait-time pause rule and the shipped build

Pause data reaches the analysis prompt only when a technique with ID `wait-time` is selected. No technique definition shipped in the app's `Features/Techniques/Frameworks/*.swift` files has that ID; it appears only in the `Technique.swift` model comment and in unit-test fixtures. In the shipped build the pause section is therefore not added to the analysis prompt. Pauses can still reach the model through the chat transcript markers. Re-check the Swift frameworks before promising wait-time analysis behaviour.

## Contract with the app

The JSON schema in `templates/components.ts` (`overallSummary`, `strengths`, `growthAreas`, `actionableNextSteps`, `techniqueEvaluations[{techniqueId, wasObserved, rating?, evidence, feedback, suggestions}]`) is the output the model is asked to produce. Both analyze routes parse the reply with `parseModelJson` in `CloudRunBackend/src/model-json.ts`: `POST /analyze` (`analyze.ts`) parses the candidate text in its own handler, and `POST /analyze/video` (`analyze-video.ts`) parses it inside `formatVideoAnalysis`. `parseModelJson` tries bare `JSON.parse` first and falls back to a ```` ```json ```` fence. Each route then re-keys the fields to snake_case (`overall_summary`, `technique_evaluations[].technique_id`, `was_observed`) for the Swift `AnalysisResponse` and `VideoAnalysisResponse` decoders ([lesson workflow](../app/lesson-workflow.md)).

The wire-contract chain runs in one direction: the schema template in `components.ts` → the route mapper in `analyze.ts` or `analyze-video.ts` → the Swift `Codable` structs in `AnalysisService.swift` and `VideoAnalysisService.swift` (their `CodingKeys` map snake_case back to camelCase) → the SwiftData `Analysis` and `TechniqueEvaluation` models. A key renamed at any step breaks the step after it, so a schema change has to be traced through all four.

The guidelines require the model to use the exact technique `ID` as `techniqueId`. The app matches evaluations to techniques by that ID, and `TechniqueEvaluation.techniqueName` falls back to the ID when there is no match. Techniques come from the app's [frameworks and techniques](../app/frameworks-and-techniques.md); the backend treats them as opaque input (at most 20).

## Coaching, not evaluation: the wording requirement

Coaching-not-evaluation is a product requirement ([architecture overview](../architecture/overview.md)), and the prompt templates are where it is enforced on model output:

- The system and guideline templates ask for warm, factual language, avoid superlatives and exclamation points, and describe how the teacher used specific techniques.
- The rating scale rates how fully a technique was carried out when it came up, not how often it came up, and uses coaching labels (`Emerging` through `Extending`) rather than evaluation-system labels.
- The chat template asks the model to cite specific timestamps as evidence, keep replies under 300 words unless more detail is requested, and use only light Markdown (no headings, tables or horizontal rules), which the app's `MarkdownText` renders.

The enforcement point is `CloudRunBackend/tests/prompt-wording.test.ts`. It builds one analysis, video and chat prompt and fails if any contains "evaluate the teacher", `Techniques to Evaluate`, `techniques evaluated` or `session's effectiveness`. It requires the phrase `describe how the teacher used specific teaching techniques`, the `## Techniques to Look For` heading in both analysis prompts, and the chat sentence naming the analyzed techniques. It also checks the rating labels in order and that the rating scale avoids evaluation-system and superlative labels. Keep this test passing when editing any template. Route tests use fake Gemini replies and do not validate wording, so review a rendered prompt when you change a template.

## Change guidance

- **Escaping change** (`insideTag`, `processTemplate`, or a new data tag): run `cd CloudRunBackend && bun test tests/prompt-builder.test.ts`. Its `analysis prompt` and `chat prompt` suites assert that data arrives byte-for-byte (including `$`-patterns and placeholders), that a closing tag inside a transcript or field is escaped, that nested closing-tag fragments cannot reassemble, that deeply nested input is processed in linear time, and that a reflection is wrapped in `teacher_reflection`. Keep the tag names in the test in sync with the template tags.
- **Wording change**: edit the template; no route change is needed. Run `cd CloudRunBackend && bun test tests/prompt-wording.test.ts`.
- **Schema change** (new field): update both `RESPONSE_SCHEMA_*` templates, the route mappers in `analyze.ts` and `analyze-video.ts`, the Swift Codable response structs, and the `Analysis` and `TechniqueEvaluation` SwiftData models. A SwiftData schema change that fails to open the store is handled by the set-aside path in [persistent store](../app/persistent-store.md).
- **Model-reply parsing change** (`model-json.ts`): run `cd CloudRunBackend && bun test tests/model-json.test.ts`. The fence search deliberately uses `indexOf` rather than a regex; the test requires an unclosed fence followed by a long whitespace run to fail fast.
- **Import path or Dockerfile change**: see the hard constraint above. Do not change the `../../../shared` import paths or the Dockerfile `COPY shared/` line on their own.
- **No client-side prompt copy**: the Swift app has no prompt builder. `AnalysisService.performAnalysis` posts the raw transcript, techniques and pause data to `/analyze`, so `shared/prompts` is the only place prompts are assembled. Do not add prompt text to the app.

## Validation

Run the focused suites from `CloudRunBackend/` with `bun test`. The CI gate and broader backend validation are described in [build, test and CI](../operations/build-test-ci.md).
