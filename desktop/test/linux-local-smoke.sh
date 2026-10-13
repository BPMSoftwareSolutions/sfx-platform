#!/usr/bin/env bash
set -euo pipefail
desktop_source="$(cd "$(dirname "$0")/.." && pwd)"
build_root="$desktop_source/.linux-build"
export PATH="$build_root/node-v24.19.0-linux-x64/bin:/usr/local/bin:/usr/bin:/bin"
cd "$build_root/libraries"
for archive in *.deb; do dpkg-deb -x "$archive" root; done
export LD_LIBRARY_PATH="$build_root/libraries/root/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
cd "$build_root/source/desktop"
cp "$desktop_source/test/desktop.mjs" test/desktop.mjs
export ELECTRON_ENABLE_LOGGING=1
ldd node_modules/electron/dist/electron | grep 'not found' && exit 1
node test/desktop.mjs
