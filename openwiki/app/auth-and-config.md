---
type: Subsystem
title: Authentication, sessions and district configuration
description: How the macOS app signs teachers in (Google OAuth with PKCE in ASWebAuthenticationSession, backend token exchange, Keychain session and refresh) and how per-district build settings flow from the git-ignored Local.xcconfig through Shared.xcconfig and Info.plist LL* keys into AppConfiguration.load().
tags: [auth, oauth, pkce, keychain, xcconfig, configuration, domain-lock]
openwiki:
  roles: [architecture, integration, operations]
  change_kinds: [auth, config, security]
  source_paths:
    - LessonLens/LessonLens/Features/Authentication/AuthService.swift
    - LessonLens/LessonLens/Features/Authentication/LoginView.swift
    - LessonLens/LessonLens/Core/Services/KeychainService.swift
    - LessonLens/LessonLens/App/AppState.swift
    - LessonLens/LessonLens/App/ServiceContainer.swift
    - LessonLens/LessonLens/Resources/Info.plist
    - LessonLens/Config/Shared.xcconfig
    - LessonLens/Config/Local.example.xcconfig
    - LessonLens/LessonLens.xcodeproj/project.pbxproj
    - CloudRunBackend/src/routes/auth.ts
    - CloudRunBackend/tests/auth.test.ts
    - scripts/configure-app.sh
    - scripts/check-app-config.sh
  symbols: [AuthService.signIn, AuthService.getValidSession, AuthService.refreshSession, AuthService.performGoogleSignIn, SessionToken, KeychainService, KeychainKeys, AppConfiguration.load, AppState.loadAuthState, AuthError, verifySession]
  invariants:
    - Domain restriction is enforced in the app (hd hint) and, authoritatively, on the backend.
    - No infrastructure identifier (backend host, OAuth client, Apple team) may be committed; they come from the git-ignored Local.xcconfig.
    - Session tokens live only in the Keychain with kSecAttrAccessibleWhenUnlockedThisDeviceOnly.
  validation_commands:
    - bash scripts/check-app-config.sh /path/to/LessonLens.app
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T08:10:37.721Z
sources:
  - id: openwiki-source-ea70eb6c045047448e446296
    resource: repo://.gitignore
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-a554f64fb1647626a1a446c1
    resource: repo://CloudRunBackend/src/index.ts
  - id: openwiki-source-685781d12d1cade200eef27a
    resource: repo://CloudRunBackend/src/routes/auth.ts
  - id: openwiki-source-e019ebd836e0a5533f2beb8e
    resource: repo://CloudRunBackend/tests/auth.test.ts
  - id: openwiki-source-cbbd32a59e5e6c9b25c71885
    resource: repo://CloudRunBackend/tests/index.test.ts
  - id: openwiki-source-ed4b8217a96a62ba1aa9fe85
    resource: repo://LessonLens/Config/Local.example.xcconfig
  - id: openwiki-source-eb4fcaf4d35ddd88be1711f3
    resource: repo://LessonLens/Config/Shared.xcconfig
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-514c3f5076439762bac03155
    resource: repo://LessonLens/LessonLens/App/AppState.swift
  - id: openwiki-source-ccfe048b537c7546adf6caa8
    resource: repo://LessonLens/LessonLens/App/ServiceContainer.swift
  - id: openwiki-source-7145ca8b3caf4fa155ebaeb8
    resource: repo://LessonLens/LessonLens/Core/Services/KeychainService.swift
  - id: openwiki-source-76b7e1e83acb393b18600817
    resource: repo://LessonLens/LessonLens/Features/Analysis/AnalysisService.swift
  - id: openwiki-source-768c305cf10d1e7bf119a54c
    resource: repo://LessonLens/LessonLens/Features/Authentication/AuthService.swift
  - id: openwiki-source-ede339a7b3b49d2f7e0da74e
    resource: repo://LessonLens/LessonLens/Features/Authentication/LoginView.swift
  - id: openwiki-source-0d1dde4ca6c8b7a43823fca9
    resource: repo://LessonLens/LessonLens/Features/Chat/ChatPanelView.swift
  - id: openwiki-source-fff11b7beb03c0dbfeb74159
    resource: repo://LessonLens/LessonLens/Features/Chat/ChatService.swift
  - id: openwiki-source-8cc3c686893545d2a427f0d2
    resource: repo://LessonLens/LessonLens/Features/Export/PDF/PDFPageView.swift
  - id: openwiki-source-35b931922426bb9666739ed8
    resource: repo://LessonLens/LessonLens/Features/Legal/TermsAndPrivacyView.swift
  - id: openwiki-source-eb5e472ac00cdf98f93e270d
    resource: repo://LessonLens/LessonLens/Features/Recording/RecordingDetailView.swift
  - id: openwiki-source-76a285fb541eb8d7547ecc88
    resource: repo://LessonLens/LessonLens/Features/Settings/SettingsView.swift
  - id: openwiki-source-dbbbcbbd0da072da8b621e30
    resource: repo://LessonLens/LessonLens/Resources/Info.plist
  - id: openwiki-source-8e71275e2a8c5f4dfc9698f8
    resource: repo://scripts/check-app-config.sh
  - id: openwiki-source-67119d4a7ccfe8db46edc4bd
    resource: repo://scripts/configure-app.sh
  - id: openwiki-source-0f774cc16a94f41d957cf9e7
    resource: repo://scripts/package.sh
  - id: openwiki-source-f316b2ce8fd90722feb564a8
    resource: repo://scripts/sign-and-package.sh
