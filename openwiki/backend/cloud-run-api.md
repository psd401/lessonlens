---
type: Service
title: Cloud Run API (CloudRunBackend)
description: The primary Bun + Hono backend for LessonLens - routes, session JWT auth with access/refresh token types and a refresh session cap, startup validation (JWT_SECRET >= 32 chars), in-memory rate limiting by design, the Vertex AI Gemini client, environment variables and focused tests.
tags: [backend, hono, bun, cloud-run, gemini, auth, rate-limiting]
openwiki:
  roles: [architecture, integration]
  change_kinds: [api-route, auth, rate-limit, config]
  source_paths:
    - CloudRunBackend/src/index.ts
    - CloudRunBackend/src/routes/auth.ts
    - CloudRunBackend/src/routes/analyze.ts
    - CloudRunBackend/src/routes/analyze-video.ts
    - CloudRunBackend/src/routes/chat.ts
    - CloudRunBackend/src/routes/upload.ts
    - CloudRunBackend/src/gemini-client.ts
    - CloudRunBackend/src/gcp-auth.ts
    - CloudRunBackend/src/gemini-error.ts
    - CloudRunBackend/src/input-limits.ts
    - CloudRunBackend/src/video-storage.ts
  symbols: [env, checkRateLimit, getRateLimitStatus, verifySession, issueTokens, tokenTypeOf, createGeminiClient, createMetadataAuth, describeGeminiError, readGeminiJson, logUnusableGeminiResponse, logUnparseableGeminiText]
  test_paths:
    - CloudRunBackend/tests/auth.test.ts
    - CloudRunBackend/tests/index.test.ts
    - CloudRunBackend/tests/test-env.ts
    - CloudRunBackend/tests/gemini-client.test.ts
    - CloudRunBackend/tests/gemini-logging.test.ts
  validation_commands:
    - cd CloudRunBackend && bun test
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-f64bdb1e14ff77bf82fbd7d0
    resource: repo://CloudRunBackend/README.md
  - id: openwiki-source-d5ba3e009047989538e5c9e2
    resource: repo://CloudRunBackend/src/gcp-auth.ts
  - id: openwiki-source-e24df4bf2730ec49889d8f82
    resource: repo://CloudRunBackend/src/gemini-client.ts
  - id: openwiki-source-9a9d31af9fa9ad3b4facb124
    resource: repo://CloudRunBackend/src/gemini-error.ts
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-d7d92599d8053b2c0c4ba2ac
    resource: repo://CloudRunBackend/src/input-limits.ts
  - id: openwiki-source-b4e27e927e55e72a82bedbeb
    resource: repo://CloudRunBackend/src/routes/analyze-video.ts
  - id: openwiki-source-7697fd184e612d891a1d2779
    resource: repo://CloudRunBackend/src/routes/analyze.ts
  - id: openwiki-source-685781d12d1cade200eef27a
    resource: repo://CloudRunBackend/src/routes/auth.ts
  - id: openwiki-source-f8880910122b5e011b11ed1a
    resource: repo://CloudRunBackend/src/routes/chat.ts
  - id: openwiki-source-59e278dc5446a9da032a7b87
    resource: repo://CloudRunBackend/src/routes/upload.ts
  - id: openwiki-source-e019ebd836e0a5533f2beb8e
    resource: repo://CloudRunBackend/tests/auth.test.ts
  - id: openwiki-source-201d42a07030e42fd8c7e047
    resource: repo://CloudRunBackend/tests/gemini-logging.test.ts
  - id: openwiki-source-cbbd32a59e5e6c9b25c71885
    resource: repo://CloudRunBackend/tests/index.test.ts
  - id: openwiki-source-1456f4b039efedcce7f858df
    resource: repo://CloudRunBackend/tests/test-env.ts
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Cloud Run API

A stateless proxy between the macOS app and Google's Gemini models. It authenticates the teacher, throttles requests, builds prompts from [shared prompt templates](shared-prompts.md), forwards them to Gemini on Vertex AI, and reshapes the reply.

