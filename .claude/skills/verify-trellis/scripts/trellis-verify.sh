#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "usage: trellis-verify.sh up web|engine | doctor | down | state-dir" >&2
  exit 2
}

unreachable_port=9

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh disable=SC2154
source "$here"/common.sh

refuse_hosted_supabase() {
  case "$supabase_url" in
    http://127.0.0.1:* | http://localhost:*) ;;
    *)
      echo "refusing: TRELLIS_VERIFY_SUPABASE_URL is $supabase_url, which is not this machine. Verification never touches a hosted project." >&2
      return 1
      ;;
  esac
}

port_busy() {
  ss -ltn "sport = :$1" | tail -n +2 | grep -q .
}

alive() {
  [ -f "$state/$1.pid" ] && kill -0 "$(cat "$state/$1.pid")" 2>/dev/null
}

start_detached() {
  local name="$1"
  shift
  setsid "$@" >"$state/$name.log" 2>&1 &
  echo "$!" >"$state/$name.pid"
}

link_web_runtime() {
  local app_modules="$repo/apps/app/node_modules"
  local store="$repo/node_modules/.pnpm/node_modules"
  for package in react-native-web react-dom; do
    if [ ! -e "$app_modules/$package" ]; then
      ln -s "$store/$package" "$app_modules/$package"
      echo "$app_modules/$package" >>"$state/links.list"
    fi
  done
}

wait_for_http() {
  local url="$1" deadline=$((SECONDS + warm_seconds))
  until [ "$(curl -s -o /dev/null -w '%{http_code}' "$url" || true)" = 200 ]; do
    if ! alive "$2"; then
      echo "$2 exited before it was ready" >&2
      tail -n 20 "$state/$2.log" >&2
      exit 1
    fi
    if [ "$SECONDS" -ge "$deadline" ]; then
      echo "not ready after ${warm_seconds}s: $url" >&2
      tail -n 20 "$state/${2}.log" >&2
      exit 1
    fi
    sleep 2
  done
}

export_web() {
  rm -rf "$state/web-dist"
  (
    cd "$repo/apps/app"
    export CI=1 EXPO_NO_TELEMETRY=1
    export EXPO_PUBLIC_SUPABASE_URL="$supabase_url"
    export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$publishable_key"
    export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="verify-web.apps.googleusercontent.com"
    export EXPO_PUBLIC_ENGINE_URL="http://127.0.0.1:$engine_port"
    export EXPO_PUBLIC_POSTHOG_KEY="phc_verify_unset" EXPO_PUBLIC_POSTHOG_HOST="http://127.0.0.1:$unreachable_port"
    # Metro's transform cache does not key on these values, so a warm cache bakes in another build's env.
    export TMPDIR="$state/tmp"
    mkdir -p "$TMPDIR"
    ./node_modules/.bin/expo export --platform web --clear --output-dir "$state/web-dist" >"$state/web-export.log" 2>&1
  ) || { echo "web export failed" >&2; tail -n 20 "$state/web-export.log" >&2; exit 1; }
}

up_web() {
  refuse_hosted_supabase
  alive web && { echo "web already up (pid $(cat "$state/web.pid"))"; return; }
  port_busy "$web_port" && { echo "port $web_port is owned by something this run did not start" >&2; exit 1; }
  link_web_runtime
  export_web
  start_detached web python3 -m http.server "$web_port" --bind 127.0.0.1 --directory "$state/web-dist"
  wait_for_http "http://127.0.0.1:$web_port/" web
  echo "web ready at http://127.0.0.1:$web_port/ (pid $(cat "$state/web.pid"))"
}

up_engine() {
  refuse_hosted_supabase
  alive engine && { echo "engine already up (pid $(cat "$state/engine.pid"))"; return; }
  port_busy "$engine_port" && { echo "port $engine_port is owned by something this run did not start" >&2; exit 1; }
  (
    cd "$repo"
    export PORT="$engine_port" SUPABASE_URL="$supabase_url" SUPABASE_SECRET_KEY="$secret_key"
    export TRELLIS_SENSOR_SECRET_KEY="$sensor_key"
    start_detached engine pnpm engine:dev
  )
  wait_for_http "http://127.0.0.1:$engine_port/api/inngest" engine
  echo "engine ready at http://127.0.0.1:$engine_port/api/inngest (pid $(cat "$state/engine.pid"))"
}

doctor() {
  local failed=0
  check() {
    if "${@:2}" >/dev/null 2>&1; then echo "ok    $1"; else echo "FAIL  $1"; failed=1; fi
  }
  note() {
    if "${@:2}" >/dev/null 2>&1; then echo "ok    $1"; else echo "warn  $1: no"; fi
  }
  echo "repo $repo"
  echo "state $state"
  echo "branch $(git -C "$repo" rev-parse --abbrev-ref HEAD) commit $(git -C "$repo" rev-parse --short HEAD)"
  check "supabase url is this machine ($supabase_url)" refuse_hosted_supabase
  check "chrome-devtools-axi on PATH" command -v chrome-devtools-axi
  note "docker reachable (only a local Supabase stack needs it)" docker info
  note "supabase CLI on PATH (only a local Supabase stack needs it)" command -v supabase
  if [ -f "$state/web.pid" ]; then
    check "web process $(cat "$state/web.pid") alive" alive web
    check "web answers on $web_port" curl -sf "http://127.0.0.1:$web_port/"
    check "web port owned by our process group" owned_by_us web "$web_port"
  else
    echo "info  web not started by this run"
  fi
  if [ -f "$state/engine.pid" ]; then
    check "engine process $(cat "$state/engine.pid") alive" alive engine
    check "engine answers on $engine_port" curl -sf "http://127.0.0.1:$engine_port/api/inngest"
    check "engine port owned by our process group" owned_by_us engine "$engine_port"
  else
    echo "info  engine not started by this run"
  fi
  return "$failed"
}

owned_by_us() {
  local group listener
  group="$(ps -o pgid= -p "$(cat "$state/$1.pid")" | tr -d ' ')"
  for listener in $(ss -ltnp "sport = :$2" | grep -o 'pid=[0-9]*' | cut -d= -f2); do
    [ "$(ps -o pgid= -p "$listener" | tr -d ' ')" = "$group" ] && return 0
  done
  return 1
}

stop_one() {
  if alive "$1"; then
    kill -- "-$(cat "$state/$1.pid")" 2>/dev/null || kill "$(cat "$state/$1.pid")" 2>/dev/null || true
    echo "stopped $1"
  fi
  rm -f "$state/$1.pid"
}

down() {
  stop_one web
  stop_one engine
  CHROME_DEVTOOLS_AXI_SESSION="$browser_session" chrome-devtools-axi stop >/dev/null 2>&1 || true
  if [ -f "$state/links.list" ]; then
    while read -r link; do rm -f "$link"; done <"$state/links.list"
    rm -f "$state/links.list"
  fi
  echo "kept evidence in $state/evidence"
}

case "${1:-}" in
  up)
    case "${2:-}" in
      web) up_web ;;
      engine) up_engine ;;
      *) usage ;;
    esac
    ;;
  doctor) doctor ;;
  down) down ;;
  state-dir) echo "$state" ;;
  *) usage ;;
esac
