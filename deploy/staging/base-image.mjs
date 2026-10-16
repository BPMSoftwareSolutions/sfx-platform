import assert from 'node:assert/strict';
import fs from 'node:fs';
import { classified } from './common.mjs';

export const baseImage = JSON.parse(fs.readFileSync(new URL('./base-image.json', import.meta.url)));
const azure = JSON.parse(fs.readFileSync(new URL('../../infra/azure.json', import.meta.url)));
export function validateBaseImage(selection = baseImage) {
  assert.match(selection.source, /^docker\.io\/library\/node:[^\s@]+@sha256:[a-f0-9]{64}$/, 'Pinned public Node source required');
  assert.equal(selection.mirror, selection.source.replace('docker.io/library/node:', `${azure.registryServer}/sidefx/base/node:`),
    'The registry mirror must preserve the selected Node version and digest');
  return selection;
}
// ACR reads the mirror by tag or by manifest digest. A tag@digest operand is
// "not found" (Azure CLI exit 3) even when both exist; release 38832631556
// failed that way with a correctly imported and locked mirror.
export function mirrorReferences(selection = baseImage) {
  const [tag, digest] = validateBaseImage(selection).mirror.slice(azure.registryServer.length + 1).split('@');
  return { tag, manifest: tag.slice(0, tag.lastIndexOf(':')) + '@' + digest, digest };
}
// The operator imports and locks the mirror outside the release transaction.
// The tag must name the selected digest, and both tag and manifest must refuse
// writes and deletes, before the release reads or locks the slot.
export async function verifyBaseMirror(az, registry = azure.registryName, selection = baseImage) {
  const { tag, manifest, digest } = mirrorReferences(selection);
  const refuse = (code, detail) => {
    throw classified('changed-input', code, `${detail}; prepare the mirror as docs/automatic-staging-deployment.md describes`);
  };
  const show = async image => {
    try { return await az(['acr', 'repository', 'show', '-n', registry, '--image', image]); }
    catch (error) { if (error.exitCode === 3) refuse('BASE_MIRROR_MISSING', `${image} is not in ${registry}`); throw error; }
  };
  const tagged = await show(tag), stored = await show(manifest);
  if (tagged?.digest !== digest) refuse('BASE_MIRROR_CHANGED', `${tag} names ${tagged?.digest}, not the selected ${digest}`);
  if (stored?.digest !== digest) refuse('BASE_MIRROR_CHANGED', `${manifest} returned ${stored?.digest}`);
  for (const [image, metadata] of [[tag, tagged], [manifest, stored]]) {
    const attributes = metadata.changeableAttributes;
    if (attributes?.writeEnabled !== false || attributes?.deleteEnabled !== false)
      refuse('BASE_MIRROR_UNLOCKED', `${image} must have write and delete disabled`);
  }
  return { ...selection, digest, tag: { reference: tag, attributes: tagged.changeableAttributes },
    manifest: { reference: manifest, attributes: stored.changeableAttributes } };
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