The backend **stores no user data**: no transcripts, analysis results or sessions. Its in-process state is the rate-limit `Map` described below plus a cache of the Cloud Run project ID and runtime access token in `gcp-auth.ts`; neither holds user content, and sessions are self-contained signed JWTs. Video handling uses a temporary Cloud Storage object that is handled in [video analysis pipeline](video-analysis-pipeline.md); the privacy invariants are set out in the [architecture overview](../architecture/overview.md). This is the only backend in the repository; the former Cloudflare variant is recorded as removed in [Cloudflare Worker (removed)](cloudflare-worker.md).

**Consult this page when** adding/changing an endpoint, changing sign-in rules, rate limits, model selection, startup checks or environment variables.

## Request flow

```mermaid
sequenceDiagram
    participant App as macOS app
    participant API as Hono app
    participant Auth as verifySession
    participant RL as checkRateLimit
    participant G as gemini client
    participant MD as Metadata server
    participant V as Vertex AI
    App->>API: POST /analyze with Bearer session JWT
    API->>Auth: verify HS256 JWT with JWT_SECRET
    Auth-->>API: userId from sub
    API->>RL: key rate:text:userId
    RL-->>API: allowed, or 429 when the limit is reached
    API->>API: parse JSON, validate sizes, build analysis prompt
    API->>G: generateContent(model, body)
    G->>MD: project ID and access token, cached in memory
    MD-->>G: values
    G->>V: POST publishers/google/models/model:generateContent
    V-->>G: Gemini JSON
    G-->>API: response
    API-->>App: snake_case analysis JSON
```

Caption: an authenticated text analysis request, from session check and quota check through the Vertex AI call made with the runtime service account.

The text, video and chat routes follow the same order: `verifySession(Authorization)` -> `checkRateLimit` -> parse JSON -> size validation (per-field caps in [input size limits](input-limits.md)) -> prompt build -> `gemini.generateContent` -> response shaping. The video route also checks that the bucket is configured and that the object belongs to the caller before it calls Gemini. `checkRateLimit` runs before the body is parsed, so a request that is later rejected with 400 or fails at Gemini has already used a slot. The upload initiation route authenticates but has no quota check, and the `GET .../rate-limit` routes only verify the caller and read the counter.

There is no shared auth middleware; each route calls `verifySession` itself. The body caps are path-scoped and app-wide: a 2 MiB `bodyLimit` on `/analyze/*` (which includes `/analyze/video`) and `/chat/*` returns 413, and a 16 KiB `bodyLimit` on `/auth/*` returns 413 because those routes are unauthenticated. Bun's server-level `maxRequestBodySize` (4 MiB, twice the 2 MiB cap) covers every other route, including `/upload`.

## Endpoints

| Route | File | Notes |
|---|---|---|
| `GET /` | `src/index.ts` | health payload (`name`, `version`, `status`, `runtime: "Cloud Run"`) |
| `POST /auth/validate` | `routes/auth.ts` | Google ID token -> access JWT (7d) + refresh JWT (30d) |
| `POST /auth/refresh` | `routes/auth.ts` | refresh JWT -> new access JWT + refresh JWT with the same `auth_time`; refused (401) once `now` reaches `auth_time` + `MAX_SESSION_DAYS` |
| `POST /analyze`, `GET /analyze/rate-limit` | `routes/analyze.ts` | transcript analysis; limits: transcript 100,000 chars, 20 techniques, 100 pauses; temperature 0.4, 8192 output tokens, JSON mime type |
| `POST /analyze/video`, `GET /analyze/video/rate-limit` | `routes/analyze-video.ts` | see [video pipeline](video-analysis-pipeline.md) |
| `POST /upload/initiate/gcs` | `routes/upload.ts` | starts a Cloud Storage resumable upload; returns 503 when `VIDEO_BUCKET` is unset; no quota check; see [video pipeline](video-analysis-pipeline.md) |
| `POST /chat`, `GET /chat/rate-limit` | `routes/chat.ts` | coaching chat; max 50 messages, 100,000-char transcript; temperature 0.7, 2048 output tokens; the system prompt goes in `systemInstruction` |

