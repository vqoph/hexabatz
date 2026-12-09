#!/usr/bin/env bash
# Copy OFL TTFs + licenses + advance-metrics JSON + Codex colors JSON from this
# package into the iOS app Resources (gitignored copies; source of truth is here).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PACKAGE_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
REPO_ROOT="$(cd "${PACKAGE_ROOT}/../.." && pwd)"

DEST="${REPO_ROOT}/apps/ios/Sources/Hexabatz/Resources/Fonts"
DEST_LICENSES="${DEST}/licenses"
DEST_METRICS="${REPO_ROOT}/apps/ios/Sources/Hexabatz/Resources/Metrics"
DEST_CODEX="${REPO_ROOT}/apps/ios/Sources/Hexabatz/Resources/Codex"

if [[ ! -d "${DEST}" ]]; then
  echo "error: iOS Fonts directory not found: ${DEST}" >&2
  exit 1
fi

mkdir -p "${DEST_LICENSES}"
mkdir -p "${DEST_METRICS}"
mkdir -p "${DEST_CODEX}"

shopt -s nullglob
fonts=("${PACKAGE_ROOT}"/fonts/*.ttf)
licenses=("${PACKAGE_ROOT}"/licenses/*-OFL.txt)
metrics=("${PACKAGE_ROOT}"/metrics/*.json)

if [[ ${#fonts[@]} -eq 0 ]]; then
  echo "error: no TTF files in ${PACKAGE_ROOT}/fonts" >&2
  exit 1
fi

cp -f "${fonts[@]}" "${DEST}/"
echo "copied ${#fonts[@]} font(s) → ${DEST}"

if [[ ${#licenses[@]} -gt 0 ]]; then
  cp -f "${licenses[@]}" "${DEST_LICENSES}/"
  echo "copied ${#licenses[@]} license(s) → ${DEST_LICENSES}"
fi

if [[ ${#metrics[@]} -eq 0 ]]; then
  echo "error: no metrics JSON in ${PACKAGE_ROOT}/metrics (run npm run generate:font-metrics)" >&2
  exit 1
fi

cp -f "${metrics[@]}" "${DEST_METRICS}/"
# SPM .process("Resources") fails on duplicate basenames (Fonts/README.md).
rm -f "${DEST_METRICS}/README.md"
echo "copied ${#metrics[@]} metrics file(s) → ${DEST_METRICS}"

CODEX_COLORS="${PACKAGE_ROOT}/codex/colors.json"
if [[ ! -f "${CODEX_COLORS}" ]]; then
  echo "error: missing ${CODEX_COLORS}" >&2
  exit 1
fi
cp -f "${CODEX_COLORS}" "${DEST_CODEX}/colors.json"
echo "copied Codex colors.json → ${DEST_CODEX}"
