#!/usr/bin/env bash
# Copies the private Firebase client config into the gitignored build locations.
#
#   scripts/firebase-config.sh [staging|prod|all]   local: from ~/.secrets/hearthly/firebase/<env>/
#   scripts/firebase-config.sh --xcode              Xcode build phase: copy the plist for $APP_ENV into the .app
#
# CI / env vars (take precedence over the files), base64 of the file contents:
#   GOOGLE_SERVICES_STAGING_B64, GOOGLE_SERVICE_INFO_STAGING_B64
#   GOOGLE_SERVICES_PROD_B64,    GOOGLE_SERVICE_INFO_PROD_B64
#
# Destinations (all gitignored):
#   android/app/src/<env>/google-services.json
#   ios/firebase/<env>/GoogleService-Info.plist   (copied into the app by the Xcode phase)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SECRETS="${HEARTHLY_FIREBASE_DIR:-$HOME/.secrets/hearthly/firebase}"

if [[ "${1:-}" == "--xcode" ]]; then
  env_name="${APP_ENV:-}"
  src="$ROOT/ios/firebase/$env_name/GoogleService-Info.plist"
  dest="${BUILT_PRODUCTS_DIR}/${CONTENTS_FOLDER_PATH}/GoogleService-Info.plist"
  if [[ -f "$src" ]]; then
    cp "$src" "$dest"
  else
    echo "warning: $src missing; run scripts/firebase-config.sh $env_name. Firebase will be disabled in this build."
    rm -f "$dest"
  fi
  exit 0
fi

up() { echo "$1" | tr '[:lower:]' '[:upper:]'; }

copy_one() {
  local env_name="$1" kind="$2" file="$3" dest="$4" var="$5"
  mkdir -p "$(dirname "$dest")"
  local b64="${!var:-}"
  if [[ -n "$b64" ]]; then
    printf '%s' "$b64" | base64 --decode > "$dest"
    echo "[firebase] $env_name $kind <- \$$var"
  elif [[ -f "$SECRETS/$env_name/$file" ]]; then
    cp "$SECRETS/$env_name/$file" "$dest"
    echo "[firebase] $env_name $kind <- $SECRETS/$env_name/$file"
  else
    echo "[firebase] $env_name $kind: not found (no \$$var, no $SECRETS/$env_name/$file); skipped" >&2
    return 1
  fi
}

run_env() {
  local e="$1" u missing=0
  u="$(up "$e")"
  copy_one "$e" android google-services.json "$ROOT/android/app/src/$e/google-services.json" "GOOGLE_SERVICES_${u}_B64" || missing=1
  copy_one "$e" ios GoogleService-Info.plist "$ROOT/ios/firebase/$e/GoogleService-Info.plist" "GOOGLE_SERVICE_INFO_${u}_B64" || missing=1
  return $missing
}

target="${1:-all}"
rc=0
case "$target" in
  staging|prod) run_env "$target" || rc=1 ;;
  all) for e in staging prod; do run_env "$e" || true; done ;;
  *) echo "usage: $0 [staging|prod|all|--xcode]" >&2; exit 2 ;;
esac
exit $rc