Responses use snake_case (`overall_summary`, `technique_evaluations`, `model_used`, `usage`); the Swift decoders in `AnalysisService`/`VideoAnalysisService` map these via `CodingKeys` (see [lesson workflow](../app/lesson-workflow.md)). Gemini failures return 502 with only `{error, status}` - `describeGeminiError` deliberately logs enum-style status/reason fields, never `error.message` or the body, because those can echo transcript text. The same redaction rule covers the other log paths in `src/gemini-error.ts`: `logUnusableGeminiResponse` logs candidate counts and `finishReason`/`blockReason` enums for replies with no usable text, `readGeminiJson` logs only the parse-error name and reply length when a 200 envelope is not JSON, and `logUnparseableGeminiText` does the same for an unparseable candidate. `tests/gemini-logging.test.ts` (`unusable Gemini replies are logged without their content`) injects a marker string into each kind of bad reply and asserts it never reaches `console.error`; keep that test passing when adding a log line.

## Authentication (`routes/auth.ts`)

- `/auth/validate` verifies the Google ID token with `jose` against Google's JWKS, with issuer `https://accounts.google.com` or `accounts.google.com` and **audience = `GOOGLE_CLIENT_ID`**. A token that fails verification returns 401 `Invalid token`. A verified token must then have `hd === ALLOWED_DOMAIN`, an email whose domain equals `ALLOWED_DOMAIN`, and `email_verified` set. Domain and verification-flag failures return 403 (defense in depth), and the domain-rejection logs record only the domain, not the email.
- Tokens are HS256 JWTs signed with `JWT_SECRET` (`issueTokens`), and both carry `sub` = Google `sub`. The access token has `token_type: 'access'`, `auth_time`, and expires after 7 days; `/auth/validate` also embeds the `user` object in it. The refresh token has `token_type: 'refresh'`, `auth_time` (the time of the last Google sign-in) and a 30-day lifetime. Neither outlives the session: each expiry is the earlier of its normal lifetime and `auth_time + MAX_SESSION_DAYS`, so a refresh near the cap yields an access token that ends at the cap.
- `verifySession` accepts only `token_type: 'access'` with a non-empty `sub`, so a refresh token is rejected on every protected route. If an `auth_time` claim is present it must be a number, and the session it names must not have ended. It returns `{valid, userId}` from `payload.sub`; every failure except a missing header returns the same generic `Invalid or expired token`.
- Legacy tokens: `tokenTypeOf` treats an untyped token as an access token only when its lifetime (`exp - iat`) is 7 days or less, which keeps pre-`token_type` access tokens working until they expire. Untyped refresh tokens (30-day lifetime) are rejected. Remove this fallback once those tokens have expired.
- `/auth/refresh` does not re-check the domain or hit a database. It requires a `token_type: 'refresh'` token with `sub` and a numeric `auth_time`, then refuses (401 "Session expired, sign in again") once `now` reaches `auth_time + MAX_SESSION_DAYS`. Because `auth_time` is carried forward unchanged, refreshes cannot extend a session past the cap without a new Google sign-in, which re-checks the domain. The service is stateless, so the old refresh token stays valid until its own expiry; there is no denylist. The response is `access_token`, `refresh_token` and `expires_in`, with no `user` field (the Swift `AuthResponse` in `AuthService.swift` declares `user` as required - see [auth and config](../app/auth-and-config.md)).

## Startup validation (`src/index.ts`)

`src/index.ts` is the source of truth for these checks. They run when the module is imported, in the order below, and any failure throws so the process does not start:

1. **`JWT_SECRET` must be at least 32 characters** (`MIN_JWT_SECRET_LENGTH`). Both token types are signed with this value.
2. **`MAX_SESSION_DAYS` must be a whole number of days, 1 or more.** A non-numeric value would make the session-cap comparison always false, so refresh would never force a new Google sign-in.
3. **`GOOGLE_CLIENT_ID` must be set.** Without it `jose` skips the audience check and `/auth/validate` would accept Google ID tokens issued to any OAuth client.

