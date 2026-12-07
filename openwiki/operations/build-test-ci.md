---
type: Runbook
title: Build, test and CI commands
description: Verified commands for building and testing the Cloud Run backend (bun, frozen lockfile) and the macOS app (xcodebuild build and test, Debug launch check for dyld errors), what CI covers (the backend gate only), the scripts/setup.sh deployment wizard's scope, the rule against weakening CI gates, and which checks are conditional.
tags: [build, test, ci, bun, xcodebuild, github-actions]
openwiki:
  roles: [testing, operations, delivery]
  change_kinds: [validation, ci]
  source_paths:
    - .github/workflows/psd-ci.yml
    - .github/workflows/psd-ci-jobs.yml
    - .github/workflows/security-scan.yml
    - .github/workflows/claude-review.yml
    - .github/workflows/openwiki-update.yml
    - .github/workflows/dependabot-auto-merge.yml
    - .github/dependabot.yml
    - scripts/setup.sh
    - CloudRunBackend/package.json
    - CloudRunBackend/tests/test-env.ts
    - LessonLens/LessonLensTests
    - LessonLens/LessonLens.xcodeproj/xcshareddata/xcschemes/LessonLens.xcscheme
    - AGENTS.md
  test_paths:
    - CloudRunBackend/tests
    - LessonLens/LessonLensTests
    - scripts/vertex-usage-report/report.test.ts
  invariants:
    - The backend uses bun only (never npm/npx) and CI uses frozen lockfiles.
    - CI gates must not be weakened (no removing tests, loosening gates, or allow-no-tests on backend jobs).
    - CI covers only the Cloud Run backend; the Swift app is not in CI, so app changes need a local macOS build and test run.
  validation_commands:
    - cd CloudRunBackend && bun test
    - cd CloudRunBackend && bun test tests/prompt-wording.test.ts
    - xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-79b37831c9c81206da1d88ec
    resource: repo://.github/dependabot.yml
  - id: openwiki-source-a2f4abc06f837a45024baadd
    resource: repo://.github/workflows/claude-review.yml
  - id: openwiki-source-0767dcdcf3570ba72e794f9b
    resource: repo://.github/workflows/dependabot-auto-merge.yml
  - id: openwiki-source-6d4b4e707b8d60b6ccfa3425
    resource: repo://.github/workflows/openwiki-update.yml
  - id: openwiki-source-0df6f5b747e0a9ae30ca1500
    resource: repo://.github/workflows/psd-ci-jobs.yml
  - id: openwiki-source-e63bde7e93caef957f70314b
    resource: repo://.github/workflows/psd-ci.yml
  - id: openwiki-source-2ec11422580d5c42b11b6396
    resource: repo://.github/workflows/security-scan.yml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-2f2459f8ad19bb9f9d4ef4c7
    resource: repo://CloudRunBackend/.gitignore
  - id: openwiki-source-898ddad98ddf84056993f000
    resource: repo://CloudRunBackend/package.json
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-e019ebd836e0a5533f2beb8e
    resource: repo://CloudRunBackend/tests/auth.test.ts
  - id: openwiki-source-201d42a07030e42fd8c7e047
    resource: repo://CloudRunBackend/tests/gemini-logging.test.ts
  - id: openwiki-source-cbbd32a59e5e6c9b25c71885
    resource: repo://CloudRunBackend/tests/index.test.ts
  - id: openwiki-source-8ed08887fbe36c7ba512621d
    resource: repo://CloudRunBackend/tests/input-limits.test.ts
  - id: openwiki-source-67a4d1cac8d9f6b5b3aa40ee
    resource: repo://CloudRunBackend/tests/prompt-wording.test.ts
  - id: openwiki-source-1456f4b039efedcce7f858df
    resource: repo://CloudRunBackend/tests/test-env.ts
  - id: openwiki-source-ec6d502cea1e0eace87ecaeb
    resource: repo://CloudRunBackend/tests/video-routes.test.ts
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-eddfb15e13b4b881856c547a
    resource: repo://LessonLens/LessonLens.xcodeproj/xcshareddata/xcschemes/LessonLens.xcscheme
  - id: openwiki-source-065a385f7d3d5b82b1dcf653
    resource: repo://scripts/setup.sh
  - id: openwiki-source-f683739dc51217d126fec597
    resource: repo://scripts/vertex-usage-report/report.test.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Build, test and CI commands

