#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'USAGE'
usage: drive.sh open | reset | click <role> <name> | fill <role> <name> <text>
                | expect <text> | absent <text> | snap | save <feature> <step>
USAGE
  exit 2
}

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh disable=SC2154
source "$here"/common.sh
export CHROME_DEVTOOLS_AXI_SESSION="$browser_session"
phone_width=390
phone_height=844
settle_ms=1500

snapshot() {
  chrome-devtools-axi snapshot 2>&1 | grep -E '^ *uid=' | sed 's/\xc2\xa0/ /g'
}

ref_of() {
  local matches
  matches="$(snapshot | grep -F "$1 \"$2\"" | grep -v ' disabled' || true)"
  if [ -z "$matches" ]; then
    echo "no enabled $1 named \"$2\" on the page" >&2
    exit 1
  fi
  if [ "$(printf '%s\n' "$matches" | wc -l)" -gt 1 ]; then
    echo "more than one enabled $1 named \"$2\":" >&2
    printf '%s\n' "$matches" >&2
    exit 1
  fi
  printf '%s' "$matches" | grep -o 'uid=[^ ]*' | sed 's/^uid=/@/'
}

settle() {
  chrome-devtools-axi wait "$settle_ms" >/dev/null 2>&1 || true
}

case "${1:-}" in
  open)
    chrome-devtools-axi open "http://127.0.0.1:$web_port/" >/dev/null
    chrome-devtools-axi resize "$phone_width" "$phone_height" >/dev/null
    settle
    ;;
  reset)
    chrome-devtools-axi eval "() => { localStorage.clear(); sessionStorage.clear(); return 'cleared'; }" >/dev/null
    chrome-devtools-axi reload >/dev/null
    settle
    ;;
  click)
    [ $# -eq 3 ] || usage
    ref="$(ref_of "$2" "$3")"
    chrome-devtools-axi click "$ref" >/dev/null
    settle
    ;;
  fill)
    [ $# -eq 4 ] || usage
    ref="$(ref_of "$2" "$3")"
    chrome-devtools-axi fill "$ref" "$4" >/dev/null
    settle
    ;;
  expect)
    [ $# -eq 2 ] || usage
    snapshot | grep -qF -- "$2" || { echo "page does not show: $2" >&2; exit 1; }
    echo "shows: $2"
    ;;
  absent)
    [ $# -eq 2 ] || usage
    if snapshot | grep -qF -- "$2"; then echo "page still shows: $2" >&2; exit 1; fi
    echo "does not show: $2"
    ;;
  snap)
    snapshot
    ;;
  save)
    [ $# -eq 3 ] || usage
    mkdir -p "$state/evidence/$2"
    snapshot >"$state/evidence/$2/$3.aria.txt"
    chrome-devtools-axi screenshot "$state/evidence/$2/$3.png" >/dev/null
    echo "saved $state/evidence/$2/$3"
    ;;
  *) usage ;;
esac
