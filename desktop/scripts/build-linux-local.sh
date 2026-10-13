#!/usr/bin/env bash
set -euo pipefail
desktop_source="$(cd "$(dirname "$0")/.." && pwd)"
build_root="$desktop_source/.linux-build"
export PATH="$build_root/node-v24.19.0-linux-x64/bin:/usr/local/bin:/usr/bin:/bin"
mkdir -p "$build_root/source/desktop"
cp "$desktop_source/package.json" "$desktop_source/pnpm-lock.yaml" "$desktop_source/pnpm-workspace.yaml" "$build_root/source/desktop/"
cp -r "$desktop_source/src" "$desktop_source/resources" "$desktop_source/scripts" "$desktop_source/test" "$build_root/source/desktop/"
cp -r "$desktop_source/vendor/"* "$build_root/source/"
cd "$build_root/source/desktop"
npm exec --yes --package=pnpm@11.25.0 -- pnpm install --frozen-lockfile
node node_modules/electron/install.js
node test/verify.mjs
node test/projects.mjs
node scripts/prepare.mjs
npm exec --yes --package=pnpm@11.25.0 -- pnpm exec electron-builder --linux deb AppImage --x64
