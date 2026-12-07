---
type: Application Feature
title: Persistent store location, migration and recovery
description: How the LessonLens SwiftData store is located in Application Support, how a legacy default.store is moved in, how an unreadable store is set aside instead of deleted, the v1.2.0-and-earlier compatibility gap, and how local runs use CFFIXED_USER_HOME to avoid the installed app's data.
tags: [swiftdata, persistence, data-safety, migration, macos, release-risk, local-development]
openwiki:
  roles: [architecture, domain, testing]
  change_kinds: [persistence, schema, storage, release]
  source_paths:
    - LessonLens/LessonLens/App/LessonLensApp.swift
    - LessonLens/LessonLens/App/AppState.swift
    - LessonLens/LessonLens/Features/Settings/SettingsView.swift
    - LessonLens/LessonLens/Resources/LessonLens.entitlements
    - LessonLens/LessonLens/Resources/LessonLens-Release.entitlements
    - LessonLens/LessonLens.xcodeproj/project.pbxproj
    - LessonLens/expected-entitlements.txt
    - RELEASING.md
    - AGENTS.md
  symbols: [PersistentStore, PersistentStore.openContainer, PersistentStore.setAside, PersistentStore.isLessonLensStore, PersistentStore.hasOtherStore, PersistentStore.launchIssue, StorageError, LessonLensApp.sharedModelContainer]
  test_paths:
    - LessonLens/LessonLensTests/PersistentStoreTests.swift
    - LessonLens/LessonLensTests/MediaCleanupTests.swift
  invariants:
    - Teacher data is never deleted by store recovery; a store that cannot be opened is renamed to a timestamped LessonLens-backup-*.store file in the same folder.
    - default.store is only moved or read as LessonLens data when it is recognised as a LessonLens store (it has Recording and Transcript entities).
    - A legacy store that is still present after launch is reported on every launch until it is resolved.
    - Under XCTest the app uses an in-memory container, so tests never open the teacher's real store.
    - Builds that move default.store make v1.2.0 and earlier unable to see those sessions; the move is a release-risk invariant, not a reversible migration.
  validation_commands:
    - xcodebuild -quiet -project LessonLens/LessonLens.xcodeproj -scheme LessonLens -destination 'platform=macOS' CODE_SIGNING_ALLOWED=NO test -only-testing:LessonLensTests/PersistentStoreTests
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T08:09:23.742Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-981b5b2978aa7fc74e0636de
    resource: repo://LessonLens/expected-entitlements.txt
  - id: openwiki-source-9453ec1150bdb3b2d655ee5b
    resource: repo://LessonLens/LessonLens.xcodeproj/project.pbxproj
  - id: openwiki-source-514c3f5076439762bac03155
    resource: repo://LessonLens/LessonLens/App/AppState.swift
  - id: openwiki-source-ce8b802c681005a324285eba
    resource: repo://LessonLens/LessonLens/App/LessonLensApp.swift
  - id: openwiki-source-35b931922426bb9666739ed8
    resource: repo://LessonLens/LessonLens/Features/Legal/TermsAndPrivacyView.swift
  - id: openwiki-source-76a285fb541eb8d7547ecc88
    resource: repo://LessonLens/LessonLens/Features/Settings/SettingsView.swift
  - id: openwiki-source-50e5f76413c27d6013f75ec6
    resource: repo://LessonLens/LessonLens/Resources/LessonLens-Release.entitlements
  - id: openwiki-source-b858e46076e2fdba89db310e
    resource: repo://LessonLens/LessonLens/Resources/LessonLens.entitlements
  - id: openwiki-source-24b3b235f3e56d8b14f5ed3e
    resource: repo://LessonLens/LessonLensTests/MediaCleanupTests.swift
  - id: openwiki-source-9ffeec7bf2c766af1e77fc0b
    resource: repo://LessonLens/LessonLensTests/PersistentStoreTests.swift
  - id: openwiki-source-a040dd20ede532da30b5abc0
    resource: repo://RELEASING.md
generated: { by: "openwiki/0.9.0", at: "2026-12-07T08:09:23.742Z" }
---

# Persistent store location, migration and recovery

