#!/usr/bin/env bash
set -euo pipefail

release_header() {
  local headers
  headers="$(curl --fail --silent --show-error --connect-timeout 10 --max-time 30 \
    --dump-header - --output /dev/null "$1")" || return 1
  printf '%s\n' "$headers" | tr -d '\r' |
    awk -v name="$2" 'tolower($1) == tolower(name) ":" { value=$2 } END { print value }'
}

check_apps() {
  local backend="$1" frontend="$2" expected="$3" mode="${4:-}" attempt
  for attempt in {1..12}; do
    if
      curl --fail --silent --show-error --connect-timeout 10 --max-time 30 "$backend/api/health" |
        node --input-type=module -e '
          import assert from "node:assert/strict";
          let body = "";
          for await (const chunk of process.stdin) body += chunk;
          const health = JSON.parse(body);
          assert.equal(health.status, "ok");
          assert.equal(health.database, "up");
        ' &&
      curl --fail --silent --show-error --connect-timeout 10 --max-time 30 "$frontend/api/health" |
        node --input-type=module -e '
          import assert from "node:assert/strict";
          let body = "";
          for await (const chunk of process.stdin) body += chunk;
          const health = JSON.parse(body);
          assert.equal(health.status, "ok");
          assert.equal(health.database, "up");
        ' &&
      [[ "$(release_header "$backend/api/health" x-backend-release)" == "$expected" ]] &&
      [[ "$(release_header "$frontend/api/health" x-backend-release)" == "$expected" ]] &&
      [[ "$(release_header "$frontend/" x-frontend-release)" == "$expected" ]] &&
      { [[ -z "$mode" ]] || [[ "$(release_header "$backend/api/health" x-staging-mode)" == "$mode" ]]; }
    then
      return 0
    fi
    if [[ "$attempt" -lt 12 ]]; then sleep 10; fi
  done
  echo "::error::Release health or source-SHA verification failed for $backend and $frontend"
  return 1
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  check_apps "$@"
fi
