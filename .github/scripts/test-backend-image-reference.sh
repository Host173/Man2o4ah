#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
publish_step="$(awk '
  /^      - name: Publish backend image$/ { in_step = 1; next }
  in_step && /^      - / { exit }
  in_step && /^        run: \|$/ { in_run = 1; next }
  in_run { sub(/^          /, ""); print }
' "$root/.github/workflows/cd.yml")"
if [[ -z "$publish_step" ]]; then
  echo "Could not find the CD image publication run block" >&2
  exit 1
fi

export AZURE_CONTAINER_REGISTRY=example
export AZURE_CONTAINER_REGISTRY_RESOURCE_GROUP=example-group
export DEPLOY_SHA=1111111111111111111111111111111111111111
export TEST_REGISTRY=example.azurecr.io
valid_digest="sha256:$(printf 'a%.0s' {1..64})"
export TEST_DIGEST="$valid_digest"
export TEST_LOOKUP_FAILURE=0
GITHUB_OUTPUT="$(mktemp)"
run_log="$(mktemp)"
export GITHUB_OUTPUT
trap 'rm -f -- "$GITHUB_OUTPUT" "$run_log"' EXIT

az() {
  case "$1 $2" in
    "acr show") printf '%s\n' "$TEST_REGISTRY" ;;
    "acr login") ;;
    *) echo "Unexpected Azure command: $*" >&2; return 2 ;;
  esac
}

docker() {
  case "$1" in
    tag|push) ;;
    inspect) printf 'man2o4ah-backend@%s\n' "$TEST_DIGEST" ;;
    buildx)
      if [[ "$2 $3" != "imagetools inspect" || "$4" != "$TEST_REGISTRY/man2o4ah-backend:$DEPLOY_SHA" ]]; then
        echo "Unexpected registry lookup: $*" >&2
        return 2
      fi
      if [[ "$TEST_LOOKUP_FAILURE" == 1 ]]; then
        echo "Registry digest lookup failed" >&2
        return 23
      fi
      printf '%s\n' "$TEST_DIGEST"
      ;;
    *) echo "Unexpected Docker command: $*" >&2; return 2 ;;
  esac
}
export -f az docker

if ! bash -e -o pipefail -c "$publish_step" >"$run_log" 2>&1; then
  cat "$run_log" >&2
  exit 1
fi
expected="reference=$TEST_REGISTRY/man2o4ah-backend@$TEST_DIGEST"
actual="$(cat "$GITHUB_OUTPUT")"
if [[ "$actual" != "$expected" ]]; then
  printf 'Expected: %s\nActual:   %s\n' "$expected" "$actual" >&2
  exit 1
fi
echo "PASS: deploy the pushed ACR digest, not a local unqualified RepoDigest"

for failure in empty-digest malformed-digest registry-error; do
  : >"$GITHUB_OUTPUT"
  TEST_DIGEST="$valid_digest"
  case "$failure" in
    empty-digest) TEST_DIGEST="" ;;
    malformed-digest) TEST_DIGEST="not-a-digest" ;;
    registry-error) TEST_LOOKUP_FAILURE=1 ;;
  esac
  if bash -e -o pipefail -c "$publish_step" >"$run_log" 2>&1; then
    echo "Expected publication to fail for $failure" >&2
    exit 1
  fi
  if [[ -s "$GITHUB_OUTPUT" ]]; then
    echo "Publication emitted a deployment reference for $failure" >&2
    exit 1
  fi
  echo "PASS: reject $failure without emitting a deployment reference"
done
