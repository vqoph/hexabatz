#!/usr/bin/env bash
# Generate Swift UniFFI bindings for hexabatz-core.
# Ask before running cargo/build steps in agent sessions.
#
# Output:
#   packages/core/bindings/swift/HexabatzCore.swift
#   packages/core/bindings/swift/HexabatzCoreFFI.h
#   packages/core/bindings/swift/HexabatzCoreFFI.modulemap
#
# Does NOT require the iOS SDK — host cdylib is enough for bindgen.
# Linking the static lib / XCFramework into apps/ios is a separate step
# (official: scripts/build-ios-core.sh; Linux DIY: scripts/build-ios-core-linux.sh).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
source "${CARGO_HOME:-$HOME/.cargo}/env" 2>/dev/null || true

OUT="$ROOT/packages/core/bindings/swift"
TARGET_DIR="${CARGO_TARGET_DIR:-$ROOT/target}"
mkdir -p "$OUT"

echo "Building hexabatz-core with uniffi + uniffi-cli..."
cargo build -p hexabatz-core --features uniffi,uniffi-cli

LIB="$TARGET_DIR/debug/libhexabatz_core.so"
if [[ ! -f "$LIB" ]]; then
  # macOS produces .dylib
  LIB="$TARGET_DIR/debug/libhexabatz_core.dylib"
fi
if [[ ! -f "$LIB" ]]; then
  echo "error: expected host library at target/debug/libhexabatz_core.{so,dylib}" >&2
  exit 1
fi

echo "Generating Swift bindings from $LIB ..."
cargo run -p hexabatz-core --features uniffi,uniffi-cli --bin uniffi-bindgen -- \
  generate --library "$LIB" \
  --language swift \
  --out-dir "$OUT"

# Remove legacy MonkeyType filenames if still present after rename.
rm -f "$OUT/MonkeyTypeCore.swift" "$OUT/MonkeyTypeCoreFFI.h" "$OUT/MonkeyTypeCoreFFI.modulemap"
# Drop any stale README under the gitignored output dir (docs live in bindings/README.md).
rm -f "$OUT/README.md"

# SwiftPM local package must keep sources under its package root (no path: ../..).
# Copy (do not symlink): relative symlinks from Sources/HexabatzCore need six
# `../` segments to reach repo root, and SwiftPM often treats symlink-only
# targets as empty.
# iOS agent owns renaming Package.swift / Sources tree; this path is the target layout.
IOS_CORE_SWIFT="$ROOT/apps/ios/Packages/HexabatzCore/Sources/HexabatzCore"
mkdir -p "$IOS_CORE_SWIFT"
cp "$OUT/HexabatzCore.swift" "$IOS_CORE_SWIFT/HexabatzCore.swift"

echo "Swift bindings → $OUT (gitignored; see packages/core/bindings/README.md)"
echo "iOS package sources → $IOS_CORE_SWIFT/HexabatzCore.swift"
ls -la "$OUT" "$IOS_CORE_SWIFT/HexabatzCore.swift"
