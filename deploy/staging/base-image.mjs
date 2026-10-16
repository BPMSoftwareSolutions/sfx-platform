import assert from 'node:assert/strict';
import fs from 'node:fs';

export const baseImage = JSON.parse(fs.readFileSync(new URL('./base-image.json', import.meta.url)));
const azure = JSON.parse(fs.readFileSync(new URL('../../infra/azure.json', import.meta.url)));
export function validateBaseImage(selection = baseImage) {
  assert.match(selection.source, /^docker\.io\/library\/node:[^\s@]+@sha256:[a-f0-9]{64}$/, 'Pinned public Node source required');
  assert.equal(selection.mirror, selection.source.replace('docker.io/library/node:', `${azure.registryServer}/sidefx/base/node:`),
    'The registry mirror must preserve the selected Node version and digest');
  return selection;
}
export function packagedBase(dockerfile) {
  const selection = validateBaseImage();
  assert(dockerfile.split(/\r?\n/).includes('FROM ' + selection.mirror), 'Dockerfile must use the selected registry mirror');
  return selection;
}
// Previous accepted manifests used Docker Hub. Retain that historical policy;
// new packages must use the exact selection above, including its source digest.
export function pinnedNodeBase(value) {
  if (typeof value !== 'string') return false;
  const prefix = `${azure.registryServer}/sidefx/base/`;
  const name = value.startsWith(prefix) ? value.slice(prefix.length) : value;
  return /^node:[^\s@]+@sha256:[a-f0-9]{64}$/.test(name);
}
