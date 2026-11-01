#!/usr/bin/env bash
set -euo pipefail
app=$1
image=$2
revision=$3
group=sidefx_group
previous=$(az webapp config show -g "$group" -n "$app" --query linuxFxVersion -o tsv --only-show-errors)
[[ "$previous" == DOCKER\|*@sha256:* && "$image" == *@sha256:* ]]
bind() { az webapp config set -g "$group" -n "$app" --linux-fx-version "$1" -o none --only-show-errors; }
bind "DOCKER|$image"
# Wait for this revision on the public hostname, including its protected-page boundary.
origin="https://$app.azurewebsites.net"
for ((attempt=0; attempt<40; attempt++)); do
  headers=$(curl --silent --max-time 8 --dump-header - --output /dev/null "$origin/circuit/explorer") || headers=''
  if grep -Eiq "^x-sfx-frontend-revision: $revision[[:space:]]*$" <<< "$headers" &&
     grep -Eiq '^HTTP/[^ ]+ 303' <<< "$headers" &&
     grep -Eiq '^location: /circuit/login\?return=%2Fcircuit%2Fexplorer[[:space:]]*$' <<< "$headers"; then
    exit 0
  fi
  sleep 3
done
current=$(az webapp config show -g "$group" -n "$app" --query linuxFxVersion -o tsv --only-show-errors)
if [[ "$current" == "DOCKER|$image" ]]; then bind "$previous"; fi
echo 'Frontend revision did not serve the protected page redirect' >&2
exit 1
