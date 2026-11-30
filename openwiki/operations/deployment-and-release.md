---
type: Runbook
title: Deployment, release and public docs
description: How the backend is containerised and deployed to Cloud Run, how district deployments are bootstrapped with the setup scripts, how the signed macOS pkg release is produced, and how the GitHub Pages help/history sites are kept current.
tags: [deployment, cloud-run, docker, release, notarization, jamf, github-pages]
openwiki:
  roles: [operations, delivery]
  change_kinds: [deployment, release, docs-site]
  source_paths:
    - CloudRunBackend/Dockerfile
    - Dockerfile
    - cloudbuild.yaml
    - scripts/setup.sh
    - scripts/configure-app.sh
    - scripts/check-app-config.sh
    - scripts/sign-and-package.sh
    - scripts/package.sh
    - scripts/notarize-pkg.sh
    - RELEASING.md
    - docs/DEPLOYMENT.md
    - docs/help/help-steps.js
    - docs/history/history.js
    - LessonLens/expected-entitlements.txt
  invariants:
    - The Docker build context is the repo root and must copy shared/ so ../../../shared imports resolve.
    - Release builds are unsandboxed on purpose; do not add the app sandbox without a data-migration plan.
    - Public docs use sample data only and plain language.
  validation_commands:
    - bash scripts/check-app-config.sh /path/to/LessonLens.app
---

# Deployment, release and public docs

Most of this page is operator-facing; consult it when changing Dockerfiles, scripts, signing, release notes, or `docs/`. For day-to-day code validation use [build, test and CI](build-test-ci.md).

## Backend container

- The root `Dockerfile` is the only Dockerfile in the repository (its header says so; `cloudbuild.yaml` and `gcloud run deploy --source .` both build from the repo root with it). It uses `oven/bun:1.4.4` pinned by digest, copies `shared/` to `/app/shared`, copies `CloudRunBackend/package.json` and `bun.lock`, installs production deps with `bun install --frozen-lockfile --production` in `/app/CloudRunBackend`, copies `CloudRunBackend/src`, and runs `bun run src/index.ts` on port 8080. The layout is what keeps the relative `../../../shared/prompts` imports working from `/app/CloudRunBackend/src` ([shared prompts](../backend/shared-prompts.md)).
- `.gcloudignore` at the repo root keeps the upload to backend and shared modules (it excludes `LessonLens/`, `docs/`, `scripts/`, `*.md`, and `.env*`). There is no `.gcloudignore` inside `CloudRunBackend/`. `cloudbuild.yaml` builds with context `.` and pushes `lessonlens-api:<version>` (currently `v1.4.7`) and `:latest` to Artifact Registry in `us-west1` - the version tag is hard-coded there and must be bumped by hand.
- Runtime configuration (secrets, `VIDEO_BUCKET`, `GOOGLE_CLIENT_ID`, etc.) is environment-only; see [Cloud Run API](../backend/cloud-run-api.md). The bucket (private, 1-day lifecycle rule) and the service account's Vertex/Storage permissions are created by `scripts/setup.sh` Step 5 rather than by the Dockerfile or Cloud Build; the backend only reads them through its environment ([video pipeline](../backend/video-analysis-pipeline.md)). Infrastructure changed outside that script (for example by hand in the console) is not visible in this repo. `docs/DEPLOYMENT.md` is the operator guide and predates the Vertex/Cloud Storage path in places (it also says the app uses the Google Sign-In SDK, whereas the code uses `ASWebAuthenticationSession` - see [auth and config](../app/auth-and-config.md)). Prefer source and the backend README where they disagree.

## District bootstrap scripts

- `scripts/setup.sh`: interactive (supports dry run) wizard that checks `gcloud`/auth, sets the project, enables APIs, stores secrets in Secret Manager, runs `gcloud run deploy`, and optionally creates monitoring (log-based error metric, alert policy, uptime check). It prompts for `VERTEX_LOCATION` with default `us` and passes it to the deployed service. That default differs from the backend's own fallback of `global` when the variable is unset ([Cloud Run API environment](../backend/cloud-run-api.md#environment)), so a district deployed through the script keeps Gemini processing in the United States unless the operator changes the prompt. Step 5 of the same script creates the video bucket with the 1-day lifecycle rule described in [video analysis pipeline](../backend/video-analysis-pipeline.md).
- `scripts/configure-app.sh`: writes the git-ignored `LessonLens/Config/Local.xcconfig` (and can rebrand the login-screen district name); `--dry-run` previews. Config keys and their effect on the app: [auth and config](../app/auth-and-config.md).
- `docs/DEPLOYMENT_CHECKLIST.md` is the printable, fill-in-the-blanks companion to `docs/DEPLOYMENT.md` (district configuration fields, then phased GCP, deploy and app steps); the README links to both. It is operator paperwork, not a source of truth for code behavior.
- `scripts/vertex-usage-report/` is a separate Apps Script for checking Gemini usage and cost after deployment. `setup.sh` does not install it; see [Vertex AI usage report](vertex-usage-report.md).

