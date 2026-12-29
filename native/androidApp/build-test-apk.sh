#!/usr/bin/env bash
set -euo pipefail

signed_apk=${1:?Give the path for the signed APK}
native=$(cd "$(dirname "$0")/.." && pwd)
unsigned_apk=$native/androidApp/build/outputs/apk/release/androidApp-release-unsigned.apk
apksigner=$(find "$ANDROID_HOME/build-tools" -name apksigner | sort -V | tail -n 1)

env -u ANDROID_TEST_KEYSTORE_BASE64 -u ANDROID_TEST_KEYSTORE_PASSWORD \
  "$native/gradlew" -p "$native" --no-daemon :androidApp:assembleRelease

keystore=$(mktemp)
trap 'rm -f "$keystore"' EXIT
if ! printf '%s' "$ANDROID_TEST_KEYSTORE_BASE64" | base64 --decode >"$keystore"; then
  echo "::error title=Unreadable test key::ANDROID_TEST_KEYSTORE_BASE64 is not base64 text."
  exit 1
fi

"$apksigner" sign \
  --ks "$keystore" \
  --ks-pass env:ANDROID_TEST_KEYSTORE_PASSWORD \
  --v4-signing-enabled false \
  --out "$signed_apk" \
  "$unsigned_apk"
"$apksigner" verify --print-certs "$signed_apk" | grep 'certificate SHA-256'
