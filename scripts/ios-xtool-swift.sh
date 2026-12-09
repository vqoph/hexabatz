#!/usr/bin/env bash
# PATH shim for `xtool` on Linux: copy apps/ios/Package.resolved into
# xtool/.xtool-tmp before SwiftPM runs with --disable-automatic-resolution.
# xtool recreates .xtool-tmp each build and does not copy Package.resolved
# (see PackLib/Packer.swift), which breaks once the app has remote SPM deps
# such as markdown-editor-ios → swift-markdown@main.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Resolve the real `swift` by skipping this script's directory on PATH.
REAL_SWIFT=""
IFS=':' read -ra PATH_PARTS <<< "${PATH}"
for dir in "${PATH_PARTS[@]}"; do
  [[ -z "$dir" ]] && continue
  if [[ "$(cd "$dir" 2>/dev/null && pwd)" == "$SCRIPT_DIR" ]]; then
    continue
  fi
  if [[ -x "${dir}/swift" ]]; then
    REAL_SWIFT="${dir}/swift"
    break
  fi
done

if [[ -z "$REAL_SWIFT" ]]; then
  echo "ios-xtool-swift: could not find real swift on PATH" >&2
  exit 127
fi

pkg_path=""
args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do
  if [[ "${args[$i]}" == "--package-path" && $((i + 1)) -lt ${#args[@]} ]]; then
    pkg_path="${args[$((i + 1))]}"
  fi
done

if [[ -n "$pkg_path" && "$pkg_path" == *".xtool-tmp"* ]]; then
  ios_root="$(cd "${pkg_path}/../.." && pwd)"
  root_resolved="${ios_root}/Package.resolved"
  if [[ -f "$root_resolved" ]]; then
    mkdir -p "$pkg_path"
    cp -f "$root_resolved" "${pkg_path}/Package.resolved"
  fi
fi

exec "$REAL_SWIFT" "$@"