Sources of truth: `AGENTS.md` (verified commands and guardrails; `CLAUDE.md` imports it), `CloudRunBackend/package.json`, and `.github/workflows/`.

## Backend (Bun)

Use `bun` for every backend command. Never run `npm` or `npx` in `CloudRunBackend/`.

| Task | Command | Notes |
|---|---|---|
| Install exactly the lockfile | `cd CloudRunBackend && bun install --frozen-lockfile` | The frozen install requires a committed `bun.lock`. This checkout's `CloudRunBackend/` has no `bun.lock` (only `package.json`, `README.md`, `src/`, `tests/`), so the frozen install cannot be verified here. Do not regenerate the lockfile as a workaround without a deliberate dependency change. |
| Bundle check | `cd CloudRunBackend && bun run build` | `bun build src/index.ts --outdir=dist --target=bun`. It bundles the entrypoint; it is not a separate type-check step. |
| Tests | `cd CloudRunBackend && bun test` | Add a file path to narrow, e.g. `bun test tests/video-routes.test.ts` |
| Local server | `cd CloudRunBackend && bun run dev` | `dev` runs `bun run --watch src/index.ts`. It needs `JWT_SECRET` (at least 32 characters), `GOOGLE_CLIENT_ID`, and Gemini config; see [Cloud Run API](../backend/cloud-run-api.md). |

`package.json` defines `dev`, `start`, `build`, and `test` (`bun test`). Dependencies are `hono` and `jose`; dev dependencies are `@types/bun` and `typescript`.

### Test harness

Test files in `CloudRunBackend/tests/` that exercise the server import `./test-env` before importing `../src/index`. This ordering matters because `src/index.ts` reads its environment at import time, and `bun test` shares one module registry across test files, so `index.ts` is evaluated only once. `tests/test-env.ts` fills in defaults only when a value is unset: a CI `JWT_SECRET` of at least 32 characters when the current one is missing or too short, `GOOGLE_CLIENT_ID`, `VIDEO_BUCKET`, and a high `VIDEO_RATE_LIMIT_PER_HOUR` (1000), because the route tests share one in-memory rate limiter.

Route tests replace `globalThis.fetch` with a fake (metadata server, Cloud Storage, Vertex, or Gemini) and restore the real `fetch` afterwards. `video-routes.test.ts` mints session JWTs with `jose`, and its fake throws on unexpected URLs.

Suites, and the behaviour each one owns:

- `index.test.ts`: `HTTP surface`, `rate limiter`, and `startup validation`. The last one imports `src/index.ts` in a subprocess via `Bun.spawnSync` and expects a non-zero exit when `GOOGLE_CLIENT_ID` is empty.
- `auth.test.ts`: `verifySession`, `POST /auth/refresh`, and `MAX_SESSION_DAYS startup validation` (see [Cloud Run API](../backend/cloud-run-api.md)).
- `gemini-client.test.ts`: `vertex backend`, `config helpers` (Vertex endpoint URLs and metadata-server auth).
- `gemini-logging.test.ts`: `unusable Gemini replies are logged without their content` (no reply content in `console.error`; see [Cloud Run API](../backend/cloud-run-api.md)).
- `video-storage.test.ts`: `object names` and `Cloud Storage requests`.
- `video-routes.test.ts`: `POST /upload/initiate/gcs` and `POST /analyze/video with gcsObject`.
- `prompt-wording.test.ts`: `prompt wording stays coaching, not evaluation` and `rating scale describes the technique, not the teacher`. It imports the builders from `shared/prompts` directly (not through a route) and uses no fake fetch. Run it alone after editing prompt templates.
- `model-json.test.ts`: `parseModelJson`, the parser for JSON returned by model calls.
- `prompt-builder.test.ts`: `analysis prompt`, `chat prompt`. It pins escaping of user content inside data tags (see [shared prompts](../backend/shared-prompts.md)); it also imports the builders directly.
- `input-limits.test.ts`: `/analyze field caps`, `/analyze/video field caps`, `/chat field caps`, `total body cap`. These send real requests through the server and assert 400/413 responses with zero Gemini calls; see [input size limits](../backend/input-limits.md).

