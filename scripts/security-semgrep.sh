#!/usr/bin/env bash
# Semgrep Community Edition scan for Hexabatz TS apps/packages.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v semgrep >/dev/null 2>&1; then
  echo "semgrep is not installed or not on PATH." >&2
  echo "Install Semgrep CE: https://github.com/semgrep/semgrep#option-2-getting-started-from-the-cli" >&2
  echo "Example: python3 -m pip install --user semgrep" >&2
  exit 127
fi

exec semgrep scan \
  --config p/typescript \
  --config p/nodejs \
  --config p/nestjs \
  --config p/nextjs \
  --config p/javascript \
  --exclude 'node_modules' \
  --exclude 'dist' \
  --exclude '**/generated.ts' \
  --exclude '**/.snapshot-*.json' \
  --exclude '**/migrations/.snapshot-*.json' \
  apps/api \
  apps/web \
  packages/ts-shared