generated: { by: "openwiki/0.9.0", at: "2026-12-14T08:10:37.721Z" }
---

# Authentication, sessions and district configuration

This page covers two linked concerns of the macOS app: how a teacher signs in with Google and keeps a session, and how district-specific build settings reach the running app. The app-side auth code lives in `Features/Authentication/AuthService.swift`; the token rules it depends on are enforced by the backend in `CloudRunBackend/src/routes/auth.ts`. Overall app structure is in [App overview](overview.md), and the backend service is described in [Cloud Run API](../backend/cloud-run-api.md).

## Sign-in flow

```mermaid
sequenceDiagram
    participant App as AuthService (macOS)
    participant G as Google OAuth
    participant API as Cloud Run /auth
    participant KC as Keychain
    App->>App: PKCE verifier + S256 challenge
    App->>G: ASWebAuthenticationSession (scope openid email profile, hd=allowedDomain)
    G-->>App: redirect com.googleusercontent.apps.<prefix>:/oauth2callback?code
    App->>G: POST oauth2.googleapis.com/token (code + code_verifier)
    G-->>App: id_token
    App->>API: POST /auth/validate {id_token}
    API-->>App: access_token, refresh_token, expires_in, user
    App->>KC: store SessionToken JSON
```

Client side (`AuthService.performGoogleSignIn`):

- Sign-in refuses to start when `googleClientID` is empty and throws `AuthError.missingClientID`.
- It generates a 32-byte PKCE verifier and an S256 challenge, then opens the Google authorization URL in `ASWebAuthenticationSession` with scope `openid email profile`.
- The redirect scheme is `com.googleusercontent.apps.` plus the client-ID prefix. This is the same value as the `CFBundleURLSchemes` entry in `Info.plist`, which is what lets the browser callback return to the app.
- `hd` is sent only as a UX hint so Google pre-selects the district account. It is not a security control.
- A user-dismissed session maps to `AuthError.cancelled`. Any other browser error maps to `AuthError.unknown`.
- The authorization code is exchanged at `oauth2.googleapis.com/token` with the PKCE verifier. Only the Google `id_token` is kept; the Google access token is not used.

Server side (`CloudRunBackend/src/routes/auth.ts`, `POST /auth/validate`):

