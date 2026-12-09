#!/usr/bin/env bash
# gitleaks secret scan against this repository's git history.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v gitleaks >/dev/null 2>&1; then
  echo "gitleaks is not installed or not on PATH." >&2
  echo "Install: https://github.com/gitleaks/gitleaks#installing" >&2
  echo "Example: go install github.com/gitleaks/gitleaks/v8@latest" >&2
  exit 127
fi

exec gitleaks detect --source "$ROOT" --verbose
