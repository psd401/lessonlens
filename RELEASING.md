# Releasing LessonLens

Releases are built, signed, notarized and packaged with the `psd-sign` skill,
then published as a GitHub Release. PSD IT's AutoPkg recipe picks up
`/releases/latest` and deploys it through Jamf.

## Fixed values

- **pkg identifier:** `net.psd401.lessonlens` (keep it; the installed-version
  check and the Mac's receipt key on it)
- **Tag / version:** `v<MARKETING_VERSION>`, digits and dots only
- **Asset:** one `.pkg`, no drafts or prereleases

## Before archiving

1. `LessonLens/Config/Local.xcconfig` must exist on the build Mac (git-ignored;
   `scripts/configure-app.sh` writes it). The district config is baked into
   the app's Info.plist at build time, so no Jamf configuration profile is
   needed. `psd-sign` runs `scripts/check-app-config.sh` on the archived app
   and stops if a value is empty.
2. Bump `MARKETING_VERSION` for the LessonLens target (Debug and Release) in a
   merged PR. The build must be of `origin/main`.
3. At release, update `docs/help/help-steps.js` (`appVersion`, `updated`,
   anything the release changed) and `docs/history/history.js`.

## Signing and the app sandbox

- Release builds use `LessonLens/Resources/LessonLens-Release.entitlements`
  with the hardened runtime. `LessonLens/expected-entitlements.txt` lists what
  the signed app must carry; `psd-sign` checks it.
- **Release is not sandboxed, on purpose.** Every release through v1.1.1 was
  shipped with no entitlements at all (an older signing step removed them), so
  teachers' data lives outside the sandbox container, in
  `~/Library/Application Support/com.peninsula.lessonlens/`: the
  `LessonLens.store` database and the `Recordings` folder.
  A sandboxed release would look in `~/Library/Containers/…` instead and the
  existing sessions would appear to vanish. Adopting the sandbox needs a
  container-migration plan and testing on a copy of real data first.
- **Store location.** Through v1.2.0 the database was SwiftData's generic
  `~/Library/Application Support/default.store`. Later releases move it into
  `com.peninsula.lessonlens/LessonLens.store` on first launch (see
  `PersistentStore` in `LessonLensApp.swift`), but only if the store's
  metadata lists LessonLens entities; a `default.store` that is another
  app's, or can't be read, is never touched. If the move fails, the app opens
  `default.store` in place and tries the move again next launch. If the store
  in the app folder can't be opened, the app renames it to
  `LessonLens-backup-<timestamp>.store`, starts empty, and tells the teacher.
  While a LessonLens `default.store` is still present but unused, the teacher
  is told on every launch. A `default.store` that can't be read gets a
  notice on every launch, but only if the Recordings folder shows LessonLens
  was used, since it may be another app's. If even the backup rename fails, the
  app stops instead of running on a temporary store. Nothing is ever deleted. Reinstalling v1.2.0 after that move shows an empty
  library, but the data is still in the new location.
- Debug builds keep the sandboxed `LessonLens.entitlements`, but an unsigned
  build (`CODE_SIGNING_ALLOWED=NO`) runs unsandboxed and uses the real
  Application Support folder. Unit test runs use an in-memory store.

## Released

- **v1.3.1** — 2026-11-30, built from `4dd7a8c` (main). Links in coaching
  chat replies and growth-pattern insights render as plain text (#126), so
  model-written text can't open an outside URL or another app with one
  click. Ships after server v1.4.7 (revision `lessonlens-api-00022-dtf`,
  same day), which needs no app change. Archive already Developer ID with
  the hardened runtime, so not re-signed; entitlements exactly
  `com.apple.security.device.audio-input` (matches
  `expected-entitlements.txt`), unsandboxed on purpose. Config check passed;
  app and pkg notarized (Accepted) and stapled; `releases/latest` resolves
  to v1.3.1. Not checked by hand in the signed app.
- **v1.3.0** — 2026-10-23, built from `9a8b19a` (main, after the 2026-10-23
  history rewrite). Data safety: the store is set aside instead of deleted and
  moves into `com.peninsula.lessonlens/LessonLens.store` on first launch;
  deleting a session removes its media, and Settings > General > Remove Unused
  Files clears leftovers; failed saves are reported and failed deletes or
  renames roll back; no sessions stuck at "Recording". New rating labels
  (Emerging, Developing, Established, Refining, Extending), shipped after
  server v1.4.6 so the prompt uses the same scale. Whisper model unloads after
  5 idle minutes. Hardened runtime with only
  `com.apple.security.device.audio-input` (matches
  `expected-entitlements.txt`), unsandboxed on purpose; no re-sign needed.
  Config check passed; app and pkg notarized (Accepted) and stapled;
  `releases/latest` resolves to v1.3.0. Store move tested on a copy of a real
  library (21 sessions). Not yet confirmed on the fleet: live microphone
  recording on the signed build.
- **v1.2.0** — 2026-09-28, built from `3938e81` (main). Video analysis on
  Vertex AI through a temporary Cloud Storage bucket with 720p compression and
  a transcript fallback; analysis saved before the transcript finishes;
  90-minute recordings and 10 GB video imports; coaching chat freeze fix,
  Markdown replies, dark-mode fixes; copy-based re-analysis; stale-status
  reset at launch. First release signed with entitlements intact:
  hardened runtime with only `com.apple.security.device.audio-input`
  (matches `expected-entitlements.txt`), unsandboxed on purpose. Config check
  passed; app and pkg notarized (Accepted) and stapled; `releases/latest`
  resolves to v1.2.0. Not yet confirmed on the fleet: live microphone
  recording.
- **v1.1.1** — last release before this file. Shipped with no entitlements
  (see above); the microphone entitlement was also missing, so live
  recording under the hardened runtime may not have worked.
