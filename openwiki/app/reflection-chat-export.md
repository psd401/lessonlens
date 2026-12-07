---
type: Feature
title: Self-reflection, coaching chat and report export
description: How the post-analysis experience works in the macOS app - the five-step reflection wizard and self-vs-AI comparison, the coaching chat context assembly and /chat contract with its size caps, what is stored on device versus sent to the backend, and the PDF/Markdown export pipeline.
tags: [reflection, chat, export, pdf, markdown, coaching]
openwiki:
  roles: [domain, workflow]
  change_kinds: [feature, api-contract, ui]
  source_paths:
    - LessonLens/LessonLens/Features/Reflection/ReflectionFlowView.swift
    - LessonLens/LessonLens/Features/Reflection/ReflectionComparisonView.swift
    - LessonLens/LessonLens/Core/Models/Reflection.swift
    - LessonLens/LessonLens/Core/Models/ChatSession.swift
    - LessonLens/LessonLens/Features/Chat/ChatService.swift
    - LessonLens/LessonLens/Features/Chat/ChatPanelView.swift
    - LessonLens/LessonLens/Features/Chat/MarkdownText.swift
    - LessonLens/LessonLens/Features/Export/ExportService.swift
    - LessonLens/LessonLens/Features/Export/ExportConfiguration.swift
    - LessonLens/LessonLens/Features/Export/PDF/PDFPagePacker.swift
    - LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
    - CloudRunBackend/src/routes/chat.ts
    - CloudRunBackend/src/input-limits.ts
    - shared/prompts/builder.ts
  symbols: [ReflectionFlowView, Reflection, TechniqueSelfRating, ChatService.sendMessage, ChatService.formatTimestampedTranscript, ChatService.buildReflectionSummary, ChatSession, ExportService.export, PDFPagePacker.packIntoPages, chatRoutes, checkChatFields, buildChatPrompt]
  test_paths:
    - LessonLens/LessonLensTests/MarkdownParserTests.swift
    - CloudRunBackend/tests/input-limits.test.ts
  invariants:
    - Reflection happens before AI feedback is shown and can be skipped; a skipped or incomplete reflection is never sent to chat or included in an export.
    - Chat sends the full transcript, summaries and message history on every request; the backend stores nothing.
    - The backend rejects over-cap chat input with 400 instead of truncating it, so a session longer than 50 messages cannot be continued until the client trims its history.
  validation_commands:
    - xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/MarkdownParserTests
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-d7d92599d8053b2c0c4ba2ac
    resource: repo://CloudRunBackend/src/input-limits.ts
  - id: openwiki-source-f8880910122b5e011b11ed1a
    resource: repo://CloudRunBackend/src/routes/chat.ts
  - id: openwiki-source-201d42a07030e42fd8c7e047
    resource: repo://CloudRunBackend/tests/gemini-logging.test.ts
  - id: openwiki-source-8ed08887fbe36c7ba512621d
    resource: repo://CloudRunBackend/tests/input-limits.test.ts
  - id: openwiki-source-51c0bc454c522cff44ef395b
    resource: repo://CloudRunBackend/tests/prompt-builder.test.ts
  - id: openwiki-source-67a4d1cac8d9f6b5b3aa40ee
    resource: repo://CloudRunBackend/tests/prompt-wording.test.ts
  - id: openwiki-source-b5713656a9ace0b079e0b850
    resource: repo://LessonLens/LessonLens/Core/Models/ChatSession.swift
  - id: openwiki-source-507c26208f6fdb56922e580a
    resource: repo://LessonLens/LessonLens/Core/Models/Recording.swift
  - id: openwiki-source-9b4b4d921c1b1dd84da29731
    resource: repo://LessonLens/LessonLens/Core/Models/Reflection.swift
  - id: openwiki-source-0d1dde4ca6c8b7a43823fca9
    resource: repo://LessonLens/LessonLens/Features/Chat/ChatPanelView.swift
  - id: openwiki-source-fff11b7beb03c0dbfeb74159
    resource: repo://LessonLens/LessonLens/Features/Chat/ChatService.swift
  - id: openwiki-source-8705906c150c48421f27f3e1
    resource: repo://LessonLens/LessonLens/Features/Chat/MarkdownText.swift
  - id: openwiki-source-c7c36119093709855b5abe04
    resource: repo://LessonLens/LessonLens/Features/Export/ExportConfiguration.swift
  - id: openwiki-source-12fc1db33459b7eae294a9dd
    resource: repo://LessonLens/LessonLens/Features/Export/ExportService.swift
  - id: openwiki-source-eb5e472ac00cdf98f93e270d
    resource: repo://LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
  - id: openwiki-source-74f3a4e19e526e27e56d45f0
    resource: repo://LessonLens/LessonLens/Features/Reflection/ReflectionComparisonView.swift
  - id: openwiki-source-da38e6e403b6b520aafa2a71
    resource: repo://LessonLens/LessonLens/Features/Reflection/ReflectionFlowView.swift
  - id: openwiki-source-6b77ec670b4a4fe86bb252de
    resource: repo://LessonLens/LessonLensTests/MarkdownParserTests.swift
  - id: openwiki-source-0e9ce1f07adad66fb0a62ada
    resource: repo://shared/prompts/builder.ts
  - id: openwiki-source-c74a128af95088b294cbab4c
    resource: repo://shared/prompts/templates/chat.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Self-reflection, coaching chat and report export

