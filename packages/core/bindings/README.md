# UniFFI generated bindings

Run from repo root (ask before cargo builds in agent sessions):

```bash
bash scripts/generate-uniffi-swift.sh   # → bindings/swift/ + iOS package copy (any host)
bash scripts/generate-uniffi-kotlin.sh  # → bindings/kotlin/
bash scripts/build-ios-core.sh          # official Mac → Vendor/…xcframework
# bash scripts/build-ios-core-linux.sh # Linux DIY — docs/platform/ios-core-linux-sdk.md
```

## Swift (`bindings/swift/`)

Generated and **gitignored**. Do not hand-edit `*.swift` / `*.h` / `*.modulemap`.

`scripts/generate-uniffi-swift.sh` also copies `HexabatzCore.swift` into
`apps/ios/Packages/HexabatzCore/Sources/HexabatzCore/` (SwiftPM requires sources
under the package root). That copy is gitignored too.

iOS app wiring: see `apps/ios/README.md` — XCFramework required
(`Vendor/HexabatzCore.xcframework` from `scripts/build-ios-core.sh` or
`scripts/build-ios-core-linux.sh`). A single `npm run build:ios` regenerates
bindings, builds the XCFramework, and copies fonts / metrics / Codex colors.

## Kotlin (`bindings/kotlin/`)

Generated and **gitignored**. Regenerate with
`bash scripts/generate-uniffi-kotlin.sh`. Do not hand-edit generated Kotlin
under this tree.

Android (`apps/android`) is still a Compose scaffold: UniFFI is not linked yet
(`HexabatzCoreBridge.IS_LINKED = false`). When wiring the native library, run
the generate script before the Gradle build; packaging the `.so` remains a
separate Android step.
