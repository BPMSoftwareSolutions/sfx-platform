#!/usr/bin/env bash
set -euo pipefail
image=${1:?Expected a frontend image tag}
context=$(mktemp -d)
container=
cleanup() {
  if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null; fi
  rm -rf -- "$context"
}
trap cleanup EXIT
node --test deploy/frontend/prepare.test.mjs
node deploy/frontend/prepare.mjs "$context/image"
docker build --tag "$image" "$context/image"
container=$(docker run -d -p 127.0.0.1::8080 "$image")
origin=http://$(docker port "$container" 8080/tcp)
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 "$origin/" -o "$context/home"
cmp "$context/home" "$context/image/public/home.html"
curl -fsS "$origin/circuit/explorer" -o "$context/explorer"
cmp "$context/explorer" "$context/image/public/explorer.html"
curl -fsS "$origin/circuit/explorer.js" -o "$context/module"
cmp "$context/module" "$context/image/public/explorer.js"
[[ $(curl -fsS -o /dev/null -w '%{content_type}' "$origin/circuit/flight-client.mjs") == text/javascript* ]]
for route in /sfx/v1/session /api/circuit/v1/runs /circuit/evidence-store.mjs /CIRCUIT/EXPLORER; do
  [[ $(curl -sS -o /dev/null -w '%{http_code}' "$origin$route") == 404 ]]
done
