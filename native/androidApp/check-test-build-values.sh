#!/usr/bin/env bash
set -euo pipefail

settings_page="Settings > Secrets and variables > Actions"
problems=0

report() {
  echo "::error title=Test build cannot start::$1"
  problems=$((problems + 1))
}

require() {
  local kind=$1 name=$2
  if [[ -z "${!name:-}" ]]; then
    report "The $kind $name is missing. Add it on GitHub under $settings_page > ${kind^}s."
    return 1
  fi
}

check_prefix() {
  local name=$1 prefix=$2
  if [[ -n "${!name:-}" && "${!name}" != "$prefix"?* ]]; then
    report "The variable $name must start with $prefix. Correct it under $settings_page > Variables."
  fi
}

require_prefixed_variable() {
  require variable "$1" || true
  check_prefix "$1" "$2"
}

require_prefixed_variable SUPABASE_URL https://
require_prefixed_variable SUPABASE_PUBLISHABLE_KEY sb_publishable_
require_prefixed_variable API_URL https://
check_prefix POSTHOG_KEY phc_
check_prefix POSTHOG_HOST https://
require secret ANDROID_TEST_KEYSTORE_BASE64 || true
require secret ANDROID_TEST_KEYSTORE_PASSWORD || true

if ((problems > 0)); then
  exit 1
fi
echo "Every value the test build needs is present."
