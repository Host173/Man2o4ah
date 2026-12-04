#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/check-deployed-apps.sh"

for name in AZURE_DEPLOYMENT_SLOT AZURE_BACKEND_APP AZURE_BACKEND_RESOURCE_GROUP \
  AZURE_FRONTEND_APP AZURE_FRONTEND_RESOURCE_GROUP BACKEND_URL FRONTEND_URL \
  BACKEND_IMAGE FRONTEND_PACKAGE DEPLOY_SHA; do
  if [[ -z "${!name:-}" ]]; then
    echo "::error::Missing slot release setting: $name"
    exit 1
  fi
done
if [[ "$AZURE_DEPLOYMENT_SLOT" == production ||
      ! "$AZURE_DEPLOYMENT_SLOT" =~ ^[a-z][a-z0-9-]{0,18}$ ||
      ! "$DEPLOY_SHA" =~ ^[a-f0-9]{40}$ ||
      ! "$BACKEND_IMAGE" =~ ^[a-z0-9.-]+/man2o4ah-backend@sha256:[a-f0-9]{64}$ ]]; then
  echo "::error::Invalid slot name, source SHA or immutable ACR image"
  exit 1
fi
test -f "$FRONTEND_PACKAGE"

backend() { az webapp "$@" --resource-group "$AZURE_BACKEND_RESOURCE_GROUP" --name "$AZURE_BACKEND_APP"; }
frontend() { az webapp "$@" --resource-group "$AZURE_FRONTEND_RESOURCE_GROUP" --name "$AZURE_FRONTEND_APP"; }
swap_backend() { backend deployment slot swap --slot "$AZURE_DEPLOYMENT_SLOT" --target-slot production --output none; }
swap_frontend() { frontend deployment slot swap --slot "$AZURE_DEPLOYMENT_SLOT" --target-slot production --output none; }
set_live_mode() { backend config appsettings set --slot-settings "STAGING_MODE=$1" --output none; }
stop_staging() {
  local failed=0
  backend stop --slot "$AZURE_DEPLOYMENT_SLOT" --output none || failed=1
  frontend stop --slot "$AZURE_DEPLOYMENT_SLOT" --output none || failed=1
  return "$failed"
}

live_uploads="$(backend config storage-account list --query \
  "[?value.mountPath=='/mount/uploads'].{account:value.accountName,share:value.shareName,type:value.type}" --output json)"
stage_uploads="$(backend config storage-account list --slot "$AZURE_DEPLOYMENT_SLOT" --query \
  "[?value.mountPath=='/mount/uploads'].{account:value.accountName,share:value.shareName,type:value.type}" --output json)"
LIVE_UPLOADS="$live_uploads" STAGE_UPLOADS="$stage_uploads" node --input-type=module -e '
  import assert from "node:assert/strict";
  const live = JSON.parse(process.env.LIVE_UPLOADS);
  const stage = JSON.parse(process.env.STAGE_UPLOADS);
  assert.equal(live.length, 1, "Live backend needs one shared upload mount at /mount/uploads");
  assert.equal(live[0].type, "AzureFiles");
  assert.ok(live[0].account && live[0].share);
  assert.deepEqual(stage, live, "Backend slots must use the same Azure Files upload share");
'
if [[ "$(backend config appsettings list --query "[?name=='UPLOAD_DIR'].value | [0]" --output tsv)" != /mount/uploads ]]; then
  echo "::error::Migrate and verify the live upload directory before enabling slot deployment"
  exit 1
fi

backend_host="$(backend show --slot "$AZURE_DEPLOYMENT_SLOT" --query defaultHostName --output tsv)"
frontend_host="$(frontend show --slot "$AZURE_DEPLOYMENT_SLOT" --query defaultHostName --output tsv)"
for host in "$backend_host" "$frontend_host"; do
  if [[ ! "$host" =~ ^[a-zA-Z0-9.-]+\.azurewebsites\.net$ ]]; then
    echo "::error::Staging slots must already exist and expose valid App Service host names"
    exit 1
  fi
done
stage_backend="https://$backend_host"
stage_frontend="https://$frontend_host"
if [[ "$(backend show --slot "$AZURE_DEPLOYMENT_SLOT" --query state --output tsv)" != Stopped ||
      "$(frontend show --slot "$AZURE_DEPLOYMENT_SLOT" --query state --output tsv)" != Stopped ]]; then
  echo "::error::Both staging slots must be stopped before a release; inspect any unfinished release first"
  exit 1
fi
previous="$(release_header "$BACKEND_URL/api/health" x-backend-release)"
if [[ ! "$previous" =~ ^[a-f0-9]{40}$ ]]; then
  echo "::error::Bootstrap the live apps once with this release-aware runtime before enabling slot deployment"
  exit 1
fi
check_apps "$BACKEND_URL" "$FRONTEND_URL" "$previous" false

quiesced=false
backend_attempted=false
frontend_attempted=false
backend_promoted=false
frontend_promoted=false
staging_touched=false