- The ID token is verified against Google's JWKS with the issuer set to Google's accounts hosts and `audience` set to `GOOGLE_CLIENT_ID`. A failed verification returns 401.
- The backend then requires `hd` to equal `ALLOWED_DOMAIN`, requires the email's domain to match as well, and requires `email_verified`. A domain failure returns 403 with "Only @<domain> accounts are allowed". This server check is the real domain lock.
- The app maps a 403 to `AuthError.invalidDomain` and a 401 to `AuthError.tokenExpired`. Other statuses become `AuthError.unknown`.

On success the app builds a `SessionToken` (`accessToken`, `refreshToken`, `expiresAt` computed from `expires_in`, `user`), encodes it as JSON, and stores it in the Keychain. The Keychain write result is discarded (`_ = keychain.store(...)`), so a failed write still returns a signed-in session to the caller.

## Session lifecycle and token use

Token shape and lifetime are set by the backend. `issueTokens` signs both tokens with HS256 using `JWT_SECRET`:

- Access token: `token_type: 'access'`, 7-day lifetime, `sub` set to the Google subject, and an `auth_time` claim. `/auth/validate` also returns the `user` object.
- Refresh token: `token_type: 'refresh'`, 30-day lifetime, `sub`, and an `auth_time` claim recording the last Google sign-in.
- Both tokens expire at the earlier of their normal lifetime and `auth_time + MAX_SESSION_DAYS`. A refresh close to the cap therefore yields an access token that ends at the cap, not a full 7-day token.

`/auth/refresh` accepts only a typed refresh token with `sub` and `auth_time`. It rejects a refresh once `now` reaches the session end, `auth_time + MAX_SESSION_DAYS`, so a chain of refreshes cannot extend a session past that cap without a new Google sign-in. Each refresh carries `auth_time` forward unchanged. The service is stateless, so an old refresh token stays valid until it expires; there is no server-side revocation list.

`AuthService.getValidSession(updating:)` is the app's recovery path. It tries three steps in order:

1. Return the stored session if `getCurrentSession()` finds one whose `expiresAt` is in the future.
2. Otherwise, if a raw stored session has a refresh token, call `refreshSession`, which posts to `/auth/refresh` and stores the result. Any error here is swallowed.
3. Otherwise run the full interactive `signIn()`.

On steps 2 and 3 it also sets `isAuthenticated` and `currentUser` on the passed `AppState` so the UI stays in step with the Keychain.

> **Known refresh gap.** The backend's `/auth/refresh` response carries `access_token`, `refresh_token` and `expires_in` but no `user`, while the app's private `AuthResponse` decodes a non-optional `user`. The refresh response therefore fails to decode, the error is swallowed in step 2, and the app falls through to interactive sign-in. The backend's own comment says the app has never refreshed successfully. Treat silent refresh as non-functional until this is fixed on one side; confirm against a live backend before changing either side.

Who calls this path:

- `RecordingDetailView` (analysis, twice) and `ChatPanelView` call `getValidSession(updating:)` and pass `session.accessToken` into `AnalysisService`, `VideoAnalysisService` and `ChatService`. Those services send it as `Authorization: Bearer ...` to `/analyze`, the video analysis route, and chat.
- A `AuthError.cancelled` from these callers is treated as a silent revert rather than an error. See [lesson workflow](lesson-workflow.md).
- `AuthService.refreshSessionIfNeeded()` (refresh when under an hour remains) has no callers in the app today.

Backend token checks: `verifySession` (used by the analyze, video, chat and upload routes) accepts only tokens typed `access` with a non-empty `sub`. A refresh token presented as a bearer token is rejected. Untyped tokens are accepted only if they are access-length (7 days or less) for the transition period; untyped 30-day refresh tokens are never accepted. A present `auth_time` must be a number and the session must still be inside `MAX_SESSION_DAYS`, so an access token whose session has passed the cap is rejected even if its own `exp` is later. A typed access token without `auth_time` is still accepted.

### Storage and sign-out

