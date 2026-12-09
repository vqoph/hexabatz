#!/usr/bin/env bash
# uniffi-bindgen entry used by generate-uniffi-*.sh when available.
# Prefer: cargo install uniffi-bindgen --version 0.29.5
# This script falls back to cargo check + stub files.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
source "${CARGO_HOME:-$HOME/.cargo}/env" 2>/dev/null || true

if command -v uniffi-bindgen >/dev/null 2>&1; then
  exec uniffi-bindgen "$@"
fi

echo "uniffi-bindgen CLI not on PATH."
echo "Install: cargo install uniffi-bindgen --version 0.29.5"
exit 1
