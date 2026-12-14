---
type: Runbook
title: Deployment, release and public docs
description: Operator and release runbook for the root Dockerfile and cloudbuild.yaml backend container, Cloud Run deployment and district bootstrap scripts, the signed and notarized macOS pkg release per RELEASING.md (including the unsandboxed Release decision), and the public docs update checklist for docs/help and docs/history.
tags: [deployment, cloud-run, docker, cloud-build, release, notarization, jamf, github-pages]
openwiki:
  roles: [operations, delivery]
  change_kinds: [deployment, release, docs-site]
  source_paths:
    - Dockerfile
    - cloudbuild.yaml
    - .gcloudignore
    - AGENTS.md
    - RELEASING.md
    - docs/DEPLOYMENT.md
    - docs/DEPLOYMENT_CHECKLIST.md
    - docs/help/help-steps.js
    - docs/history/history.js
    - LessonLens/expected-entitlements.txt
    - LessonLens/LessonLens/Resources/LessonLens-Release.entitlements
    - LessonLens/LessonLens.xcodeproj/project.pbxproj
    - scripts/setup.sh
    - scripts/configure-app.sh
    - scripts/check-app-config.sh
    - scripts/sign-and-package.sh
    - scripts/package.sh
    - scripts/notarize-pkg.sh
  invariants:
    - The Docker build context is the repo root and must copy shared/ so the ../../../shared imports resolve.
    - Release builds are unsandboxed on purpose; do not add the app sandbox without a data-migration plan.
    - Public docs use sample data only and plain language.
    - The backend image tag in cloudbuild.yaml, the server version in docs/history/history.js and the release notes are maintained by hand and must agree.
  validation_commands:
    - bash scripts/check-app-config.sh /path/to/LessonLens.app
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:10:37.721Z
sources:
  - id: openwiki-source-3b2fe32d9a22b72e24ec54c7
    resource: repo://.gcloudignore
  - id: openwiki-source-bf5be0c9253ed1d07b502e10
    resource: repo://.githooks/pre-commit
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-727b56653fd0103b1858eee2
    resource: repo://.gitleaks.toml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-28c75502134f6cf8f836bf77
    resource: repo://cloudbuild.yaml
  - id: openwiki-source-898ddad98ddf84056993f000
    resource: repo://CloudRunBackend/package.json
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-d7d92599d8053b2c0c4ba2ac
    resource: repo://CloudRunBackend/src/input-limits.ts
  - id: openwiki-source-7697fd184e612d891a1d2779
    resource: repo://CloudRunBackend/src/routes/analyze.ts
  - id: openwiki-source-bb1ebe868e35e9e500714501
    resource: repo://Dockerfile
  - id: openwiki-source-1f2994ce2c818471371d726c
    resource: repo://docs/DEPLOYMENT.md
  - id: openwiki-source-46d01876d1fa34d1c533cbac
    resource: repo://docs/help/help-steps.js
  - id: openwiki-source-bc62655db0132b82f5ac6883
    resource: repo://docs/help/index.html
  - id: openwiki-source-feb9d17a0cee5c5b74c64f4e
    resource: repo://docs/help/sample-lessons/generate_audio.py
  - id: openwiki-source-fb47c33ed7a8cc4874f12b33
    resource: repo://docs/help/sample-lessons/README.md
  - id: openwiki-source-9ac2136e2bfdf697ada8e6ff
    resource: repo://docs/history/history.js
  - id: openwiki-source-9392894c427523127ec1953b
    resource: repo://docs/history/index.html
  - id: openwiki-source-981b5b2978aa7fc74e0636de
    resource: repo://LessonLens/expected-entitlements.txt
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-768c305cf10d1e7bf119a54c
    resource: repo://LessonLens/LessonLens/Features/Authentication/AuthService.swift
  - id: openwiki-source-50e5f76413c27d6013f75ec6
    resource: repo://LessonLens/LessonLens/Resources/LessonLens-Release.entitlements
  - id: openwiki-source-b858e46076e2fdba89db310e
    resource: repo://LessonLens/LessonLens/Resources/LessonLens.entitlements
  - id: openwiki-source-a040dd20ede532da30b5abc0
    resource: repo://RELEASING.md
  - id: openwiki-source-8e71275e2a8c5f4dfc9698f8
    resource: repo://scripts/check-app-config.sh
  - id: openwiki-source-67119d4a7ccfe8db46edc4bd
    resource: repo://scripts/configure-app.sh
  - id: openwiki-source-0f774cc16a94f41d957cf9e7
    resource: repo://scripts/package.sh
  - id: openwiki-source-065a385f7d3d5b82b1dcf653
    resource: repo://scripts/setup.sh
  - id: openwiki-source-f316b2ce8fd90722feb564a8
    resource: repo://scripts/sign-and-package.sh
