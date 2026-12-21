---
type: Runbook
title: Build, test and CI commands
description: Verified commands for building and testing the Cloud Run backend (bun, frozen lockfile) and the macOS app (xcodebuild build and test, Debug launch check for dyld errors), what CI covers (the Cloud Run backend gate only, via psd-ci.yml), the pinned org reusable workflows and their versions, the scripts/setup.sh deployment wizard's scope, the rule against weakening CI gates, and which checks are conditional.
tags: [build, test, ci, bun, xcodebuild, github-actions]
openwiki:
  roles: [testing, operations, delivery]
  change_kinds: [validation, ci]
  source_paths:
    - .github/workflows/psd-ci.yml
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
    at: 2026-12-21T08:08:32.552Z
sources:
  - id: openwiki-source-79b37831c9c81206da1d88ec
    resource: repo://.github/dependabot.yml
  - id: openwiki-source-a2f4abc06f837a45024baadd
    resource: repo://.github/workflows/claude-review.yml
  - id: openwiki-source-0767dcdcf3570ba72e794f9b
    resource: repo://.github/workflows/dependabot-auto-merge.yml
  - id: openwiki-source-6d4b4e707b8d60b6ccfa3425
    resource: repo://.github/workflows/openwiki-update.yml
  - id: openwiki-source-e63bde7e93caef957f70314b
    resource: repo://.github/workflows/psd-ci.yml
  - id: openwiki-source-2ec11422580d5c42b11b6396
    resource: repo://.github/workflows/security-scan.yml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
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
  - id: openwiki-source-bb1ebe868e35e9e500714501
    resource: repo://Dockerfile
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-eddfb15e13b4b881856c547a
    resource: repo://LessonLens/LessonLens.xcodeproj/xcshareddata/xcschemes/LessonLens.xcscheme
  - id: openwiki-source-065a385f7d3d5b82b1dcf653
    resource: repo://scripts/setup.sh
  - id: openwiki-source-f683739dc51217d126fec597
    resource: repo://scripts/vertex-usage-report/report.test.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-21T08:08:32.552Z" }
---

# Build, test and CI commands

Sources of truth: `AGENTS.md` (verified commands and guardrails; `CLAUDE.md` imports it), `CloudRunBackend/package.json`, and `.github/workflows/`.

## Backend (Bun)

Use `bun` for every backend command. Never run `npm` or `npx` in `CloudRunBackend/`.

| Task | Command | Notes |
|---|---|---|
| Install exactly the lockfile | `cd CloudRunBackend && bun install --frozen-lockfile` | The frozen install requires a committed `bun.lock`. The Dockerfile copies `CloudRunBackend/bun.lock` too. The git index lists `CloudRunBackend/bun.lock`, but this snapshot's `CloudRunBackend/` has no such file (only `package.json`, `README.md`, `src/`, `tests/`), so the frozen install cannot be verified here. Do not regenerate the lockfile as a workaround without a deliberate dependency change. |
| Bundle check | `cd CloudRunBackend && bun run build` | `bun build src/index.ts --outdir=dist --target=bun`. It bundles the entrypoint; it is not a separate type-check step. |
| Tests | `cd CloudRunBackend && bun test` | Add a file path to narrow, e.g. `bun test tests/video-routes.test.ts` |
| Local server | `cd CloudRunBackend && bun run dev` | `dev` runs `bun run --watch src/index.ts`. It needs `JWT_SECRET` (at least 32 characters), `GOOGLE_CLIENT_ID`, and Gemini config; see [Cloud Run API](../backend/cloud-run-api.md). |

`package.json` defines `dev`, `start`, `build`, and `test` (`bun test`). Dependencies are `hono` and `jose`; dev dependencies are `@types/bun` and `typescript`.

The Cloud Run backend is the only backend in this repository, and CI has no Cloudflare job.

### Test harness

Test files in `CloudRunBackend/tests/` that exercise the server import `./test-env` before importing `../src/index`. This ordering matters because `src/index.ts` reads its environment at import time, and `bun test` shares one module registry across test files, so `index.ts` is evaluated only once. `tests/test-env.ts` fills in defaults only when a value is unset: a CI `JWT_SECRET` of at least 32 characters when the current one is missing or too short, `GOOGLE_CLIENT_ID`, `VIDEO_BUCKET`, and a high `VIDEO_RATE_LIMIT_PER_HOUR` (1000), because the route tests share one in-memory rate limiter.

Route tests replace `globalThis.fetch` with a fake (metadata server, Cloud Storage, Vertex, or Gemini) and restore the real `fetch` afterwards. `video-routes.test.ts` mints session JWTs with `jose`, and its fake throws on unexpected URLs.

The per-file inventory of backend suites and what each one pins is in [Test suites](../testing/test-suites.md); it is not repeated here. Two suites affect how you run the tests:

- `prompt-wording.test.ts` imports the builders from `shared/prompts` directly and uses no fake fetch. Run it alone after editing prompt templates.
- `input-limits.test.ts` sends real requests through the server and asserts 400/413 responses with zero Gemini calls; see [input size limits](../backend/input-limits.md).

Outside the backend, `bun test scripts/vertex-usage-report` runs the Apps Script usage-report logic in `report.test.ts`. No workflow in this repository runs it; see [Vertex AI usage report](vertex-usage-report.md).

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

Only the Cloud Run backend is covered by CI. The Swift app is not in CI. The only pull-request gate is `.github/workflows/psd-ci.yml`, which calls the PSD401/.github org reusable `reusable-psd-ci.yml` directly and sets `working-directory: CloudRunBackend`. The TODO in that file (lines 18-20) states that the app would need a macOS runner with Xcode. Until a macOS build/test job is added by a deliberate CI change, app changes need a local macOS build and test run.

