# Vendor binaries

Place `HexabatzCore.xcframework` here. Build locally — do not commit the binary.

**Required** — the iOS app will not build without this XCFramework.

SwiftPM loads it via `Packages/HexabatzCore/HexabatzCore.xcframework`
(symlink → this directory). Build scripts recreate that link after a successful build.

| Path                     | Script                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------- |
| Official (macOS + Xcode) | `bash scripts/build-ios-core.sh`                                                   |
| Linux DIY (unsupported)  | `bash scripts/build-ios-core-linux.sh` — see `docs/platform/ios-core-linux-sdk.md` |

`*.xcframework` and `HexabatzCore-static/` are gitignored; this README is kept.
