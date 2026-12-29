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
# The one shell holds in both apps: every cell of each app's recorded pages (docs/app-parity/observed) holds.
node --test live-circuit/circuit/shell-parity.test.mjs
node deploy/frontend/prepare.mjs "$context/image"
build_args=(--build-arg "FRONTEND_REVISION=${GITHUB_SHA:-development}" --tag "$image" "$context/image")
if ! docker build "${build_args[@]}" 2>&1 | tee "$context/build.log"; then
  # Some hosted runners send expired credentials for the public Node image.
  # Retry that pull once with an empty client config. Keep the digest pin and
  # leave the runner's Docker configuration and subsequent publication alone.
  [[ ${GITHUB_ACTIONS:-} == true ]] &&
    grep -Fq 'docker.io/library/node:' "$context/build.log" &&
    grep -Eq 'auth\.docker\.io/token.*401 Unauthorized' "$context/build.log" || exit 1
  mkdir "$context/public-pull"
  docker --config "$context/public-pull" build "${build_args[@]}"
fi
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
[[ $(curl -fsS -o /dev/null -w '%{content_type}' "$origin/circuit/maintenance-model.mjs") == text/javascript* ]]
# A module is served as its file was prepared. One that stands as SEJ has no file of its own: its address answers the script that opens its
# document, and the document, with each part it is kept in, is served as prepared.
served_module() {
  local entry=$1 document
  [[ $(curl -fsS -o "$context/served-module" -w '%{content_type}' "$origin/circuit/$entry.js") == text/javascript* ]]
  if [[ -f "$context/image/public/$entry.js" ]]; then
    cmp "$context/served-module" "$context/image/public/$entry.js"
    return
  fi
  node --input-type=module - "$context" "$entry" > "$context/served-documents" <<'NODE'
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [context, entry] = process.argv.slice(2);
const { CIRCUIT_FILES } = await import(pathToFileURL(path.join(context, 'image/live-circuit/circuit/web-assets.mjs')).href);
const [file, , adapter] = CIRCUIT_FILES.get('/circuit/' + entry + '.js');
assert.equal(file, entry + '.sej.json');
assert.ok(adapter);
assert.deepEqual(await readFile(path.join(context, 'served-module')), adapter);
const { parts = [] } = JSON.parse(await readFile(path.join(context, 'image/public', file), 'utf8'));
console.log([file, ...parts].join('\n'));
NODE
  while read -r document; do
    curl -fsS "$origin/circuit/$document" -o "$context/served-document"
    cmp "$context/served-document" "$context/image/public/$document"
  done < "$context/served-documents"
}
# Maintenance (its three ways in), the API catalogue, the coding agent, Foundry, verification and Run analysis are served in the browser as in the desktop: each behind
# sign-in, with its page's module and its registry as prepared.
for page in maintenance ontology mcp api-catalogue agent estate-foundry verification run-analysis; do
  curl -sS -D "$context/$page" -o /dev/null "$origin/circuit/$page"
  grep -Eiq "^Location: /circuit/login\?return=%2Fcircuit%2F$page[[:space:]]*$" "$context/$page"
done
for part in workbench api-catalogue agent estate-foundry verification run-analysis; do
  served_module "$part/js/page"
  curl -fsS "$origin/circuit/$part/registry.json" -o "$context/$part-registry"
  cmp "$context/$part-registry" "$context/image/public/$part/registry.json"
done
# The one shell's other places are served at their addresses, each on the place page: those that need a session
# (Projects, Services) behind sign-in, and those that need none (Providers, Build, Workspace) signed out, as in the
# desktop. The shell's status reads the gateway's own health.
curl -sS -D "$context/section" -o /dev/null "$origin/circuit/projects/portfolio"
grep -Eiq '^Location: /circuit/login\?return=%2Fcircuit%2Fprojects%2Fportfolio[[:space:]]*$' "$context/section"
curl -sS -D "$context/place" -o /dev/null "$origin/circuit/services"
grep -Eiq '^Location: /circuit/login\?return=%2Fcircuit%2Fservices[[:space:]]*$' "$context/place"
for place in providers build workspace; do
  curl -fsS "$origin/circuit/$place" -o "$context/open-place"
  cmp "$context/open-place" "$context/image/public/place.html"
done
for entry in login place; do served_module "$entry"; done
curl -fsS "$origin/healthz" | grep -q '"status":"ok"'
for route in /sfx/v1/session /circuit/evidence-store.mjs /CIRCUIT/EXPLORER; do
  [[ $(curl -sS -o /dev/null -w '%{http_code}' "$origin$route") == 404 ]]
done
