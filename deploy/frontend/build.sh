#!/usr/bin/env bash
set -euo pipefail
image=${1:?Expected a frontend image tag}
context=$(mktemp -d)
container=
cleanup() {
  local status=$?
  if [[ -n "$container" ]]; then
    if (( status != 0 )); then docker logs --tail 30 "$container" >&2; fi
    docker rm -f "$container" >/dev/null
  fi
  rm -rf -- "$context"
}
trap cleanup EXIT
node --test deploy/frontend/*.test.mjs
node --test clients/api/content.test.mjs
node deploy/frontend/prepare.mjs "$context/image"
docker build --build-arg "FRONTEND_REVISION=${GITHUB_SHA:-development}" --tag "$image" "$context/image"
container=$(docker run -d -e SFX_BROWSER_ORIGIN=https://browser.example -p 127.0.0.1::8080 "$image")
origin=http://$(docker port "$container" 8080/tcp)
# Docker can publish the port before the gateway accepts connections, including a
# reset on the first connect. Bound startup on a real response from this image.
status=$(curl -sS --max-time 3 --retry 8 --retry-all-errors --retry-delay 1 --retry-max-time 15 \
  -o "$context/home" -w '%{http_code}' "$origin/")
[[ "$status" == 200 ]]
cmp "$context/home" "$context/image/public/home.html"
curl -sS -D "$context/redirect" -o /dev/null "$origin/circuit?view=linear"
grep -Eiq '^Location: /circuit/explorer\?view=linear[[:space:]]*$' "$context/redirect"
curl -sS -D "$context/protected" -o /dev/null "$origin/circuit/explorer"
grep -Eiq '^Location: /circuit/login\?return=%2Fcircuit%2Fexplorer[[:space:]]*$' "$context/protected"
[[ $(curl -sS -o /dev/null -w '%{http_code}' "$origin/workspace/runs") == 401 ]]
curl -fsS "$origin/circuit/explorer.js" -o "$context/module"
cmp "$context/module" "$context/image/public/explorer.js"
[[ $(curl -fsS -o /dev/null -w '%{content_type}' "$origin/circuit/flight-client.mjs") == text/javascript* ]]
for route in /sfx/v1/session /circuit/evidence-store.mjs /CIRCUIT/EXPLORER; do
  [[ $(curl -sS -o /dev/null -w '%{http_code}' "$origin$route") == 404 ]]
done
