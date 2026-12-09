#!/usr/bin/env bash
# Generate Kotlin UniFFI bindings for hexabatz-core (Android).
# Ask before running cargo/build steps in agent sessions.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
source "${CARGO_HOME:-$HOME/.cargo}/env" 2>/dev/null || true

OUT="$ROOT/packages/core/bindings/kotlin"
TARGET_DIR="${CARGO_TARGET_DIR:-$ROOT/target}"
mkdir -p "$OUT"

echo "Building hexabatz-core with uniffi + uniffi-cli..."
cargo build -p hexabatz-core --features uniffi,uniffi-cli

LIB="$TARGET_DIR/debug/libhexabatz_core.so"
if [[ ! -f "$LIB" ]]; then
  LIB="$TARGET_DIR/debug/libhexabatz_core.dylib"
fi
if [[ ! -f "$LIB" ]]; then
  echo "error: expected host library at target/debug/libhexabatz_core.{so,dylib}" >&2
  exit 1
fi

cargo run -p hexabatz-core --features uniffi,uniffi-cli --bin uniffi-bindgen -- \
  generate --library "$LIB" \
  --language kotlin \
  --out-dir "$OUT"

# Drop legacy MonkeyType Kotlin package tree after rename.
rm -rf "$OUT/com/monkeytype"

echo "Kotlin bindings → $OUT"
