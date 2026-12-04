#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MOCK_STATE="$(mktemp -d)"
export MOCK_STATE
trap 'rm -rf -- "$MOCK_STATE"' EXIT
export OLD_SHA=1111111111111111111111111111111111111111
export DEPLOY_SHA=2222222222222222222222222222222222222222
export AZURE_DEPLOYMENT_SLOT=staging
export AZURE_BACKEND_APP=backend
export AZURE_FRONTEND_APP=frontend
export AZURE_BACKEND_RESOURCE_GROUP=backend-group
export AZURE_FRONTEND_RESOURCE_GROUP=frontend-group
export BACKEND_URL=https://backend.example
export FRONTEND_URL=https://frontend.example
export BACKEND_IMAGE="registry.azurecr.io/man2o4ah-backend@sha256:$(printf 'a%.0s' {1..64})"
export FRONTEND_PACKAGE="$MOCK_STATE/frontend.zip"
export GITHUB_STEP_SUMMARY="$MOCK_STATE/summary"
touch "$FRONTEND_PACKAGE"

az() {
  printf '%s\n' "$*" >> "$MOCK_STATE/commands"
  local operation="$2 $3" app='' slot=live query='' item previous current
  local -a arguments=("$@")
  for ((i=0; i<${#arguments[@]}; i++)); do
    case "${arguments[i]}" in
      --name) app="${arguments[i+1]}" ;;
      --slot) slot=stage ;;
      --query) query="${arguments[i+1]}" ;;
    esac
  done
  case "$operation" in
    "show --slot")
      if [[ "$query" == state ]]; then cat "$MOCK_STATE/state-$app"
      else printf '%s-staging.azurewebsites.net\n' "$app"; fi
      ;;
    "config appsettings")
      if [[ " $* " == *' list '* ]]; then
        echo /mount/uploads
        return
      fi
      for item in "$@"; do
        if [[ "$item" == STAGING_MODE=* ]]; then
          printf '%s' "${item#*=}" > "$MOCK_STATE/mode-$slot"
        fi
      done
      ;;
    "config storage-account")
      if [[ "$query" != "[?value.mountPath=='/mount/uploads'].{account:value.accountName,share:value.shareName,type:value.type}" ]]; then
        echo 'Azure CLI lists storage mounts as [{name,value,slotSetting}], not a dictionary' >&2
        return 2
      fi
      if [[ "$FAILURE" == mismatched-uploads && "$slot" == stage ]]; then
        echo '[{"account":"uploads","share":"wrong","type":"AzureFiles"}]'
      else
        echo '[{"account":"uploads","share":"shared","type":"AzureFiles"}]'
      fi
      ;;
    "config container") printf '%s' "$DEPLOY_SHA" > "$MOCK_STATE/stage-backend" ;;
    "config set") ;;
    "start --slot") echo Running > "$MOCK_STATE/state-$app" ;;
    "stop --slot") echo Stopped > "$MOCK_STATE/state-$app" ;;
    "deploy --slot") printf '%s' "$DEPLOY_SHA" > "$MOCK_STATE/stage-frontend" ;;
    "deployment slot")
      current="$(cat "$MOCK_STATE/live-$app")"
      if [[ "$FAILURE" == second-swap && "$app" == frontend && "$current" == "$OLD_SHA" ]]; then
        echo 'Injected frontend swap failure' >&2
        return 33
      fi
      if [[ "$FAILURE" == rollback-failure && "$current" == "$DEPLOY_SHA" && "$app" == frontend ]]; then
        echo 'Injected rollback failure' >&2
        return 34
      fi
      previous="$(cat "$MOCK_STATE/stage-$app")"
      printf '%s' "$previous" > "$MOCK_STATE/live-$app"
      printf '%s' "$current" > "$MOCK_STATE/stage-$app"
      if [[ "$FAILURE" == backend-ambiguous && "$app" == backend && "$current" == "$OLD_SHA" ]]; then
        echo 'Injected lost response after successful backend swap' >&2
        return 35
      fi
      ;;
    *) echo "Unexpected Azure command: $*" >&2; return 2 ;;
  esac
}

