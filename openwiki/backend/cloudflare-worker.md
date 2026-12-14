---
type: Removed Component
title: Cloudflare Worker (removed)
description: Record that the former Cloudflare Workers backend alternative for the LessonLens API has been removed from the repository, so readers do not look for it in the tree, and that the Cloud Run API is the only backend.
tags: [backend, cloudflare, workers, legacy, removed]
openwiki:
  roles: [architecture, repository]
  change_kinds: [removal, config]
  invariants:
    - No CloudflareWorker/ directory exists at the repository root; the Cloud Run backend (CloudRunBackend/) is the only backend implementation.
    - CI runs only the psd-ci-cloudrun-backend job; there is no Cloudflare job.
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:10:37.721Z
sources:
  - id: openwiki-source-0df6f5b747e0a9ae30ca1500
    resource: repo://.github/workflows/psd-ci-jobs.yml
  - id: openwiki-source-e63bde7e93caef957f70314b
    resource: repo://.github/workflows/psd-ci.yml
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-b2a5d2c3a1de1c425c34e169
    resource: repo://.gitleaksignore
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-7697fd184e612d891a1d2779
    resource: repo://CloudRunBackend/src/routes/analyze.ts
  - id: openwiki-source-685781d12d1cade200eef27a
    resource: repo://CloudRunBackend/src/routes/auth.ts
  - id: openwiki-source-f8880910122b5e011b11ed1a
    resource: repo://CloudRunBackend/src/routes/chat.ts
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
generated: { by: "openwiki/0.9.0", at: "2026-12-14T08:10:37.721Z" }
---

# Cloudflare Worker (removed)

The repository once held a second implementation of the LessonLens API for Cloudflare Workers. That implementation is no longer in the tree. Do not look for a `CloudflareWorker/` directory: it does not exist at the repository root. The [Cloud Run API](cloud-run-api.md) in `CloudRunBackend/` is the only backend, and it is the one to read, change, and deploy.

## What remains of the removal

- **CI:** `.github/workflows/psd-ci-jobs.yml` defines one service job, `psd-ci-cloudrun-backend`, which runs the org gate with `working-directory: CloudRunBackend`. The combined `psd-ci` job lists only that job in `needs` and fails unless every result in `needs.*.result` is `success`. No Cloudflare job exists.
- **Historical references:** the old worker paths survive only in history. `.gitleaksignore` still lists findings under `CloudflareWorker/` at earlier commits, and `.gitignore` still ignores `.wrangler/` and `.dev.vars`. Neither indicates that live code remains.
- **Shared prompts:** the backend still imports prompt builders from `shared/prompts` through `../../../shared` (see [shared prompts](shared-prompts.md)). That import is a Cloud Run dependency, not a Cloudflare one.

## If someone proposes bringing it back

A Cloudflare path would be a new deployment, not a revival of the tree. It would need its own auth checks. The route handlers in `CloudRunBackend/src/routes/` rely on `verifySession` in `CloudRunBackend/src/routes/auth.ts` to validate the bearer token, and the `@psd401.net` domain allow-list is enforced when Google sign-in is validated in that file. The backend stores no per-user records, so there are no ownership checks to port; per-user rate limits are keyed by the token's subject. None of this carries over to a Cloudflare build automatically. It would also need its own CI job and deploy steps, added to [build, test and CI](../operations/build-test-ci.md) and [deployment and release](../operations/deployment-and-release.md). For the current backend, start with the [Cloud Run API](cloud-run-api.md) and the [quickstart](../quickstart.md).
