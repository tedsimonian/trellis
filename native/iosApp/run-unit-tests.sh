#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

destination=$(
  python3 - <<'PY'
import json
import subprocess

raw = subprocess.check_output(
    ["xcrun", "simctl", "list", "devices", "available", "-j"],
    text=True,
)
devices = json.loads(raw)["devices"]
for runtime, entries in devices.items():
    if "iOS" not in runtime:
        continue
    for device in entries:
        if device.get("isAvailable") and "iPhone" in device.get("name", ""):
            print(f"id={device['udid']}")
            raise SystemExit(0)
raise SystemExit("no available iPhone simulator")
PY
)

xcodebuild test \
  -project Trellis.xcodeproj \
  -scheme Trellis \
  -destination "$destination" \
  -only-testing:TrellisTests \
  CODE_SIGNING_ALLOWED=NO