generated: { by: "openwiki/0.9.0", at: "2026-12-14T08:10:37.721Z" }
---

# Deployment, release and public docs

Most of this page is operator-facing; consult it when changing Dockerfiles, scripts, signing, release notes, or `docs/`. For day-to-day code validation use [build, test and CI](build-test-ci.md).

## Backend container

- The root `Dockerfile` is the only Dockerfile in the repository (its header says so). `cloudbuild.yaml` and `gcloud run deploy --source .` both build from the repo root with it. The base image is `oven/bun:1.4.4` pinned by digest; the header says to change the tag and digest together, reading the digest with `docker buildx imagetools inspect`.
- The image copies `shared/` to `/app/shared`, copies `CloudRunBackend/package.json` and `CloudRunBackend/bun.lock` into `/app/CloudRunBackend`, runs `bun install --frozen-lockfile --production` there, copies `CloudRunBackend/src`, sets `PORT=8080`, and starts with `bun run src/index.ts`. That is the same entry point as the backend's `start` script. The layout is what keeps the relative imports working: `routes/analyze.ts`, `routes/analyze-video.ts` and `routes/chat.ts` import `../../../shared/prompts`, and `input-limits.ts` imports `../../shared/prompts`; both resolve to `/app/shared` inside the image ([shared prompts](../backend/shared-prompts.md)).
- **Lockfile check before building.** The Dockerfile requires `CloudRunBackend/bun.lock`, but no `bun.lock` exists anywhere in the snapshot used for this review. Confirm the lockfile is committed before relying on a container build; without it the `COPY` and the frozen install cannot succeed.
- `.gcloudignore` at the repo root keeps the upload to backend and shared modules. It excludes `LessonLens/`, `docs/`, `scripts/`, `.git/`, `.github/`, `*.md`, images, and `.env*`, plus local drafts. There is no `.gcloudignore` inside `CloudRunBackend/`.
- `cloudbuild.yaml` has one Docker build step with context `.`. It tags `us-west1-docker.pkg.dev/$PROJECT_ID/cloud-run-source-deploy/lessonlens-api` with `v1.4.7` and `latest`, and lists both in `images:` so they are pushed to Artifact Registry. **The version tag is hard-coded**, so a backend version bump means editing `cloudbuild.yaml` by hand, and also updating `Server` in `currentVersions` in `docs/history/history.js` and the server version cited in `RELEASING.md`. `cloudbuild.yaml` only builds and pushes; it does not deploy. Deployment is a separate `gcloud run deploy --source .` run, or `scripts/setup.sh`.
- The backend's `GET /` route is the health endpoint. It returns JSON with `name`, `version`, `status: "healthy"` and `runtime`. The `version` value is the constant `1.0.0` from source (it matches `CloudRunBackend/package.json`), so it does not identify the image tag you deployed. Use the Cloud Run revision or the image tag for that.
- Runtime configuration (secrets, `VIDEO_BUCKET`, `GOOGLE_CLIENT_ID`, etc.) is environment-only; see [Cloud Run API](../backend/cloud-run-api.md). The bucket (private, 1-day lifecycle rule) and the runtime service account's Vertex and Storage permissions are created by `scripts/setup.sh` Step 5 rather than by the Dockerfile or Cloud Build; the backend only reads them through its environment ([video pipeline](../backend/video-analysis-pipeline.md)). Infrastructure changed outside that script (for example by hand in the console) is not visible in this repo.
- `docs/DEPLOYMENT.md` is the operator guide. Where it disagrees with source, source wins. Known conflicts:
  - It says the macOS app uses the Google Sign-In SDK and that the OAuth client must be iOS-type for that reason. The app's `AuthService.swift` signs in through `ASWebAuthenticationSession`, and the SDK import is not present, so the client-type rationale does not follow from the code. Check [auth and config](../app/auth-and-config.md) before following Phase 1.4.
  - Its manual §4.3 wraps the app in an unsigned `pkgbuild --component` with no `--identifier`. Do not use it for a release; use the signed path in the macOS release section below.
  - It predates the Vertex/Cloud Storage path in places; the scripts are the current reference for the bootstrap.