## macOS release

Per `RELEASING.md`: releases are built from `origin/main`, signed, notarized and packaged with the `psd-sign` skill, then published as a GitHub Release with one `.pkg` (tag `v<MARKETING_VERSION>`, digits and dots only; pkg identifier `net.psd401.lessonlens` - keep it). PSD IT's AutoPkg recipe picks up `/releases/latest` and deploys via Jamf.

Checklist: ensure `Local.xcconfig` exists on the build Mac; bump `MARKETING_VERSION` (Debug and Release) in a merged PR; run `scripts/check-app-config.sh` on the archived app (the `psd-sign` path archives with `xcodebuild` and does not call the repo scripts); update `docs/help/help-steps.js` and `docs/history/history.js`.

The repo scripts are the generic path: `sign-and-package.sh` (sign -> notarize -> staple -> package -> notarize pkg -> verify; takes `APPLE_TEAM_ID`/`APPLE_DEVELOPER_NAME` from env or prompts), `package.sh` (signed `.pkg`; `PKG_BUNDLE_ID` defaults to a placeholder), `notarize-pkg.sh`. Both packaging scripts run `check-app-config.sh`, which rejects empty `LL*` values or the placeholder bundle id.

**Sandbox decision:** Release uses `Resources/LessonLens-Release.entitlements` (hardened runtime, only `com.apple.security.device.audio-input`; matches `LessonLens/expected-entitlements.txt`) and is deliberately **not sandboxed** so existing teacher data under `~/Library/Application Support` stays visible; Debug uses the sandboxed `LessonLens.entitlements`. Moving to the sandbox needs a container-migration plan tested on a copy of real data (`RELEASING.md`). SwiftData store location and recovery also matter here ([persistent store](../app/persistent-store.md)).

## Public docs (`docs/`, GitHub Pages)

- `docs/history/` (project timeline, content in `history.js`) and `docs/help/` (teacher tutorial with driver.js tours; labels and hotspot positions in `help-steps.js`, screenshots in `docs/help/img/`). Edit the `.js` data, not the HTML. Audience is non-developers: no "commits" or infrastructure jargon.
- Per release or user-visible UI change: add a history stop and update `currentVersions`/`updated`; re-check quoted UI labels against app source, update `appVersion`/`updated`, recapture changed screenshots and re-position hotspots. Screenshots use sample data only, with the sidebar session list blurred below the samples. Source: `AGENTS.md` (public docs checklist). The fictional lessons behind the help screenshots, and the Kokoro text-to-speech script that rebuilds their audio, are documented in `docs/help/sample-lessons/README.md`; capturing the Growth Dashboard needs a library that holds only those samples (see [Growth dashboard](../app/growth-dashboard.md)).
- `docs/TERMS_AND_PRIVACY_DRAFT.md` is the terms/privacy text referenced by the README and surfaced in-app by `TermsAndPrivacyView`. Other `*-draft.md` and `press-kit-draft/` files are productization collateral, not app behavior, and are not documented here.
- All copy must stay "coaching, not evaluation" ([architecture overview](../architecture/overview.md)).

## Guardrails

Public repo: never commit infrastructure identifiers (backend URL/project number, OAuth client ID, Apple Team ID) to source, `Info.plist`, or `project.pbxproj`; keep them in `Local.xcconfig`. Never reintroduce dev auth bypasses. `.gitleaksignore` and the `security-scan.yml` workflow exist for secret scanning. Student-PII rules in `.gitleaks.toml` fail any 7-digit number (the shape of a PowerSchool student number) and any digit-only `@edtools.psd401.net` address; synthetic ids in the `1000xxx` range, `9999999`, `0123456` and the `<test-student>` placeholder are allowlisted, and genuine non-student numbers belong in `.gitleaksignore`. The opt-in pre-commit hook `.githooks/pre-commit` runs `gitleaks git --pre-commit --staged` when gitleaks is installed (it skips with a notice otherwise, so the org Security Scan remains the enforcement point). Enable it per clone with `git config core.hooksPath .githooks`. When adding fixtures, use the allowlisted synthetic forms rather than weakening the rules.
