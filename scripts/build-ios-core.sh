#!/usr/bin/env bash
# Official Mac build: iOS XCFramework for hexabatz-core (UniFFI edit-window + future slices).
#
# Requires macOS with Xcode (`xcrun` / `xcodebuild`). On Linux this script exits
# with a clear message — use the unsupported DIY alternative instead:
#   bash scripts/build-ios-core-linux.sh   # docs/platform/ios-core-linux-sdk.md
# Swift bindings alone (any host): scripts/generate-uniffi-swift.sh
#
# Output (when successful):
#   apps/ios/Vendor/HexabatzCore.xcframework
#
# Then rebuild the iOS app. Package.swift always depends on HexabatzCore;
# the XCFramework must be present at apps/ios/Vendor/HexabatzCore.xcframework.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
source "${CARGO_HOME:-$HOME/.cargo}/env" 2>/dev/null || true

VENDOR="$ROOT/apps/ios/Vendor"
XCFRAMEWORK="$VENDOR/HexabatzCore.xcframework"
TARGET_DIR="${CARGO_TARGET_DIR:-$ROOT/target}"

fail_no_sdk() {
  echo "error: iOS SDK / apple-ios link toolchain not available on this host." >&2
  echo "  → Official: run this script on macOS with Xcode installed." >&2
  echo "  → Linux DIY (unsupported): bash scripts/build-ios-core-linux.sh" >&2
  echo "    (see docs/platform/ios-core-linux-sdk.md — user-extracted SDK + cctools)" >&2
  echo "  → Generate Swift sources only: bash scripts/generate-uniffi-swift.sh" >&2
  exit 2
}

# Fail fast: rustup may list apple-ios targets while the linker/SDK is missing.
if ! command -v xcrun >/dev/null 2>&1; then
  fail_no_sdk
fi
if ! xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1 \
  && ! xcrun --sdk iphonesimulator --show-sdk-path >/dev/null 2>&1; then
  fail_no_sdk
fi

has_target() {
  rustup target list --installed 2>/dev/null | grep -qx "$1"
}

need_target() {
  local t="$1"
  if ! has_target "$t"; then
    echo "Installing Rust target $t ..."
    rustup target add "$t" || fail_no_sdk
  fi
}

TARGETS=()
if has_target aarch64-apple-ios; then
  TARGETS+=(aarch64-apple-ios)
else
  need_target aarch64-apple-ios
  TARGETS+=(aarch64-apple-ios)
fi
# Simulator slice (Apple Silicon). Skip if unavailable.
if has_target aarch64-apple-ios-sim || rustup target add aarch64-apple-ios-sim 2>/dev/null; then
  TARGETS+=(aarch64-apple-ios-sim)
fi

# Headers must exist (from generate-uniffi-swift.sh).
if [[ ! -f "$ROOT/packages/core/bindings/swift/HexabatzCoreFFI.h" ]]; then
  echo "Generating Swift/FFI headers first..."
  bash "$ROOT/scripts/generate-uniffi-swift.sh"
fi

HEADERS_STAGE="$TARGET_DIR/ios-core-headers"
rm -rf "$HEADERS_STAGE"
mkdir -p "$HEADERS_STAGE"
cp "$ROOT/packages/core/bindings/swift/HexabatzCoreFFI.h" "$HEADERS_STAGE/"
cp "$ROOT/packages/core/bindings/swift/HexabatzCoreFFI.modulemap" "$HEADERS_STAGE/module.modulemap"

LIBS_ARGS=()
for t in "${TARGETS[@]}"; do
  echo "Building staticlib hexabatz-core for $t ..."
  # Prefer staticlib only — cdylib needs a full iOS linker and is unused in the XCFramework.
  cargo rustc -p hexabatz-core --release --features uniffi --target "$t" -- --crate-type=staticlib
  LIB="$TARGET_DIR/$t/release/libhexabatz_core.a"
  if [[ ! -f "$LIB" ]]; then
    echo "error: missing $LIB" >&2
    exit 1
  fi
  LIBS_ARGS+=(-library "$LIB" -headers "$HEADERS_STAGE")
done

mkdir -p "$VENDOR"
rm -rf "$XCFRAMEWORK"

if ! command -v xcodebuild >/dev/null 2>&1; then
  STAGE="$VENDOR/HexabatzCore-static"
  rm -rf "$STAGE"
  mkdir -p "$STAGE/lib" "$STAGE/include"
  for t in "${TARGETS[@]}"; do
    cp "$TARGET_DIR/$t/release/libhexabatz_core.a" "$STAGE/lib/libhexabatz_core-$t.a"
  done
  cp -R "$HEADERS_STAGE/." "$STAGE/include/"
  echo "xcodebuild not found — staged static libs at $STAGE"
  echo "On a Mac, run xcodebuild -create-xcframework with those libs → $XCFRAMEWORK"
  exit 0
fi

echo "Creating XCFramework → $XCFRAMEWORK"
# shellcheck disable=SC2068
xcodebuild -create-xcframework "${LIBS_ARGS[@]}" -output "$XCFRAMEWORK"

# SwiftPM binaryTarget path must live under Packages/HexabatzCore (not ../../Vendor).
PKG_XCFRAMEWORK="$ROOT/apps/ios/Packages/HexabatzCore/HexabatzCore.xcframework"
ln -sfn ../../Vendor/HexabatzCore.xcframework "$PKG_XCFRAMEWORK"

echo "Done. Rebuild apps/ios — Package.swift always depends on HexabatzCore (XCFramework required)."