- `KeychainService` stores generic-password items under the service name `com.peninsula.lessonlens` with `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`. The session item key is `com.peninsula.lessonlens.session` (`KeychainKeys.sessionToken`).
- The refresh token is stored inside the encoded `SessionToken`, not under a separate key. `KeychainKeys.refreshToken` is referenced only by `AuthService.signOut()` and is never written.
- `AppState.loadAuthState()` marks the user authenticated only while `expiresAt` is in the future. An expired session stays in the Keychain on purpose, so `getValidSession` can still attempt a refresh.
- The app's sign-out paths (`ContentView` and `SettingsView`) call `AppState.signOut()`, which deletes the session item and clears the in-memory auth state. `AuthService.signOut()` has no callers.

## District configuration

Per-district values are never in source. They live only in the git-ignored `LessonLens/Config/Local.xcconfig`; this page names the keys and the flow, not their values. The chain is:

```mermaid
flowchart LR
    A["Local.xcconfig (git-ignored)"] --> B["Shared.xcconfig (#include?)"]
    B --> C["Info.plist LL* keys and URL scheme"]
    C --> D["AppConfiguration.load()"]
    D --> E["AuthService and other services"]
```

1. `LessonLens/Config/Local.xcconfig` holds the district values. It is git-ignored and is written by `scripts/configure-app.sh`. The template is `Local.example.xcconfig`, which must be copied if the script is not used.
2. `Shared.xcconfig` declares the `LL_*` defaults and then `#include? "Local.xcconfig"`, so values in `Local.xcconfig` override the defaults. The project's build configurations use `Shared.xcconfig` as their base configuration. The shipped defaults are `LL_BUNDLE_ID = com.example.lessonlens` and empty values for the other keys.
3. `Info.plist` maps the values to `LLBackendHost` (`$(LL_BACKEND_HOST)`), `LLAllowedDomain` (`$(LL_ALLOWED_DOMAIN)`), `LLGoogleClientIDPrefix` (`$(LL_GOOGLE_CLIENT_ID_PREFIX)`), and the `com.googleusercontent.apps.$(LL_GOOGLE_CLIENT_ID_PREFIX)` URL scheme. The bundle identifier comes from `PRODUCT_BUNDLE_IDENTIFIER`, which `project.pbxproj` sets to `$(LL_BUNDLE_ID)` (and `$(LL_BUNDLE_ID).tests` for tests). Signing uses `LL_DEVELOPMENT_TEAM` through `DEVELOPMENT_TEAM`.
4. `AppConfiguration.load()` reads the three `LL*` keys at startup through `ServiceContainer`. A missing or empty host becomes `backend-not-configured.invalid`. The OAuth client ID is rebuilt as `<prefix>.apps.googleusercontent.com`, and an empty prefix produces an empty client ID, which is what makes sign-in fail.

| xcconfig key | Meaning |
|---|---|
| `LL_BUNDLE_ID` | bundle id (tests use `$(LL_BUNDLE_ID).tests`) |
| `LL_DEVELOPMENT_TEAM` | Apple team id for signing |
| `LL_BACKEND_HOST` | hostname only, no `https://` (xcconfig treats `//` as a comment) |
| `LL_GOOGLE_CLIENT_ID_PREFIX` | OAuth client id without `.apps.googleusercontent.com` |
| `LL_ALLOWED_DOMAIN` | must equal backend `ALLOWED_DOMAIN` |

`configure-app.sh` prompts for these values, derives the host (stripping the scheme and path) and the client-ID prefix, and writes `Local.xcconfig`. It asks before overwriting an existing file. Its optional branding step replaces the district name in `LoginView.swift` only. The same name also appears in `SettingsView.swift`, `TermsAndPrivacyView.swift`, `PDFPageView.swift`, `TeachingFramework.swift`, and the copyright lines in `Info.plist` and `project.pbxproj`; the script does not rewrite those.

### Missing Local.xcconfig