## District bootstrap scripts

- `scripts/setup.sh` is an interactive wizard (`--dry-run` previews every step). In order it:
  - checks `gcloud` and its authentication (bun is only advised), and validates `CloudRunBackend/` exists;
  - prompts for project, region (default `us-west1`), email domain, Vertex AI location, OAuth client ID, rate limits and alert email;
  - sets the project and enables eight APIs (Cloud Run, Secret Manager, Artifact Registry, Cloud Build, Vertex AI, Cloud Storage, Monitoring, Logging);
  - creates the runtime service account `lessonlens-runtime`, grants it `roles/aiplatform.user`, and creates the video bucket `<project>-video-tmp` with uniform access, public access prevention, no soft delete, and a 1-day delete lifecycle rule. It reuses an existing bucket only if the bucket's project number matches the target project; otherwise it stops, because videos must not go to another project's bucket. It grants `roles/storage.objectAdmin` on the bucket to the service account only;
  - generates the JWT secret (`openssl rand -base64 48`), stores `jwt-secret` and `google-client-id` in Secret Manager, and lets the service account read them;
  - deploys with `gcloud run deploy lessonlens-api --source <repo root> --allow-unauthenticated`, the runtime service account, the two secrets, and environment variables for domain, Vertex location, video bucket, rate limits and models;
  - runs a health check against the service URL.