restore_app() {
  local kind="$1" url="$2" header="$3" current promoted
  promoted="${kind}_promoted"
  if [[ "${!promoted}" == true ]]; then
    current="$DEPLOY_SHA"
  else
    current="$(release_header "$url" "$header")" || {
      echo "::error::Cannot determine $kind slot swap outcome; manual recovery required"
      return 1
    }
  fi
  if [[ "$current" == "$DEPLOY_SHA" ]]; then
    staging_touched=true
    "$kind" start --slot "$AZURE_DEPLOYMENT_SLOT" --output none || return 1
    "swap_$kind" || {
      echo "::error::Failed to roll back $kind; manual recovery required"
      return 1
    }
  elif [[ "$current" != "$previous" ]]; then
    echo "::error::Unexpected $kind release after swap failure; refusing a blind second swap"
    return 1
  fi
}

finish() {
  local status=$? failed=0 safe_rollback=true
  trap - EXIT INT TERM
  if [[ "$status" -ne 0 ]]; then
    echo "::error::Slot release failed; checking which apps require rollback"
    if [[ "$quiesced" == true ]]; then
      set_live_mode true || {
        echo "::error::Cannot pause live integrations for safe rollback"
        failed=1
        safe_rollback=false
      }
    fi
    if [[ "$frontend_attempted" == true && "$safe_rollback" == true ]]; then
      restore_app frontend "$FRONTEND_URL/" x-frontend-release || failed=1
    fi
    if [[ "$backend_attempted" == true && "$safe_rollback" == true ]]; then
      restore_app backend "$BACKEND_URL/api/health" x-backend-release || failed=1
    fi
  fi
  if [[ "$staging_touched" == true && "$failed" == 0 ]]; then
    stop_staging || {
      echo "::error::Could not stop both staging slots; leaving live integrations paused if already paused"
      failed=1
    }
  fi
  if [[ "$quiesced" == true && "$failed" == 0 ]]; then
    set_live_mode false || {
      echo "::error::Could not restore live background jobs/integrations"
      failed=1
    }
    if [[ "$failed" == 0 ]]; then
      check_apps "$BACKEND_URL" "$FRONTEND_URL" "$previous" false || failed=1
    fi
  fi
  if [[ "$failed" != 0 ]]; then
    echo "::error::Release recovery incomplete; inspect both apps before another release"
    status=1
  fi
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    printf '## Slot release\n\nCandidate: `%s`\n\nPrevious: `%s`\n\nExit status: `%s`\n' \
      "$DEPLOY_SHA" "$previous" "$status" >> "$GITHUB_STEP_SUMMARY"
  fi
  exit "$status"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

staging_touched=true
backend config appsettings set --slot "$AZURE_DEPLOYMENT_SLOT" \
  --slot-settings STAGING_MODE=true "FRONTEND_URL=$stage_frontend" \
  --settings NODE_ENV=production PORT=8080 WEBSITES_PORT=8080 \
  WEBSITES_ENABLE_APP_SERVICE_STORAGE=true UPLOAD_DIR=/mount/uploads --output none
frontend config appsettings set --slot "$AZURE_DEPLOYMENT_SLOT" \
  --slot-settings "BACKEND_URL=$stage_backend" \
  --settings NODE_ENV=production SCM_DO_BUILD_DURING_DEPLOYMENT=false \
  ENABLE_COMPONENT_PREVIEW=0 --output none
backend config set --slot "$AZURE_DEPLOYMENT_SLOT" --startup-file 'node dist/main.js' --output none
frontend config set --slot "$AZURE_DEPLOYMENT_SLOT" \
  --startup-file 'env HOSTNAME=0.0.0.0 node server.js' --output none
backend config container set --slot "$AZURE_DEPLOYMENT_SLOT" \
  --container-image-name "$BACKEND_IMAGE" --output none
backend start --slot "$AZURE_DEPLOYMENT_SLOT" --output none
frontend start --slot "$AZURE_DEPLOYMENT_SLOT" --output none
frontend deploy --slot "$AZURE_DEPLOYMENT_SLOT" --type zip \
  --src-path "$FRONTEND_PACKAGE" --clean true --restart true --output none
check_apps "$stage_backend" "$stage_frontend" "$DEPLOY_SHA" true

# Pause live jobs too: swap warm-up applies the target's sticky settings to staging.
quiesced=true
set_live_mode true
check_apps "$BACKEND_URL" "$FRONTEND_URL" "$previous" true
backend_attempted=true
swap_backend
backend_promoted=true
frontend_attempted=true
swap_frontend
frontend_promoted=true
check_apps "$BACKEND_URL" "$FRONTEND_URL" "$DEPLOY_SHA" true
stop_staging
staging_touched=false
set_live_mode false
check_apps "$BACKEND_URL" "$FRONTEND_URL" "$DEPLOY_SHA" false
quiesced=false
