#!/usr/bin/env bash
# Select SecretsLocal or SecretsProduction, then run xtool dev.
# Usage:
#   npm run dev:ios
#   npm run dev:ios -- --production
#   npm run ios:dev -- --production
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROFILE="local"
PASSTHRU=()

for arg in "$@"; do
  case "$arg" in
    --production|--prod|production|prod)
      PROFILE="production"
      ;;
    --local|local)
      PROFILE="local"
      ;;
    *)
      PASSTHRU+=("$arg")
      ;;
  esac
done

bash "$ROOT/scripts/select-ios-secrets.sh" "$PROFILE"

cd "$ROOT/apps/ios"

if [[ ! -f Package.resolved ]]; then
  echo "error: apps/ios/Package.resolved is missing." >&2
  echo "Run: (cd apps/ios && swift package resolve)" >&2
  exit 1
fi

# Darwin Swift SDK (iPhoneOS 26.x via xtool) is built with Apple Swift 6.3.x.
# System packages often ship Swift 6.1, which fails with:
#   unknown attribute 'safe' / SDK is not supported by the compiler
# Prefer a user-local Swift 6.3 toolchain when present.
SWIFT63_BIN="${SWIFT63_BIN:-$HOME/.local/swift/swift-6.3-RELEASE-ubuntu24.04/usr/bin}"
if [[ -x "${SWIFT63_BIN}/swift" ]]; then
  export PATH="${SWIFT63_BIN}:$PATH"
fi

# Ubuntu 25+/some hosts only ship libxml2.so.16; official Swift Linux builds
# still link libxml2.so.2. Provide a private SONAME shim when needed.
if ! ldconfig -p 2>/dev/null | grep -q 'libxml2\.so\.2'; then
  for candidate in \
    /usr/lib/x86_64-linux-gnu/libxml2.so.16 \
    /usr/lib/x86_64-linux-gnu/libxml2.so \
    /usr/lib64/libxml2.so.16 \
    /usr/lib64/libxml2.so; do
    if [[ -e "$candidate" ]]; then
      LIBCOMPAT="$(mktemp -d "${TMPDIR:-/tmp}/ios-swift-libcompat.XXXXXX")"
      ln -sfn "$candidate" "${LIBCOMPAT}/libxml2.so.2"
      export LD_LIBRARY_PATH="${LIBCOMPAT}${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
      break
    fi
  done
fi

swift_ver="$(swift --version 2>/dev/null | head -n1 || true)"
if ! [[ "$swift_ver" =~ Swift\ version\ 6\.[3-9] ]]; then
  echo "error: Darwin iOS SDK needs Swift >= 6.3 on PATH (got: ${swift_ver:-none})." >&2
  echo "Install Swift 6.3 under ~/.local/swift/… or export PATH to that toolchain," >&2
  echo "then re-run. System /usr/bin/swift (6.1.x) cannot compile iPhoneOS26 SDKs." >&2
  exit 1
fi

# xtool builds via xtool/.xtool-tmp with --disable-automatic-resolution but does
# not copy Package.resolved into that dir. Put a swift shim first on PATH so the
# pin file is restored on each SwiftPM invocation (Linux uses PATH-resolved swift).
WRAP_BIN="$(mktemp -d "${TMPDIR:-/tmp}/ios-xtool-swift.XXXXXX")"
cleanup() {
  rm -rf "$WRAP_BIN"
  [[ -n "${LIBCOMPAT:-}" ]] && rm -rf "$LIBCOMPAT"
}
trap cleanup EXIT
ln -s "$ROOT/scripts/ios-xtool-swift.sh" "$WRAP_BIN/swift"
export PATH="$WRAP_BIN:$PATH"

xtool dev "${PASSTHRU[@]+"${PASSTHRU[@]}"}"