```mermaid
flowchart LR
    PR["pull_request event"] --> JOB["job psd-ci in psd-ci.yml"]
    JOB --> GATE["org reusable-psd-ci.yml with working-directory CloudRunBackend"]
    GATE --> CHECK["check context psd-ci / psd-ci"]
```

Caption: the only CI gate; a pull request runs one caller job that delegates the backend checks to the org reusable workflow.

- `.github/workflows/psd-ci.yml` runs on `pull_request` only (lines 3-4); it has no `push` trigger, so pushes to `main` do not run the backend gate. Its single job `psd-ci` (lines 22-28) calls `PSD401/.github/.github/workflows/reusable-psd-ci.yml` pinned to commit `c911a6a7e23f5a9fa4673576f164b7b6f2149ffd` (`# v1.27.0`, line 26) with `working-directory: CloudRunBackend` (line 28). The reference is a commit SHA, not a branch, so changing the gate version is a deliberate edit of that pin. The steps the reusable runs are defined in the PSD401/.github repository and are not in this checkout; the only input this repository sets is the working directory, so the exact commands CI executes cannot be verified from this repository alone.
- There is no separate service-job file and no other service job. The file's comments (lines 13-17) say that repo-specific gates, if ever added, go in their own jobs listed in `psd-ci`'s `needs:` with `if: always()` on `psd-ci`; there are none today.
- The required check context is `psd-ci / psd-ci`, the name the file's own comment (lines 9-10) gives for the context the org rulesets require. Keep that naming when editing `psd-ci.yml`: renaming the job or the workflow changes the required check.

Other workflows:

- `security-scan.yml` runs on `pull_request`, pushes to `main`, a weekly schedule (`0 9 * * 1`), and manual dispatch. It calls the org `reusable-security-scan.yml` pinned to `c911a6a7…` (v1.27.0, line 17) and sets its `runner` input from the `PSD_LINUX_RUNNER` variable, defaulting to `github` (line 18). Secret-scanning rules are in [deployment and release](deployment-and-release.md#guardrails).
- `claude-review.yml` runs on `pull_request` for `opened`, `synchronize`, `ready_for_review`, and `reopened`. It has two jobs that both report the `claude-review` check name. `claude-review` (skipped for Dependabot actors) calls the org `reusable-claude-review.yml` pinned to `498efc8d…` (v1.25.0, line 18), passes the `BEDROCK_API_KEY` secret, and grants `id-token: write` because the reusable's OIDC exchange requires it. `claude-review-dependabot` calls the no-op `reusable-claude-review-skip.yml` pinned to `c911a6a7…` (v1.27.0, line 29).
- `openwiki-update.yml` runs on manual dispatch, on pushes to `main`, and weekly (`cron: "0 8 * * 1"`, line 7). It calls the org `reusable-openwiki.yml` pinned to `c911a6a7…` (v1.27.0, line 20) with `base_branch: main` and passes the `BEDROCK_API_KEY` and `PSD_AUTOMATION_APP_PRIVATE_KEY` secrets. The job grants `contents: write` and `pull-requests: write` itself, because the org default token is read-only. It shares an `openwiki` concurrency group with `cancel-in-progress: true` (lines 11-13), so superseded runs are cancelled.
- `dependabot-auto-merge.yml` runs on `pull_request`, but its job runs only when the PR author is `dependabot[bot]`. It calls `reusable-dependabot-auto-merge.yml` pinned to `c911a6a7…` (v1.27.0, line 15) with `merge_method: squash` and `psd_reusable_pins: true`. Its header comment states the intent: auto-merge only for a Dependabot PR whose every update is a patch to a development dependency, or a patch or minor bump of the shared PSD401 workflows. The eligibility check itself lives in the reusable workflow, which is not in this checkout. Every other PR waits for a person.
- `.github/dependabot.yml` configures weekly updates for GitHub Actions and for the backend's npm ecosystem, which reads `bun.lock`. The github-actions entry has a 7-day cooldown and excludes the org's own `PSD401/.github/*` reusables from it. Minor and patch backend updates are grouped. Dependabot's npm ecosystem is a lockfile reader only; the backend itself must still be installed with bun.

Pin summary (verified from the `uses:` lines): every org reusable is pinned to a commit SHA with a version comment. `c911a6a7…` (v1.27.0) is used by `psd-ci.yml`, `security-scan.yml`, `openwiki-update.yml`, `dependabot-auto-merge.yml`, and the `claude-review-dependabot` job. `claude-review.yml`'s `claude-review` job is the exception, pinned to `498efc8d…` (v1.25.0).

No license-check workflow exists any more.

### Rules for CI changes

- Never weaken CI: do not remove or skip tests, loosen gates, or add `allow-no-tests` to the backend job.
- Keep the required check context (`psd-ci / psd-ci`) stable when renaming jobs or files.
- Pins to org reusable workflows change only by a deliberate edit of the SHA. The pins are not uniform across files; check each `uses:` line before assuming a version.

## Conditional and expensive checks

- Full Xcode build and launch check: run when Swift code, project settings, entitlements, or package pins change. CI does not cover it.
- `bun run build`: run when changing imports across `../../../shared` or the Dockerfile layout (see [shared prompts](../backend/shared-prompts.md)).
- Docker image build and `gcloud` deploys: only for deployment changes ([deployment and release](deployment-and-release.md)); never as a routine check.
