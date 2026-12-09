#!/usr/bin/env bash
# Write apps/ios Config/Secrets.swift from SecretsLocal or SecretsProduction.
# Usage: select-ios-secrets.sh [local|production]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG_DIR="$ROOT/apps/ios/Sources/Hexabatz/Config"
PROFILE="${1:-local}"

case "$PROFILE" in
  local|production) ;;
  *)
    echo "Usage: $0 [local|production]" >&2
    exit 1
    ;;
esac

ensure_from_example() {
  local dest="$1"
  local example="$2"
  if [[ ! -f "$dest" ]]; then
    if [[ ! -f "$example" ]]; then
      echo "Missing $example" >&2
      exit 1
    fi
    cp "$example" "$dest"
    echo "Created $dest from example — fill in real values before using this profile."
  fi
}

ensure_from_example \
  "$CONFIG_DIR/SecretsLocal.swift" \
  "$CONFIG_DIR/SecretsLocal.swift.example"
ensure_from_example \
  "$CONFIG_DIR/SecretsProduction.swift" \
  "$CONFIG_DIR/SecretsProduction.swift.example"

if [[ "$PROFILE" == "production" ]]; then
  SOURCE="$CONFIG_DIR/SecretsProduction.swift"
  SOURCE_ENUM="SecretsProduction"
else
  SOURCE="$CONFIG_DIR/SecretsLocal.swift"
  SOURCE_ENUM="SecretsLocal"
fi

{
  echo "/// Active secrets selected by scripts/select-ios-secrets.sh (gitignored)."
  echo "/// Profile: ${PROFILE} — do not edit; change SecretsLocal / SecretsProduction instead."
  echo "/// Regenerate: npm run dev:ios [-- --production]"
  # Rename source enum to Secrets so call sites stay stable.
  sed -E \
    -e "/^\/\/\//d" \
    -e "s/enum ${SOURCE_ENUM}/enum Secrets/" \
    "$SOURCE"
} >"$CONFIG_DIR/Secrets.swift"

echo "Selected iOS secrets profile: ${PROFILE}"
echo "  wrote $CONFIG_DIR/Secrets.swift"