Coverage: `tests/index.test.ts` spawns a subprocess to check the `GOOGLE_CLIENT_ID` refusal, and `tests/auth.test.ts` does the same for the `MAX_SESSION_DAYS` refusal. No test pins the `JWT_SECRET` length check directly. `tests/test-env.ts` replaces a short `JWT_SECRET` with a 32+ character test value, so in-process test imports pass the check.

## Rate limiting (`src/index.ts`)

The comment block above `rateLimitStore` in `src/index.ts` is the source of truth for the design, and the in-memory limiter is intentional. `rateLimitStore` is an in-process `Map` keyed `rate:text|video|chat:<userId>`, with a fixed one-hour window and per-user defaults of 20 / 5 / 50 set by `RATE_LIMIT_PER_HOUR`, `VIDEO_RATE_LIMIT_PER_HOUR` and `CHAT_RATE_LIMIT_PER_HOUR`.

- `checkRateLimit` increments the counter only when a request is allowed. A blocked request returns 429 without incrementing, and the window resets once `resetTime` has passed.
- Because the check happens before body validation and the Gemini call, a request that then fails validation or Gemini still uses a slot.
- State resets on container restart and is not shared across instances. The comment records this as acceptable for a low-traffic, domain-restricted internal tool.
- The comment calls the limiter "courtesy throttling", not abuse protection. Its stated real protections are auth, Gemini API quotas and Cloud Run limits. The comment refers to an "auth middleware", but in the code auth is the per-route `verifySession` call described above.
- The stated migration path, if scaling requires it, is Cloud Memorystore (Redis). Read the comment block before changing the limiter.
- Tests share this store, which is why `tests/test-env.ts` sets `VIDEO_RATE_LIMIT_PER_HOUR=1000`.

Clients read quota state from the `GET .../rate-limit` endpoints (`getRateLimitStatus`). These calls read the window without consuming quota.

**Stale README claim:** `CloudRunBackend/README.md` says rate-limited responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers. No file under `CloudRunBackend/src` sets these headers, so do not rely on them or add clients that parse them. The README's project-structure list is also incomplete (it omits `gcp-auth.ts`, `gemini-client.ts` and `video-storage.ts`); this page's file references are the current ones.

## Gemini client (`gemini-client.ts`, `gcp-auth.ts`)

The Gemini Developer API (AI Studio, API-key) path was removed in #57 and must not be reintroduced. The `gemini-client.ts` header also records that this path was retired in October 2026. There is now a single backend: Vertex AI, authenticated as the service's runtime service account.

`createGeminiClient({vertexLocation, auth, fetch?})` returns `generateContent(model, body)`, which posts to `https://<vertexHost(location)>/v1/projects/<project>/locations/<location>/publishers/google/models/<model>:generateContent` with a bearer token. `vertexHost`: `global` -> `aiplatform.googleapis.com`; `us`/`eu` -> `aiplatform.<loc>.rep.googleapis.com` (keeps ML processing in that jurisdiction; the global endpoint does not); otherwise `<loc>-aiplatform.googleapis.com`.