- **Vertex location.** The script prompts for `VERTEX_LOCATION` with default `us` and passes it to the deployed service. The backend falls back to `global` only when the variable is unset ([Cloud Run API environment](../backend/cloud-run-api.md#environment)). A district deployed through the script therefore keeps Gemini processing in the United States unless the operator changes the prompt. Keep this difference in mind when comparing script-deployed and manually deployed services.
- **Monitoring is not optional.** Step 10 runs whenever a Cloud Run URL is found: it creates an email notification channel, a log-based metric `lessonlens-api-errors`, an error alert policy, an uptime check, and a downtime alert policy. The uptime check probes path `/` every 300 seconds. Its summary text says `/health`, but the probe path is `/` and the backend has no `/health` route. In `--dry-run`, monitoring is skipped.
- `scripts/configure-app.sh` writes the git-ignored `LessonLens/Config/Local.xcconfig` with `LL_BUNDLE_ID`, `LL_DEVELOPMENT_TEAM`, `LL_BACKEND_HOST` (host only, scheme stripped), `LL_GOOGLE_CLIENT_ID_PREFIX` and `LL_ALLOWED_DOMAIN`, and it asks before overwriting an existing file. `--dry-run` previews the change. The optional branding step replaces the `Peninsula School District` string in the tracked file `LessonLens/LessonLens/Features/Authentication/LoginView.swift` in place, so review that diff before committing it. Config keys and their effect on the app: [auth and config](../app/auth-and-config.md).
- `docs/DEPLOYMENT_CHECKLIST.md` is the printable, fill-in-the-blanks companion to `docs/DEPLOYMENT.md`; the README links to both. It is operator paperwork, not a source of truth for code behavior.
- `scripts/vertex-usage-report/` is a separate Apps Script for checking Gemini usage and cost after deployment. `setup.sh` does not install it; see [Vertex AI usage report](vertex-usage-report.md).

## macOS release

Releases follow `RELEASING.md`. The `psd-sign` skill (outside this repository) does the archive, signing, notarization and packaging, and the GitHub Release is the published artifact. The repository scripts are the generic equivalent.

```mermaid
flowchart TD
  A["Merged PR bumps MARKETING_VERSION"] --> B["Archive the build of origin/main"]
  B --> C["check-app-config.sh on the archived app"]
  C --> D["Developer ID signing with hardened runtime"]
  D --> E["Notarize the app and staple"]
  E --> F["Build the pkg with identifier net.psd401.lessonlens"]
  F --> G["Notarize and staple the pkg"]
  G --> H["Publish one pkg as a GitHub Release"]
  H --> I["AutoPkg reads releases latest and deploys via Jamf"]
```

Caption: release path per `RELEASING.md`. Steps B through G are performed by the `psd-sign` skill; `scripts/sign-and-package.sh` and `scripts/notarize-pkg.sh` implement the generic equivalent.

**Fixed values** (from `RELEASING.md`): the pkg identifier `net.psd401.lessonlens` must not change, because the installed-version check and the Mac's receipt key on it. The tag is `v<MARKETING_VERSION>`, digits and dots only. Each release has one `.pkg` asset, with no drafts or prereleases.

**Checklist before archiving**
- `LessonLens/Config/Local.xcconfig` exists on the build Mac. The district config is baked into the app's Info.plist at build time, so no Jamf configuration profile is needed.
- Bump `MARKETING_VERSION` for the LessonLens app target in a merged PR. The app target is at `1.3.1` for both Debug and Release in `project.pbxproj`; the test target's `1.0` is separate. The build must be of `origin/main`.
- Update `docs/help/help-steps.js` (`appVersion`, `updated`, and anything the release changed) and `docs/history/history.js`.
- Run `scripts/check-app-config.sh` on the archived app. `psd-sign` archives with `xcodebuild` directly and does not call the repo scripts, so this is a manual step on that path.

**What `check-app-config.sh` actually checks.** It reads the built app's `Info.plist` and fails if `LLBackendHost`, `LLGoogleClientIDPrefix` or `LLAllowedDomain` is empty, or if `CFBundleIdentifier` is still `com.example.lessonlens`. If the `LLBackendHost` key is absent altogether, it prints a skip message and exits 0, so the script passes for an app built without district keys. Treat a pass as meaningful only for LessonLens builds that carry the `LL*` keys.

**Generic scripts.**
- `scripts/sign-and-package.sh /path/to/LessonLens.app` runs the config check first, then prompts for Apple ID, app-specific password, version and bundle identifier (default `net.psd401.lessonlens`). Team ID and developer name come from `APPLE_TEAM_ID` and `APPLE_DEVELOPER_NAME` or are prompted; they are never written into the repo. It removes quarantine, signs with `codesign --deep --force --options runtime`, zips, notarizes, staples the app, builds the pkg with `pkgbuild --sign` (Installer identity), notarizes and staples the pkg, then verifies with `spctl` and `pkgutil`. Output is `~/Desktop/LessonLens.pkg`. The script passes no `--entitlements` argument, so re-signing an archive whose entitlements must survive is not safe without checking the result. `RELEASING.md` describes its archives as already signed, not re-signed.
- `scripts/package.sh` is a signing-and-packaging helper with two traps: `PKG_VERSION` is hard-coded to `1.0`, and `PKG_BUNDLE_ID` defaults to the placeholder `net.example.lessonlens`. Set `PKG_BUNDLE_ID=net.psd401.lessonlens` explicitly.
- `scripts/notarize-pkg.sh` notarizes and staples `~/Desktop/LessonLens.pkg` and verifies it; use it when the pkg was built elsewhere.

**Sandbox decision.** Release uses `LessonLens/LessonLens/Resources/LessonLens-Release.entitlements` (hardened runtime, only `com.apple.security.device.audio-input`; the Xcode Release configuration sets `ENABLE_HARDENED_RUNTIME = YES`). `LessonLens/expected-entitlements.txt` lists the same single key, and `psd-sign` checks the signed app against it. Release is deliberately **not sandboxed**: every release through v1.1.1 shipped with no entitlements at all, and teachers' data lives under `~/Library/Application Support/com.peninsula.lessonlens/` (the `LessonLens.store` database and the `Recordings` folder). A sandboxed release would look in `~/Library/Containers/…` and existing sessions would appear to vanish. Debug uses the sandboxed `LessonLens.entitlements` (`com.apple.security.app-sandbox`) with hardened runtime off. Moving to the sandbox needs a container-migration plan tested on a copy of real data (`RELEASING.md`). SwiftData store location and recovery also matter here ([persistent store](../app/persistent-store.md)).

**Release history.** `RELEASING.md` records each shipped build with its commit, notarization result and entitlements check. Add a new entry there for every release; the most recent entry at this review is v1.3.1.

## Public docs (`docs/`, GitHub Pages)

- `docs/history/` (project timeline) and `docs/help/` (teacher tutorial with driver.js tours) are static pages. Their content lives in the data files `docs/history/history.js` (`window.LESSONLENS_HISTORY`) and `docs/help/help-steps.js` (`window.LESSONLENS_HELP`), which `index.html` loads. Edit the `.js` data, not the HTML. Help screenshots are in `docs/help/img/`, and hotspot positions are percentages in `help-steps.js`.
- Audience is non-developers: plain language, and no "commits" or infrastructure jargon. All copy must stay "coaching, not evaluation" ([architecture overview](../architecture/overview.md)).
- **Update checklist**, run at each app release, backend version bump, or user-visible UI change (from `AGENTS.md`):
  - History: add a stop for notable releases or milestones; update `currentVersions` (for example `App v1.3.1 · Server v1.4.7`) and `updated`; keep claims tied to git log or GitHub Releases.
  - Help: re-check quoted UI labels against the app source; update `appVersion` and `updated`; recapture any screenshot whose screen changed, and re-position its hotspots.
- **Sample data only.** Help screenshots use fictional lessons and student names; the sidebar session list is blurred below the samples so real session titles are never published. Never reuse captures of real lessons, and do not describe the docs as containing real lesson data. The fictional lessons and the Kokoro text-to-speech script that rebuilds their audio (`generate_audio.py`) are documented in `docs/help/sample-lessons/README.md`. Capturing the Growth Dashboard needs a library that holds only those samples (see [Growth dashboard](../app/growth-dashboard.md)).
- `docs/TERMS_AND_PRIVACY_DRAFT.md` is the terms/privacy text referenced by the README; the app surfaces its own terms screen through `TermsAndPrivacyView`. Other `*-draft.md` and `press-kit-draft/` files are productization collateral, not app behavior, and are not documented here.

## Guardrails

Public repo: never commit infrastructure identifiers (backend URL/project number, OAuth client ID, Apple Team ID) to source, `Info.plist`, or `project.pbxproj`; keep them in `Local.xcconfig`. Never reintroduce dev auth bypasses. `.gitleaksignore` and the `security-scan.yml` workflow exist for secret scanning. Student-PII rules in `.gitleaks.toml` fail any 7-digit number (the shape of a PowerSchool student number) and any digit-only `@edtools.psd401.net` address; synthetic ids in the `1000xxx` range, `9999999`, `0123456` and the `<test-student>` placeholder are allowlisted, and genuine non-student numbers belong in `.gitleaksignore`. The opt-in pre-commit hook `.githooks/pre-commit` runs `gitleaks git --pre-commit --staged` when gitleaks is installed (it skips with a notice otherwise, so the org Security Scan remains the enforcement point). Enable it per clone with `git config core.hooksPath .githooks`. When adding fixtures, use the allowlisted synthetic forms rather than weakening the rules.
