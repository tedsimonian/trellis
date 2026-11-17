#!/usr/bin/env bash
# shellcheck disable=SC2034
repo="$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"
slot="$(printf '%s' "$repo" | cksum | cut -d' ' -f1)"
state="${TRELLIS_VERIFY_DIR:-/tmp/trellis-verify-$slot}"
web_port="${TRELLIS_VERIFY_WEB_PORT:-8091}"
engine_port="${TRELLIS_VERIFY_ENGINE_PORT:-3910}"
supabase_url="${TRELLIS_VERIFY_SUPABASE_URL:-http://127.0.0.1:54321}"
publishable_key="${TRELLIS_VERIFY_PUBLISHABLE_KEY:-sb_publishable_verify_unset}"
secret_key="${TRELLIS_VERIFY_SECRET_KEY:-sb_secret_verify_unset}"
sensor_key="$(head -c 32 /dev/urandom | base64)"
warm_seconds=60
browser_session="trellis-verify-$slot"

mkdir -p "$state/evidence"
