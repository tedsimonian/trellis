#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

./write-google-sign-in.sh

if ! command -v xcodegen >/dev/null 2>&1; then
  brew install xcodegen
fi

xcodegen generate