These three features run after an `Analysis` exists (see [lesson workflow](lesson-workflow.md)) and form the product's coaching layer: the teacher reflects first, compares the reflection with the AI feedback, and then converses about the lesson. All user-facing copy in this area is framed as coaching feedback and follow-up, not as a grade or evaluation.

## Reflection wizard

`ReflectionFlowView` is an inline five-step wizard (`totalSteps = 5`) shown before AI feedback:

1. What went well (free text).
2. What to change next time (free text).
3. Self-rate each technique on the 1-5 scale (`SelfRatingPicker`, same scale as `RatingLevel`). Every technique from the analysis, including unobserved ones, starts at a default of 3.
4. Choose one or two focus techniques. The toggle refuses a third selection.
5. Review and submit.

Submitting inserts a `Reflection` with `isComplete = true`; choosing "Skip to Feedback" on any step inserts a `Reflection` with `wasSkipped = true` and no content. Either way the reflection is attached to the `Recording` (`Recording.reflection`, cascade delete). `Reflection` stores `whatWentWell`, `whatToChange`, `isComplete`, `wasSkipped`, and the JSON-encoded `selfRatingsData` (`[TechniqueSelfRating]`) and `focusTechniqueIdsData`. Ratings are keyed by `Technique.id`, so id stability matters ([frameworks](frameworks-and-techniques.md)).

`ReflectionComparisonView` then shows the teacher's own text, a self-rating versus AI-rating table with deltas (only when the analysis includes ratings), and the focus areas. It appears only for reflections that are complete and not skipped.

Re-analysis discards earlier work: `RecordingDetailView` sets `recording.reflection = nil` and `recording.chatSessions = []` after a new analysis succeeds, in both the text and video analysis paths. The "re-analyze as new session" path instead creates a separate `Recording` copy without a reflection or chats, so the original's feedback, reflection and chats stay intact.

## Coaching chat

```mermaid
sequenceDiagram
    participant UI as ChatPanelView
    participant CS as ChatService
    participant API as Cloud Run POST /chat
    participant P as buildChatPrompt (shared)
    participant G as Gemini
    UI->>UI: insert user ChatMessage (SwiftData), auto-title session
    UI->>CS: sendMessage(transcript, summaries, reflection, history, techniqueNames, token)
    CS->>API: JSON (snake_case keys) + Bearer
    API->>API: verifySession, rate:chat limit (50/h per user), field caps, 50-message cap
    API->>P: systemPrompt + role-mapped messages
    API->>G: generateContent (temp 0.7, 2048 tokens, systemInstruction)
    G-->>API: text
    API-->>CS: {message, usage}
    CS-->>UI: reply -> insert assistant ChatMessage
```

### Context assembly (client)

Context is assembled in `ChatPanelView.sendMessage` and `ChatService`:

- The transcript comes from `ChatService.formatTimestampedTranscript`, which emits `[M:SS-M:SS] text` per segment and inserts `[N.Ns pause]` markers where a stored pause starts within 0.5 s of a segment end. This is how pause data reaches the model. If there is no transcript, the literal text "No transcript available." is sent.
- `analysis_summary` is the analysis `overallSummary`. `technique_evaluations_summary` (from `buildTechniqueEvaluationsSummary`) lists each technique with its rating, "[not observed]" marker, feedback and evidence.
- `reflection_summary` comes from `buildReflectionSummary`, which returns nil unless the reflection `isComplete` and is not `wasSkipped`. When present it yields a `### Teacher's Self-Reflection` block that states what the teacher felt went well, what they would change, and their focus techniques.
- `messages` is the complete history of the `ChatSession`, sorted by creation time, including the message just typed. `technique_names` lists the analysis techniques.

Nothing is truncated on the client. Every turn resends the transcript, summaries and entire history.

