# HexabatzCore (UniFFI)

Thin SwiftPM package wrapping `packages/core` (Cargo: `hexabatz-core`) for iOS.

**This package is required** — the iOS app will not build without the XCFramework.
You must run `scripts/build-ios-core.sh` before building the app.

SwiftPM requires all target paths under this package root. Layout:

| Path                                      | Role                                                                |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `Sources/HexabatzCore/HexabatzCore.swift` | Copy of `packages/core/bindings/swift/` (synced by generate script) |
| `HexabatzCore.xcframework`                | Symlink → `apps/ios/Vendor/HexabatzCore.xcframework`                |

Do not set `path:` to `../../Vendor/...` or `packages/core/bindings/...` — that triggers
`target … is outside the package root`.

## Regenerate

From monorepo root:

```bash
# Swift / C headers (works on Linux — no iOS SDK required)
bash scripts/generate-uniffi-swift.sh

# XCFramework — official: macOS + Xcode
bash scripts/build-ios-core.sh
# Linux DIY (unsupported): bash scripts/build-ios-core-linux.sh
#   → docs/platform/ios-core-linux-sdk.md
```

The app `Package.swift` always depends on this package. The XCFramework must exist
at `apps/ios/Vendor/HexabatzCore.xcframework` for the app to build.