`createMetadataAuth` reads the project ID and service-account access token from the Cloud Run metadata server, so no project identifier lives in source. The project ID is cached after the first read. The access token is cached and refreshed 60 s before expiry. `src/index.ts` creates one shared client, `gemini`, used by the text, chat and video routes, and `videoStorage`, which uses the same auth object for Cloud Storage. Vertex records each `generateContent` call in Cloud Monitoring; the operator-run [Vertex AI usage report](../operations/vertex-usage-report.md) reads those project-wide totals per model, without any per-request data.

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | required, >= 32 chars | startup throws otherwise (see [startup validation](#startup-validation-srcindexts)) |
| `GOOGLE_CLIENT_ID` | required | startup throws otherwise (without it `jose` would skip the audience check) |
| `MAX_SESSION_DAYS` | `30` | days after the last Google sign-in that `/auth/refresh` keeps issuing tokens; startup throws unless it is a whole number >= 1 (a non-numeric value would disable the cap). README and `docs/DEPLOYMENT.md` describe the same setting |
| `ALLOWED_DOMAIN` | `psd401.net` | server-side domain lock |
| `RATE_LIMIT_PER_HOUR`, `VIDEO_RATE_LIMIT_PER_HOUR`, `CHAT_RATE_LIMIT_PER_HOUR` | `20`, `5`, `50` | per-user hourly limits for text analysis, video and chat (see Rate limiting above) |
| `VERTEX_LOCATION` | `global` | Vertex location; see `vertexHost` above. This is the backend fallback only: `scripts/setup.sh` prompts with `us` and sets the value on the deployed service ([deployment and release](../operations/deployment-and-release.md#district-bootstrap-scripts)) |
| `GEMINI_TEXT_MODEL`, `GEMINI_VIDEO_MODEL` | `gemini-3.8-flash` | model ids |
| `VIDEO_BUCKET` | unset | when empty `videoStorage` is `null` and Cloud Storage routes return 503 |
| `PORT` | `8080` | server port |

`src/index.ts` also installs permissive CORS (documented as intentional: native client only), `X-Content-Type-Options`/`X-Frame-Options` headers, a generic 500 handler and a JSON 404 that echoes the path.

## Change recipes

- **Add a protected endpoint:** create `routes/<name>.ts` exporting a `Hono` router, call `verifySession` first, pick or add a rate-limit key prefix, validate input sizes, build prompts via `shared/prompts`, mount with `app.route(...)` in `src/index.ts`, and add a client call in the Swift service. Add tests next to `tests/video-routes.test.ts` style (fake `globalThis.fetch` standing in for metadata server, Storage and Vertex).
- **Change a request/response field:** update the route, the prompt/JSON schema in [shared prompts](shared-prompts.md) if the model output changes, and the Swift `Codable` models. No second backend needs mirroring; the former worker is no longer maintained ([Cloudflare Worker (removed)](cloudflare-worker.md)).
- **Change token shape, lifetime or session rules:** change `issueTokens`/`tokenTypeOf` and `verifySession` together, keep the access/refresh type separation, and update `tests/auth.test.ts` (it pins these rules). The Swift `AuthResponse`/`SessionToken` must match the response shape ([auth and config](../app/auth-and-config.md)).
- **Add or change a startup check:** edit the checks in `src/index.ts`, then add a subprocess test like the existing ones in `tests/index.test.ts` or `tests/auth.test.ts`.
- **Add an env var:** extend `Env` and the `env` object in `src/index.ts`; if tests import `src/index.ts`, set it in `tests/test-env.ts` (module is evaluated once per `bun test` run).

## Validation

- Narrow: `cd CloudRunBackend && bun test` (tests: `auth.test.ts` session-token rules, the access-token session cap, the refresh cap and the `MAX_SESSION_DAYS` startup check; `index.test.ts` HTTP surface, rate limiter and the `GOOGLE_CLIENT_ID` startup check, spawned in a subprocess; `gemini-client.test.ts` Vertex endpoint URL and metadata auth; `gemini-logging.test.ts` log redaction for bad Gemini replies; `input-limits.test.ts` field caps and the 413 body caps on `/auth`, `/analyze` and `/chat`; `prompt-builder.test.ts` prompt escaping; `video-routes.test.ts`, `video-storage.test.ts`).
- Log-output change (any new `console.error` that touches a Gemini reply): `cd CloudRunBackend && bun test tests/gemini-logging.test.ts`.
- Auth-only focused check: `cd CloudRunBackend && bun test tests/auth.test.ts`. Its behavior matrix: `describe('verifySession')` covers access acceptance, refresh and untyped rejection, unknown `token_type`, and the 7-day untyped fallback; `describe('POST /auth/refresh')` covers the pair issuance with unchanged `auth_time`, the session-cap 401, and rejection of access, untyped, subject-less and foreign-secret tokens; `describe('session cap on access tokens')` covers access tokens that end at the cap and the rejection of an access token whose session has ended; `describe('MAX_SESSION_DAYS startup validation')` spawns a subprocess to check the non-numeric refusal.
- Conditional: `bun run build` (`bun build src/index.ts --outdir=dist --target=bun`) when imports of `../../../shared` or packaging change; CI runs the org gate per backend dir (see [build, test and CI](../operations/build-test-ci.md)).
- Do not hand-edit `dist/`; there is no committed build output.
