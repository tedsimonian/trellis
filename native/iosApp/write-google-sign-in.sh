#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

python3 - <<'PY'
import os
from pathlib import Path
from typing import Dict, Optional

IOS_SUFFIX = ".apps.googleusercontent.com"
PLACEHOLDER_SCHEME = "com.googleusercontent.apps.unconfigured"
ROOT = Path("../..").resolve()
IOS_APP = Path(".").resolve()


def unquote(value: str) -> str:
    if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
        return value[1:-1]
    return value


def parse_env(path: Path) -> Dict[str, str]:
    parsed: Dict[str, str] = {}
    if not path.is_file():
        return parsed
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        parsed[key.strip()] = unquote(value.strip())
    return parsed


def first_client(*values: Optional[str]) -> str:
    for value in values:
        if value and value.endswith(IOS_SUFFIX):
            return value
    return ""


def reversed_client(client_id: str) -> str:
    if not client_id.endswith(IOS_SUFFIX):
        return PLACEHOLDER_SCHEME
    return ".".join(reversed(client_id.split(".")))


file_env = parse_env(ROOT / ".env")
ios_client = first_client(
    os.environ.get("GOOGLE_IOS_CLIENT_ID"),
    file_env.get("GOOGLE_IOS_CLIENT_ID"),
)
web_client = first_client(
    os.environ.get("GOOGLE_WEB_CLIENT_ID"),
    os.environ.get("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID"),
    file_env.get("GOOGLE_WEB_CLIENT_ID"),
    file_env.get("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID"),
)
scheme = reversed_client(ios_client)

xcconfig = "\n".join(
    [
        "GOOGLE_IOS_CLIENT_ID = {0}".format(ios_client),
        "GOOGLE_WEB_CLIENT_ID = {0}".format(web_client),
        "GOOGLE_REVERSED_CLIENT_ID = {0}".format(scheme),
        "",
    ]
)
(IOS_APP / "GeneratedGoogleSignIn.xcconfig").write_text(xcconfig, encoding="utf-8")

plist = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>GIDClientID</key>
    <string>{ios}</string>
    <key>GIDServerClientID</key>
    <string>{web}</string>
    <key>GOOGLE_REVERSED_CLIENT_ID</key>
    <string>{scheme}</string>
</dict>
</plist>
""".format(ios=ios_client, web=web_client, scheme=scheme)
(IOS_APP / "Trellis" / "GeneratedGoogleSignIn.plist").write_text(plist, encoding="utf-8")
PY
