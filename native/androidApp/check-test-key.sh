#!/usr/bin/env bash
set -euo pipefail

missing=0
for name in ANDROID_TEST_KEYSTORE_BASE64 ANDROID_TEST_KEYSTORE_PASSWORD; do
  if [[ -z "${!name:-}" ]]; then
    echo "::error title=Test build cannot start::The secret $name is missing. Add it on GitHub under Settings > Secrets and variables > Actions > Secrets."
    missing=$((missing + 1))
  fi
done

if ((missing > 0)); then
  exit 1
fi
echo "Both parts of the test key are present."