A checkout without `Local.xcconfig` still builds, because the shipped defaults are empty placeholders. It cannot sign in: `AuthService` throws `AuthError.missingClientID`, and that error's description reads "Google Client ID not configured. Set LL_GOOGLE_CLIENT_ID_PREFIX in LessonLens/Config/Local.xcconfig." The login view's domain line reads "Sign in with your @ account" with the domain empty, and the backend host falls back to `backend-not-configured.invalid`. Every checkout and every release build therefore needs its own copy of the file, since it is git-ignored and never shared through git.

Release packaging is blocked. `scripts/check-app-config.sh <app>` reads the built app's `Info.plist` and fails if `LLBackendHost`, `LLGoogleClientIDPrefix` or `LLAllowedDomain` is empty, or if `CFBundleIdentifier` is still `com.example.lessonlens`. It skips apps that have no `LLBackendHost` key at all, which means it does not catch builds made before the xcconfig change. `scripts/sign-and-package.sh` and `scripts/package.sh` run it before packaging. The `psd-sign` release path archives with `xcodebuild` directly and does not call these scripts, so run the check manually on the archived app before signing ([deployment and release](../operations/deployment-and-release.md)).

## Backend configuration and startup checks

The backend has its own domain setting: `ALLOWED_DOMAIN` defaults to `psd401.net` in `CloudRunBackend/src/index.ts` when the environment variable is unset. That default must match the app's `LL_ALLOWED_DOMAIN` for the district, so a Cloud Run deployment that omits the variable enforces the default domain rather than failing closed.

`index.ts` also validates critical settings when the module loads, and the process refuses to start otherwise:

- `JWT_SECRET` must be at least 32 characters.
- `GOOGLE_CLIENT_ID` must be non-empty. Without it the audience check would be skipped, so `/auth/validate` would accept Google ID tokens issued to any OAuth client.
- `MAX_SESSION_DAYS` must be a whole number of 1 or more. It defaults to 30. A non-numeric value would make the session-cap comparison always false, so refresh would never force a new Google sign-in.

`tests/auth.test.ts` checks the `MAX_SESSION_DAYS` refusal in a subprocess, and `tests/index.test.ts` also spawns a subprocess for a startup refusal.

## Rules: no hardcoded identifiers, no dev bypass

- Infrastructure identifiers (backend URL or project number, OAuth client ID, Apple Team ID) must not be written into source, `Info.plist`, or `project.pbxproj`. They belong in `Local.xcconfig`. The repository is public, and `AGENTS.md` states this as a guardrail.
- Dev auth bypasses are not allowed. The dev auth bypass was removed in March 2026. The auth code path in `AuthService` has no bypass branch, and `AGENTS.md` forbids reintroducing one.
- History: the dev bypass and script identifiers were removed in March 2026. App-source identifiers stayed in place until the September 2026 change that moved them into xcconfig. Earlier versions are in git history, not in the working tree.

## Change guidance

- Never reintroduce dev auth bypasses or hardcode client id, host or team values.
- Adding a configuration value means touching several places: add the `LL_*` key to `Shared.xcconfig` and `Local.example.xcconfig`, add an Info.plist key that references it, read it in `AppConfiguration.load()`, check it in `scripts/check-app-config.sh`, and prompt for it in `scripts/configure-app.sh`.
- Changing token shape or lifetime requires updating `routes/auth.ts` and `AuthService` (`AuthResponse`, `SessionToken`) together. This includes the refresh gap above; any fix should make the refresh response and `AuthResponse` agree on `user`.
- Backend rules are pinned by `CloudRunBackend/tests/auth.test.ts`, which covers type separation, subject presence, the untyped-token transition, the `auth_time` cap on refresh and on `verifySession`, and refresh behavior. `CloudRunBackend/tests/index.test.ts` covers unauthenticated rejection.
- No automated tests cover `AuthService` or the Keychain code in Swift. The app's sign-in must be checked manually after any change to this path. The Swift app is not in CI ([build, test and CI](../operations/build-test-ci.md)).
- For first-time setup, see the [quickstart](../quickstart.md).