The SwiftData store holds every teacher's recordings, transcripts, analyses and reflections, and it exists only on that Mac. `PersistentStore` in `LessonLens/LessonLens/App/LessonLensApp.swift` is the only code that decides where the store lives and what happens when it cannot be opened. It moves and renames files, but it never deletes them. The schema itself is listed in [app overview](overview.md); this page covers the file-level behaviour around it.

**Consult this page when** changing a `@Model` schema, the store folder name, the migration path from the older `default.store`, any launch-time storage notice, or the instructions for running a local build next to the installed app.

## Locations

| Item | Path (under `~/Library/Application Support/`) | Source |
|---|---|---|
| Store | `com.peninsula.lessonlens/LessonLens.store` (plus `-shm`, `-wal`) | `PersistentStore.storeURL(in:)`, `folderName`, `storeName` |
| Legacy store | `default.store` (SwiftData's default name, used through v1.2.0) | `PersistentStore.legacyStoreURL(in:)`, `legacyStoreName` |
| Recordings | `com.peninsula.lessonlens/Recordings/` | media paths in `LessonLens/LessonLens/Core/Models/Recording.swift` |
| Set-aside backups | `com.peninsula.lessonlens/LessonLens-backup-yyyyMMdd-HHmmss.store` | `PersistentStore.setAside` |

The app resolves `~/Library/Application Support` through `FileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask)` in `LessonLensApp.sharedModelContainer`. The only build-context branch in that property is the XCTest check, which uses an in-memory container. Whether the app is sandboxed, and therefore where that lookup lands, depends on the signing entitlements described in [Build contexts and sandboxing](#build-contexts-and-sandboxing).

## Opening the store

```mermaid
flowchart TD
    A["PersistentStore.openContainer"] --> B{"LessonLens.store exists?"}
    B -- yes --> E["open LessonLens.store"]
    B -- no --> C{"default.store is a LessonLens store?"}
    C -- no --> E
    C -- yes --> D["move default.store files to LessonLens.store"]
    D -- moved --> E
    D -- move failed --> F{"default.store opens in place?"}
    F -- yes --> R["return it, no issue, move retried next launch"]
    F -- no --> E
    E -- opens --> G{"default.store still a LessonLens store?"}
    E -- fails --> H["setAside to LessonLens-backup-*.store, open empty store"]
    H --> S["issue storeSetAside, legacy check skipped"]
    G -- yes --> L["issue legacyStoreUnreadable"]
    G -- no --> M{"default.store unreadable and Recordings not empty?"}
    M -- yes --> N["issue legacyStoreUnverified"]
    M -- no --> O["no issue"]
```

*Order matters: the legacy move runs before the store is opened, and a failed open is set aside rather than deleted. The legacy notices are decided only after the store opens, and only when no earlier issue was raised.*

- **Move-in is conditional.** `default.store` is moved only when `LessonLens.store` does not exist yet and `isLessonLensStoreFile` confirms the file is LessonLens's. `isLessonLensStore` reads the SQLite metadata (without opening the store) and checks for `Recording` and `Transcript` entities, so another app's `default.store` is left byte-for-byte unchanged.
- **Failed moves roll back.** `moveFiles` moves the main store file, `-shm` and `-wal` in order, and moves already-moved files back if one step fails. If the move fails and the legacy file still opens, the app works from it for that launch and the move is retried next launch; no empty store is created at the new path, because it would stop the retry. If the legacy file cannot be opened either, the code falls through to the normal open path and creates an empty `LessonLens.store`; the legacy file is still present, so `legacyStoreUnreadable` is raised when its metadata still identifies it as LessonLens data.
- **Failed opens are set aside.** If `LessonLens.store` cannot be opened, `setAside` renames the existing store files to `LessonLens-backup-<yyyyMMdd-HHmmss>.store` in the same folder and an empty store is opened at the original path. If the rename throws, or the empty store cannot be opened, `openContainer` throws and `LessonLensApp.sharedModelContainer` calls `fatalError`, so the app never runs on a temporary store that would lose new sessions.

## Launch notices

`openContainer` returns an optional `StorageError` alongside the container. `LessonLensApp` stores it in `PersistentStore.launchIssue`; the main window's `onAppear` clears it and passes it to `AppState.handleError(.storage(issue))`, so it is shown once per launch.

| Case | When it is raised | Teacher-facing meaning |
|---|---|---|
| `storeSetAside(backupName:)` | the current store failed to open and was renamed | sessions were kept in the named backup; the library starts empty |
| `legacyStoreUnreadable` | a LessonLens `default.store` is still present after launch | older sessions exist but are not shown; the file was left in place |
| `legacyStoreUnverified` | `default.store` cannot be read as a store and the `Recordings` folder is non-empty | an older library file was not checked; it was left unchanged |

`legacyStoreUnverified` is only raised when the Recordings folder shows that LessonLens was used on this Mac, because an unreadable file alone may belong to another app. Both legacy cases repeat on every launch until the file is resolved. The copy for each case lives in `StorageError.errorDescription` in `LessonLens/LessonLens/App/AppState.swift`.

## Compatibility gap: v1.2.0 and earlier

This is a release-risk invariant. Through v1.2.0 the database was SwiftData's generic `default.store` in the shared Application Support root. Builds that include the move (the v1.3.0 release and later; `AGENTS.md` dates the change to builds since #44) relocate it to `com.peninsula.lessonlens/LessonLens.store` on first launch. The current code has no reverse step: nothing copies the store back to `default.store`, and nothing in `PersistentStore` writes a `default.store` for the older builds to find.

Consequences to keep in mind when shipping or testing:

- Reinstalling v1.2.0 after the move opens an empty library, because v1.2.0 only looks at `default.store`. The teacher's data is still in `com.peninsula.lessonlens/LessonLens.store`, and newer builds show it again.
- The v1.2.0 build can create a new `default.store` when it launches with no file there. Newer builds treat a `default.store` whose metadata lists `Recording` and `Transcript` as LessonLens data (the `legacyStoreUnreadable` path). This is an inference from the metadata check, not a tested scenario, so verify it before relying on it.
- The move is tested on a copy of a real library (21 sessions in the v1.3.0 release notes), not against an installed v1.2.0 fleet.

Any change that moves, renames, or rewrites the store path must state this gap in the release notes and keep the in-place fallback described above.

## Build contexts and sandboxing

Release and Debug builds use different entitlements, which decides where a running app's Application Support lookup points.

- **Release** is the Release build configuration in `LessonLens/LessonLens.xcodeproj/project.pbxproj`, which sets `CODE_SIGN_ENTITLEMENTS` to `LessonLens/Resources/LessonLens-Release.entitlements` and `ENABLE_HARDENED_RUNTIME = YES`. That file carries only `com.apple.security.device.audio-input` and no app-sandbox key. The app is deliberately unsandboxed so existing teacher data stays visible in `~/Library/Application Support/`. `LessonLens/expected-entitlements.txt` lists the same single entitlement for the `psd-sign` check. Adopting the sandbox would move the lookup to `~/Library/Containers/…` and needs a container-migration plan (see [deployment and release](../operations/deployment-and-release.md)).
- **Debug** builds in Xcode are configured in the same project file with `LessonLens/LessonLens/Resources/LessonLens.entitlements`, which enables `com.apple.security.app-sandbox`.
- **Unsigned Debug builds** (`CODE_SIGNING_ALLOWED=NO`) carry no entitlements, so they are not sandboxed and resolve the same real Application Support folder as the installed Release app. That is the risk the local-run instruction below addresses.
- **XCTest** runs use the in-memory container, so the unit tests never open the real store.

### Local runs next to the installed app

When a Mac also has the installed release app, launch a local Debug build with a scratch home directory so it cannot open the installed store:

```sh
CFFIXED_USER_HOME=/tmp/ll-home path/to/LessonLens.app/Contents/MacOS/LessonLens
```

`AGENTS.md` gives this exact command. Unit tests need no such workaround, because the XCTest host uses an in-memory container (see [Opening the store](#opening-the-store)). The app resolves Application Support through `FileManager`, so the scratch home is intended to redirect that lookup as well; no repository test exercises this redirection. A local build run this way creates its own empty `LessonLens.store` under `/tmp/ll-home`. Do not reuse this home for real lessons. A scratch home also means a fresh library, so a visual or migration test that needs real data must copy it into the scratch home first.

## Recovery rules that must not regress

- **Recovery never deletes teacher data.** The app's only recovery action is a rename of the store files (`setAside`). Deleting old backups or legacy files is left to a person.
- **The set-aside path is the failure fallback.** A failed open never silently replaces the store with an empty one; it renames the old files first.
- **Unused-file cleanup must respect other stores.** `PersistentStore.hasOtherStore(appSupport:)` answers whether a store other than the open one may still list sessions whose files live in `Recordings/`. It returns true when the folder has a `LessonLens-backup-*.store`, when `default.store` is a LessonLens store or cannot be read, and when the folder cannot be listed. `SettingsView`'s General tab calls it before `Recording.unusedMediaFiles`, which would otherwise see files owned by a set-aside or legacy store as unused. The cleanup flow itself is documented in [lesson workflow](lesson-workflow.md#unused-file-cleanup-settings). A new kind of backup file must also be recognised by `hasOtherStore`, or cleanup can delete files a backup still needs.

## Tests

`LessonLens/LessonLensTests/PersistentStoreTests.swift` runs against temporary directories, not the real Application Support folder. Use these test names to find each rule:

- Location and fresh install: `testStoreLivesInTheAppFolder`, `testFreshInstallOpensAnEmptyStoreInTheAppFolder`.
- Legacy migration: `testLessonLensLegacyStoreMovesWithItsSessions` (files move together), `testFailedMoveKeepsWorkingFromTheLegacyStore` (failed move, no empty store created).
- Another app's store: `testAnotherAppsDefaultStoreIsLeftAlone`, `testUnreadableLegacyFileIsLeftUnchanged`.
- Precedence and notices: `testExistingStoreInTheAppFolderWinsOverALegacyStore` (`legacyStoreUnreadable` repeats), `testUnreadableLegacyFileIsFlaggedEachLaunchWhenLessonLensWasUsed` (`legacyStoreUnverified` repeats).
- Recovery without deletion: `testUnreadableStoreIsSetAsideNotDeleted`, `testSetAsideRenamesEveryFileToATimestampedBackup`.
- Cleanup guard: `testOtherStoreBlocksCleanup` and `testUnlistableFolderBlocksCleanup` in `LessonLens/LessonLensTests/MediaCleanupTests.swift`.

## Change recipes

- **Add or change a `@Model` property:** add it with a default value so SwiftData can migrate in place. Any failed open sends the store down the set-aside path, so the teacher sees an empty library and a backup, not a crash. Also add new model types to the schema list in `LessonLensApp.sharedModelContainer`. Run `PersistentStoreTests` and the other model tests listed in [app overview](overview.md).
- **Change the folder or file name:** update `folderName`/`storeName`, the `Recording` media paths and the Settings label together (see [settings, explainer and legal](settings-and-legal.md)). The current migration only moves `default.store`, so a folder change needs a new move step like the one in `openContainer`, and the v1.2.0 gap applies again.
- **Change a notice:** edit `StorageError.errorDescription`. Keep the "nothing was deleted" wording, since the tests pin the cases, not the text, and the copy is the teacher's only explanation.

## Watch out for

- The Terms text in [settings, explainer and legal](settings-and-legal.md) says local data is kept "within the application's sandboxed storage" (`LessonLens/LessonLens/Features/Legal/TermsAndPrivacyView.swift`). The Release build is not sandboxed, so that sentence does not match the shipped build. This page does not change the legal copy; it needs review with the Terms owners.
- `PersistentStore.launchIssue` is a process-wide static. It is consumed on the first `onAppear`, so a new notice needs to be set before the main window appears.
- `isLessonLensStore` depends on SwiftData's metadata key layout. A schema rename of `Recording` or `Transcript` would make LessonLens stop recognising its own legacy store.
- Running an unsigned build without `CFFIXED_USER_HOME` on a Mac with the installed app points it at the real `default.store` or `LessonLens.store`. Treat that as a data-safety issue, not a cosmetic one.

## Related

- Launch ordering around this code (pause backfill, `resetInterruptedProcessing` and `finalizeInterruptedRecordings` run after the container is built) is in [app overview](overview.md#startup-and-wiring).
- The sandbox decision that drives the unsandboxed Release path, and the store move's place in release notes, are covered in [deployment and release](../operations/deployment-and-release.md).
- Test suite conventions and the unit-test command are in [build, test and CI](../operations/build-test-ci.md).
