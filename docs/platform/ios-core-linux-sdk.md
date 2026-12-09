# iOS core on Linux (unsupported DIY)

Build `packages/core` (`hexabatz-core`) **staticlibs** for iOS from a Linux host
using a **user-extracted** iPhoneOS SDK and **cctools-port** (or equivalent), then
hand-assemble `apps/ios/Vendor/HexabatzCore.xcframework`.

## Official vs alternative

| Path            | Host                    | Script                                 | Status               |
| --------------- | ----------------------- | -------------------------------------- | -------------------- |
| **Official**    | macOS + Xcode           | `bash scripts/build-ios-core.sh`       | Supported            |
| **Alternative** | Linux + DIY SDK/cctools | `bash scripts/build-ios-core-linux.sh` | Unsupported, fragile |

Prefer the Mac script whenever you have a Mac. The Linux path exists so developers who already use [xtool](https://xtool.sh) on Linux can optionally link the UniFFI core without a Mac build machine. There is **no** GitHub Actions macOS workflow for this yet.

Swift UniFFI sources (`packages/core/bindings/swift/`) still generate on any host:

```bash
bash scripts/generate-uniffi-swift.sh
```

## Legal / source hygiene (hard rules)

- You must obtain **Xcode** under [Apple’s Software License Agreement](https://www.apple.com/legal/sla/).
- **Never** commit Apple SDKs, `Xcode.xip`, `.app` bundles, or redistributed Apple toolchains into this repository.
- SDK and cctools paths come from **environment variables** or a **gitignored** local file (`.env.ios-sdk.local`).
- Do not publish or mirror SDK tarballs in CI artifacts attached to this repo.

This document is high-level only: it does not redistribute Apple software.

## What you need once

1. **Xcode** downloaded from Apple (developer account / App Store) as a `.xip` (or an installed `.app` you may copy from).
2. Tools to unpack the `.xip` on Linux if needed (community recipes often use `xar` + `pbzx`; versions and flags change — search current guides).
3. The **iPhoneOS.sdk** (and optionally **iPhoneSimulator.sdk**) directories from inside Xcode’s platforms tree, e.g. under  
   `Xcode.app/Contents/Developer/Platforms/iPhoneOS.platform/Developer/SDKs/`.
4. A **cctools-port** iOS toolchain (linker + `ar` + clang wrapper), typically built from  
   [tpoechtrager/cctools-port](https://github.com/tpoechtrager/cctools-port)  
   `usage_examples/ios_toolchain/build.sh` against a **local** packed SDK tarball you create yourself.
5. Rust with `rustup` targets `aarch64-apple-ios` (and `aarch64-apple-ios-sim` if you build a simulator slice).

Packaging an SDK for cctools (illustrative — adjust to your Xcode version):

```bash
# After you have extracted iPhoneOSXX.Y.sdk locally (outside the repo):
cd /path/to/parent-of-sdk
tar -cJf iPhoneOSXX.Y.sdk.tar.xz iPhoneOSXX.Y.sdk
# Then follow cctools-port ios_toolchain/build.sh with that tarball + arch (e.g. arm64).
# Put the resulting toolchain somewhere like $HOME/cctools (not in git).
```

Godot’s “cross-compiling for iOS on Linux” docs and Procursus’ “Building on Linux” wiki describe similar one-time setups; treat them as recipes, not Hexabatz-supported installers.

## Environment variables

Copy the example and edit paths on your machine:

```bash
cp .env.ios-sdk.local.example .env.ios-sdk.local
# edit .env.ios-sdk.local — it is gitignored
```

| Variable                          | Required | Meaning                                                              |
| --------------------------------- | -------- | -------------------------------------------------------------------- |
| `IPHONEOS_SDK` or `IOS_SDK_ROOT`  | yes      | Absolute path to `iPhoneOS*.sdk`                                     |
| `CCTOOLS_PREFIX` or `CCTOOLS_BIN` | yes      | Toolchain root (`…/bin`) or `bin/` itself                            |
| `IPHONESIMULATOR_SDK`             | no       | Absolute path to `iPhoneSimulator*.sdk` for `aarch64-apple-ios-sim`  |
| `IOS_CLANG` / `IOS_SIM_CLANG`     | no       | Override clang wrappers if auto-detect fails                         |
| `IOS_AR` / `IOS_RANLIB`           | no       | Override archive tools                                               |
| `IOS_MIN_VERSION`                 | no       | Passed as `-miphoneos-version-min` / sim equivalent (default `17.0`) |
| `SKIP_SIM=1`                      | no       | Force device-only even if simulator SDK is set                       |

## Build

From the monorepo root (after SDK + cctools are installed **outside** the repo):

```bash
bash scripts/generate-uniffi-swift.sh    # if headers/bindings missing
bash scripts/build-ios-core-linux.sh
```

On success the script writes (gitignored):

```text
apps/ios/Vendor/HexabatzCore.xcframework
```

`apps/ios/Package.swift` always depends on HexabatzCore; the XCFramework at that path is required. Rebuild the iOS app with your usual `xtool` / Xcode flow.

Device-only is the default if `IPHONESIMULATOR_SDK` is unset. Simulator support needs a separate simulator SDK and often a clang that understands simulator sysroots — expect extra breakage vs device.

## Fragility

Expect this path to break across Xcode SDK versions, clang versions, and cctools revisions. Symbols, TBD formats, and deployment-target flags change. When it fails, fall back to:

1. Swift edit-window port (no XCFramework), or
2. Official Mac `scripts/build-ios-core.sh` and copy the XCFramework into `apps/ios/Vendor/`.

Do not “fix” breakage by vendoring Apple SDKs into git.