### Request contract

`ChatService.sendMessage` posts to `<backendURL>/chat` with `Authorization: Bearer <session token>`, a 120 s timeout, and the JSON keys `transcript`, `analysis_summary`, `technique_evaluations_summary`, `reflection_summary`, `messages` (`{role, content}` objects) and `technique_names`.

The backend (`chatRoutes.post('/')` in `CloudRunBackend/src/routes/chat.ts`) processes the request in this order:

1. `verifySession` on the bearer token; invalid sessions get 401.
2. Per-user rate limit `rate:chat:<userId>` at `CHAT_RATE_LIMIT_PER_HOUR` (default 50 per hour); over the limit gets 429 with `retry_after`. The counter is in-memory and resets on container restart.
3. JSON parsing (400 on malformed JSON), then required-field checks: `transcript`, `analysis_summary`, a non-empty `messages`, and a non-empty `technique_names`.
4. Size checks, all rejected rather than truncated (400): transcript over 100,000 characters, more than 50 messages, then `checkChatFields` for the other fields: `analysis_summary` 40,000, `technique_evaluations_summary` 40,000, `reflection_summary` 20,000, each message 16,000 characters, at most 20 `technique_names` of 100 characters each. The whole request body is capped at 2 MiB, which returns 413 from the `/chat/*` `bodyLimit` middleware before the route runs. The transcript and message-count checks are inline in the route; the per-field caps (`LIMITS` and `checkChatFields`) live in `CloudRunBackend/src/input-limits.ts`, and the backend caps are documented in [input limits](../backend/input-limits.md).
5. `buildChatPrompt` (from `shared/prompts`, see [shared prompts](../backend/shared-prompts.md)) builds the system prompt with the technique names and the transcript, analysis, evaluations and reflection inside tagged data sections. It maps `assistant` messages to the Gemini `model` role and `user` messages to `user`.
6. `gemini.generateContent` with `temperature` 0.7 and `maxOutputTokens` 2048. A non-OK upstream response returns 502 with a description; no candidates or empty text returns 502 (a safety block is reported as "Content was blocked by safety filters"); an unexpected exception returns 500.
7. Success returns `{ message, usage: { input_tokens, output_tokens } }`.

A separate `GET /chat/rate-limit` returns the caller's current chat rate-limit status. The app does not call it.

### Client responses and errors

`ChatService` maps status codes to `ChatError`: 429 becomes rate limited, 401 and 403 become unauthorized, 5xx becomes service unavailable (the user sees "Coaching chat isn't available right now"), and any other code becomes `apiError` carrying the raw response body. Transport failures without an HTTP response become `networkUnavailable`. The error appears as a dismissable banner in `ChatPanelView`. `AuthError.cancelled` during sign-in is silent.

**Known gap:** the client does not trim history, so once a session exceeds 50 messages the backend answers 400 "Too many messages", which the app surfaces as `apiError(400, ...)`. The session cannot continue until a new chat is started. Any change to the message cap or to client-side history trimming must update both sides together.

### Persistence and UI