curl() {
  local url="${!#}" side=live app=backend header=false mode release database=up
  [[ "$url" == *staging.azurewebsites.net* ]] && side=stage
  [[ "$url" == *frontend* ]] && app=frontend
  [[ " $* " == *' --dump-header '* ]] && header=true
  mode="$(cat "$MOCK_STATE/mode-$side")"
  release="$(cat "$MOCK_STATE/$side-backend")"
  if [[ "$FAILURE" == live-unreachable && "$side" == live && "$release" == "$DEPLOY_SHA" ]]; then
    echo 'Injected unavailable live app' >&2
    return 22
  fi
  if [[ "$header" == true ]]; then
    printf 'HTTP/1.1 200 OK\r\nX-Backend-Release: %s\r\nX-Frontend-Release: %s\r\nX-Staging-Mode: %s\r\n\r\n' \
      "$release" "$(cat "$MOCK_STATE/$side-$app")" "$mode"
    return
  fi
  if [[ "$FAILURE" == stage-health && "$side" == stage ]] ||
     [[ "$FAILURE" == live-health && "$side" == live && "$release" == "$DEPLOY_SHA" ]] ||
     [[ "$FAILURE" == resumed-health && "$side" == live && "$release" == "$DEPLOY_SHA" && "$mode" == false ]] ||
     [[ "$FAILURE" == rollback-failure && "$side" == live && "$release" == "$DEPLOY_SHA" ]]; then
    database=down
  fi
  printf '{"status":"ok","database":"%s"}\n' "$database"
}
sleep() { :; }
export -f az curl sleep

for FAILURE in success mismatched-uploads stage-health second-swap backend-ambiguous live-health live-unreachable resumed-health rollback-failure; do
  export FAILURE
  for side in stage live; do
    printf '%s' "$OLD_SHA" > "$MOCK_STATE/$side-backend"
    printf '%s' "$OLD_SHA" > "$MOCK_STATE/$side-frontend"
  done
  echo false > "$MOCK_STATE/mode-live"
  echo true > "$MOCK_STATE/mode-stage"
  echo Stopped > "$MOCK_STATE/state-backend"
  echo Stopped > "$MOCK_STATE/state-frontend"
  : > "$MOCK_STATE/commands"
  : > "$GITHUB_STEP_SUMMARY"
  status=0
  bash "$root/.github/scripts/deploy-slots.sh" > "$MOCK_STATE/log" 2>&1 || status=$?
  if [[ "$FAILURE" == success ]]; then
    [[ "$status" == 0 ]] || { cat "$MOCK_STATE/log"; exit 1; }
    expected="$DEPLOY_SHA"
  else
    [[ "$status" != 0 ]] || { echo "Expected failure: $FAILURE"; exit 1; }
    expected="$OLD_SHA"
  fi
  if [[ "$FAILURE" == rollback-failure ]]; then
    grep -q 'Release recovery incomplete' "$MOCK_STATE/log"
    [[ "$(cat "$MOCK_STATE/live-backend")" == "$OLD_SHA" ]]
    [[ "$(cat "$MOCK_STATE/live-frontend")" == "$DEPLOY_SHA" ]]
    [[ "$(cat "$MOCK_STATE/mode-live")" == true ]]
  else
    [[ "$(cat "$MOCK_STATE/live-backend")" == "$expected" ]] || { cat "$MOCK_STATE/log"; exit 1; }
    [[ "$(cat "$MOCK_STATE/live-frontend")" == "$expected" ]] || { cat "$MOCK_STATE/log"; exit 1; }
    [[ "$(cat "$MOCK_STATE/mode-live")" == false ]]
    [[ "$(cat "$MOCK_STATE/state-backend")" == Stopped ]]
    [[ "$(cat "$MOCK_STATE/state-frontend")" == Stopped ]]
  fi
  if [[ "$FAILURE" == stage-health ]]; then
    ! grep -q 'deployment slot swap' "$MOCK_STATE/commands"
    ! { grep 'STAGING_MODE=true' "$MOCK_STATE/commands" | grep -v -- '--slot staging'; }
  fi
  echo "PASS: slot release $FAILURE"
done