Outside the service gate, `bun test scripts/vertex-usage-report` runs the Apps Script usage-report logic in `report.test.ts`. CI does not run it; see [Vertex AI usage report](vertex-usage-report.md).

## macOS app

The app is verified locally on a Mac with Xcode. Nothing in CI builds or tests it.

- Build: `xcodebuild -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO build`. Then launch the Debug app and check for dyld errors (for example a `Symbol not found` failure at launch). A clean build alone does not prove the app starts.
- Test: the same command with `test` in place of `build`. Narrow with `-only-testing:LessonLensTests/<Class>`. The `LessonLensTests` target is a unit-test bundle whose `TEST_HOST` is the `LessonLens` app binary, so it runs inside the app process. The shared `LessonLens` scheme's test action includes it with `skipped = "NO"`.
- Existing test classes: `InterruptedProcessingTests`, `InterruptedRecordingTests`, `PauseDetectionTests`, `PauseBackfillTests`, `IdleUnloaderTests` (WhisperKit model residency, see [lesson workflow](../app/lesson-workflow.md#model-residency-idle-unloading)), `VideoAnalysisServiceTests`, `MarkdownParserTests`, `PersistentStoreTests`, and `MediaCleanupTests`. See [app overview](../app/overview.md) for the invariants they pin and [persistent store](../app/persistent-store.md) for the store-recovery suite.
- Signing config: the app needs `LessonLens/Config/Local.xcconfig` to sign in at runtime, not to compile; see [auth and config](../app/auth-and-config.md).
- **Dependency pins:** WhisperKit is a Swift package declared in the Xcode project, and the `Package.resolved` lockfile is committed. Do not run "Update to Latest Package Versions" or re-resolve without a clean build and launch test. swift-collections 1.7.0 crashed launch on macOS 26.7 / Xcode 27.0 (dyld `_swift_initBorrow`); 1.3.0 works. `LessonLens/Package.swift` is a legacy manifest that the Xcode build does not use.

## Setup script (`scripts/setup.sh`)

`scripts/setup.sh` is an interactive wizard that deploys the Cloud Run backend to a Google Cloud project with `gcloud`. It is not a local development setup: it does not run `bun install`, `bun run build`, or `bun test`, and CI does not run it. Run `bash scripts/setup.sh --dry-run` to preview the steps; in dry-run mode `run_cmd` prints each `gcloud` command instead of executing it, and the prompts show placeholder or default values.

- Prerequisites: the script stops if `gcloud` is missing or no account is authenticated. A missing `bun` only produces a warning, because bun is needed for local development rather than for the Cloud Run deploy. The `CloudRunBackend/` directory must exist.
- Configuration: it prompts for the GCP project ID, region, allowed email domain, Vertex AI location (default `us`), Google OAuth client ID, text and video rate limits, and an alert email, then asks for confirmation before any change.
- Side effects (outside dry-run): it enables the required Google APIs; creates the `lessonlens-runtime` service account with `roles/aiplatform.user`; creates or reuses the `<project>-video-tmp` bucket with uniform access, public access prevention, and a 1-day delete lifecycle rule; stores `jwt-secret` (a freshly generated random value) and `google-client-id` in Secret Manager; and runs `gcloud run deploy` from the repository root with those secrets and environment variables.
- Bucket guard: if the video bucket name already exists, the script reuses it only when its project number matches the target project, and stops otherwise, so videos never go to another project's bucket.
- Monitoring: after deploy it runs a health check against the service URL and, when a URL is found, creates an email notification channel, an error log-based metric, an error alert policy, a `/health` uptime check, and a downtime alert policy. Several of these steps print a warning and continue on failure, so the script can finish without monitoring.
- Next steps: the script points to `scripts/configure-app.sh` for writing the app configuration. For the deployment flow and guardrails, see [deployment and release](deployment-and-release.md).

## CI

Only the Cloud Run backend is covered by CI. The Swift app is not in CI: the org reusable gate runs on `ubuntu-latest`, and the app needs a macOS runner with Xcode. `.github/workflows/psd-ci-jobs.yml` carries a TODO for adding a macOS build/test job when runner budget allows. Until then, app changes need a local macOS build and test run (or a macOS runner added by a deliberate CI change).

```mermaid
flowchart LR
    PR[pull_request] --> CI[psd-ci.yml: job psd-ci]
    CI -->|uses ./.github/workflows/psd-ci-jobs.yml| JOBS[psd-ci-jobs.yml]
    JOBS --> SVC[psd-ci-cloudrun-backend: org reusable gate on CloudRunBackend]
    SVC --> GATE[psd-ci: passes only if every service job succeeded]
```

- `.github/workflows/psd-ci.yml` runs on `pull_request` only (not on pushes to `main`). Its single job `psd-ci` calls `.github/workflows/psd-ci-jobs.yml` via a local reusable-workflow call.
- `psd-ci-jobs.yml` (`workflow_call` only) holds one service job, `psd-ci-cloudrun-backend`. It calls the org reusable workflow `PSD401/.github/.github/workflows/reusable-psd-ci.yml` with `working-directory: CloudRunBackend`. The reference is pinned to commit `406c3d2a3881c95086e2b92981b95992e78344d8` (`# v1.21.0`), not a branch, so changing the org gate is a deliberate edit of that pin.
- A combined job named `psd-ci` (`if: always()`, `needs` the service job) prints the job results and fails unless every needed result is `success`. Because the caller job is also named `psd-ci`, the required check reports as `psd-ci / psd-ci`. Keep that naming when editing either file.
- The former Cloudflare job is gone; see [Cloudflare Worker (removed)](../backend/cloudflare-worker.md).

Other workflows:

- `security-scan.yml` runs on pull requests, pushes to `main`, a weekly schedule (`0 9 * * 1`), and manual dispatch. It calls the org `reusable-security-scan.yml` pinned to `406c3d2a…` (v1.21.0) and picks its runner from the `PSD_LINUX_RUNNER` variable (default `github`). Secret-scanning rules are in [deployment and release](deployment-and-release.md#guardrails).
- `claude-review.yml` has two jobs. `claude-review` calls the org `reusable-claude-review.yml` (pin `406c3d2a…`, v1.21.0) for pull requests not from Dependabot and passes the `BEDROCK_API_KEY` secret; it grants `id-token: write` because the reusable's OIDC exchange requires it. `claude-review-dependabot` uses the same `claude-review` check name to call the no-op `reusable-claude-review-skip.yml` (same pin), so Dependabot PRs still report the required check.
- `openwiki-update.yml` runs on manual dispatch, on pushes to `main`, and weekly (`cron: "0 8 * * 1"`). It calls the org `reusable-openwiki.yml` (pin `bf041d7e…`, v1.22.4) with `base_branch: main` and passes `BEDROCK_API_KEY` and `PSD_AUTOMATION_APP_PRIVATE_KEY`. It shares an `openwiki` concurrency group that cancels superseded runs, and the job needs `contents: write` and `pull-requests: write` granted by the caller.
- `dependabot-auto-merge.yml` auto-merges only the Dependabot PRs its reusable allows (patch updates to dev dependencies, or patch and minor bumps of the shared PSD401 workflows); every other PR waits for a person.
- `.github/dependabot.yml` configures weekly updates for GitHub Actions and for the backend's npm ecosystem, which reads `bun.lock`; minor and patch backend updates are grouped. Dependabot's npm ecosystem is a lockfile reader only; the backend itself must still be installed with bun.

No license-check workflow exists any more.

### Rules for CI changes

- Never weaken CI: do not remove or skip tests, loosen gates, or add `allow-no-tests` to the backend job.
- Keep the required check context (`psd-ci / psd-ci`) stable when renaming jobs or files.
- Pins to org reusable workflows change only by a deliberate edit of the SHA.

## Conditional and expensive checks

- Full Xcode build and launch check: run when Swift code, project settings, entitlements, or package pins change. CI does not cover it.
- `bun run build`: run when changing imports across `../../../shared` or the Dockerfile layout (see [shared prompts](../backend/shared-prompts.md)).
- Docker image build and `gcloud` deploys: only for deployment changes ([deployment and release](deployment-and-release.md)); never as a routine check.