- `ChatSession` (title defaults to "New Chat"; set from the first 40 characters of the first user message, with "..." appended when cut) owns cascade-deleted `ChatMessage` rows. `ChatMessage.role` is the string `user` or `assistant`.
- `Recording.chatSessions` cascades deletes. `ChatListView` (the "Coaching Chats" sheet opened from `AnalysisFeedbackView`) lists sessions newest first and creates new ones.
- The user message is saved to SwiftData before the request. The assistant reply is saved after it arrives. If saving fails, the app warns that the message may be missing after quitting; the reply still appears on screen.
- Suggested starter prompts (up to three) are derived from the lowest-rated, growth-area and highest-rated observed techniques, and only show in an empty chat.
- Video-only recordings with no transcript show a "Transcript Required" view; "Extract & Transcribe" runs `AudioExtractionService` and `TranscriptionService` before chat is enabled.
- Replies are rendered by `MarkdownText`, a small line-based parser described in [Markdown rendering in chat](#markdown-rendering-in-chat). The system prompt asks the model to stay within the subset the parser handles, so extend both together.

### Markdown rendering in chat

`MarkdownText` (`LessonLens/LessonLens/Features/Chat/MarkdownText.swift`) renders each assistant reply in two passes. `MarkdownParser.blocks(from:)` splits the text line by line into `paragraph`, `heading`, `bullet` and `numbered` blocks; `MarkdownParser.inline(_:)` then turns each block's text into an `AttributedString` with inline-only Markdown. The parser is deliberately small: it is not a full CommonMark implementation.

- Blank lines end a paragraph, and consecutive non-blank lines join into one paragraph block.
- Headings need one to six `#` markers followed by whitespace. Bullets use `*`, `-` or `+` followed by whitespace. Numbered items use one to three ASCII digits followed by `.` or `)` (the delimiter counts toward the four-character marker limit). A marker without following whitespace is plain text, so `**Wait time** was effective.` stays a paragraph and `3.5 seconds` is not a list item.
- Horizontal rules (three or more of the same `-`, `*` or `_`) are dropped rather than rendered.
- Nesting depth is the leading indentation divided by two (a tab counts as four spaces), capped at three levels. An indented line that directly follows a list item is appended to that item instead of starting a paragraph.
- Inline parsing uses `inlineOnlyPreservingWhitespace` with partial-parse recovery. If Markdown parsing fails, the literal text is shown, so unclosed `**unclosed bold` keeps its asterisks.
- Link targets are removed on purpose. `[text](url)`, `<https://…>` and non-web schemes such as `smb://`, `file://` or custom app schemes render as plain text with no `link` attribute. The code comment gives the reason: the text comes from the model, which works from a transcript anyone in the room can speak into, and a clickable link could open an arbitrary scheme or hide its real target.

`MarkdownParserTests` (`LessonLens/LessonLensTests/MarkdownParserTests.swift`) pins this behavior: paragraph splitting, the three bullet markers, nested indent, both numbered delimiters, continuation lines, headings, the bold-at-line-start and decimal non-list cases, horizontal-rule removal, empty input, inline bold and italic stripping, strong emphasis, unclosed bold, and link and autolink removal (including a bold link keeping its emphasis). These are the only automated Swift tests in this area, and they run through the `-only-testing:LessonLensTests/MarkdownParserTests` command in the frontmatter.

## Backend-side data handling

The chat route stores nothing: no database write, no transcript storage, and no session memory. Every request must carry the full context, and the only server state is the in-memory rate-limit counter. Responses go only to the authenticated caller. The system prompt treats transcript, analysis and reflection content as data rather than instructions, and the prompt builder escapes closing tags inside those sections.

## Export

`ExportService.export(analysis:recording:configuration:)` switches on `ExportConfiguration.format` (`pdf` or `markdown`). Defaults: summary, strengths, growth areas, next steps and reflection are on; transcript is off; no techniques are selected until the user chooses them.

- **PDF**: `buildContentBlocks` creates a document header, then the enabled sections (summary, strengths and growth areas, reflection, rating legend when ratings are included, one card per selected technique, next steps, and transcript chunks of about 20 segments). The strengths and growth block switches from side-by-side to stacked when its measured height exceeds 40% of the content height. `PDFPagePacker.packIntoPages` splits the blocks into pages, each page is rendered with `ImageRenderer` into a `CGContext` PDF, and then the save panel is presented.
- **Markdown**: `generateMarkdown` writes the same sections as plain Markdown, including a self-rating star table and a `Generated by LessonLens` footer. Transcript lines are written as `**[time range]** text`.
- The reflection section is included only when `includeReflection` is set and the reflection is complete and not skipped. Skipped or incomplete reflections never reach an export.
- Files are written only to the location the user picks in the `NSSavePanel`. Nothing is uploaded. `ExportError.saveCancelled` is caught silently by `RecordingDetailView.exportAnalysis`; other errors are shown through `appState.handleError`.

## Change guidance

- Changing the `/chat` payload: update `ChatRequest` CodingKeys in `ChatService.swift`, the `ChatRequest` interface in `CloudRunBackend/src/routes/chat.ts`, `checkChatFields`, and `buildChatPrompt` together.
- Changing a chat cap: update `LIMITS` in `input-limits.ts` and the matching client behavior. Remember the 50-message cap has no client-side counterpart today.
- Adding an export section: add a `PDFContentBlock` case, measurer and view for it, a toggle in `ExportConfiguration`, and the Markdown branch.
- Tests: the backend `input-limits.test.ts` covers the `/chat` field caps (`describe('/chat field caps')`), the request at every cap with 50 messages, which must return 200 with one Gemini call, and the 413 total body limit. It checks the status, not the content of the returned reply. `buildChatPrompt` has its own coverage in `prompt-builder.test.ts` and `prompt-wording.test.ts`, and the Gemini error paths of `/chat` (502 responses) are exercised in `gemini-logging.test.ts`. The Swift reflection, chat and export code has no automated tests; only `MarkdownParserTests` applies in this area. Run it with the `-only-testing` form above (needs macOS and Xcode; the Swift app is not in CI).
