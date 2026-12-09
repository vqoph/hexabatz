#!/usr/bin/env bash
# Build hexabatz-core for web (wasm-bindgen).
# Prefer cargo + wasm-bindgen-cli (works with Cargo 1.98+); fall back to wasm-pack.
# Ask before running in agent sessions (never silent npm/cargo build).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
source "${CARGO_HOME:-$HOME/.cargo}/env" 2>/dev/null || true

OUT_PKG="$ROOT/packages/core/pkg"
OUT_PUBLIC="$ROOT/apps/web/public/wasm"
TARGET_DIR="${CARGO_TARGET_DIR:-$ROOT/target}"
mkdir -p "$OUT_PKG" "$OUT_PUBLIC"

rustup target add wasm32-unknown-unknown >/dev/null

build_with_bindgen() {
  cargo build -p hexabatz-core \
    --target wasm32-unknown-unknown \
    --features wasm \
    --release

  local wasm_bin="$TARGET_DIR/wasm32-unknown-unknown/release/hexabatz_core.wasm"
  if [[ ! -f "$wasm_bin" ]]; then
    echo "Expected artifact missing: $wasm_bin" >&2
    return 1
  fi

  wasm-bindgen "$wasm_bin" \
    --target web \
    --out-dir "$OUT_PKG" \
    --out-name hexabatz_core
}

build_with_wasm_pack() {
  wasm-pack build packages/core \
    --target web \
    --out-dir "$OUT_PKG" \
    --out-name hexabatz_core \
    -- \
    --features wasm
}

if command -v wasm-bindgen >/dev/null 2>&1; then
  build_with_bindgen
elif command -v wasm-pack >/dev/null 2>&1; then
  echo "wasm-bindgen-cli not found; trying wasm-pack (may fail on Cargo 1.98+)..."
  build_with_wasm_pack || {
    echo "wasm-pack failed. Install with: cargo install wasm-bindgen-cli" >&2
    exit 1
  }
else
  echo "Neither wasm-bindgen nor wasm-pack found."
  echo "Install with: cargo install wasm-bindgen-cli"
  echo "Falling back to cargo check for wasm32 target..."
  cargo check -p hexabatz-core --target wasm32-unknown-unknown --features wasm
  exit 0
fi

# Mark glue as ESM so Node (Nest CJS) dynamic-imports it as a module, not via require().
cat >"$OUT_PKG/package.json" <<'EOF'
{
  "name": "hexabatz-core-wasm",
  "version": "0.0.0",
  "private": true,
  "type": "module"
}
EOF

# Next serves these for client-only dynamic import
# (see apps/web/lib/core-wasm). Node loaders read $OUT_PKG straight from disk.
cp -f "$OUT_PKG/hexabatz_core.js" "$OUT_PUBLIC/hexabatz_core.js"
cp -f "$OUT_PKG/hexabatz_core_bg.wasm" "$OUT_PUBLIC/hexabatz_core_bg.wasm"

# Drop legacy MonkeyType artifact names so stale loaders fail loudly.
rm -f "$OUT_PUBLIC/monkeytype_core.js" "$OUT_PUBLIC/monkeytype_core_bg.wasm"
rm -f "$OUT_PKG/monkeytype_core.js" "$OUT_PKG/monkeytype_core_bg.wasm" \
  "$OUT_PKG/monkeytype_core.d.ts" "$OUT_PKG/monkeytype_core_bg.wasm.d.ts"

echo "WASM package → $OUT_PKG"
echo "Next public  → $OUT_PUBLIC (hexabatz_core.js + hexabatz_core_bg.wasm)"
