#!/usr/bin/env node
// Declared-region host conformance:
//   node live-circuit/circuit/verify-region.mjs
// The host contract, checked by behavior through a fixture observer over the
// release's own provider selection (SFX_UI_PROVIDER_SELECTION, default
// deploy/staging/ui-provider-selection.json) and the selected packages
// (SFX_UI_PROVIDER_DIR, the checkout of the commit that selection pins):
//   * every selected slot is served through its selected provider's
//     ui.region.load as a ui-region-content.v1 candidate that conforms, carries
//     the selected binding and survives independent digest recomputation;
//   * a tampered candidate is refused by its digests;
//   * unknown and malformed requests, an unconfigured selection and an
//     unreadable provider are refused by name, never substituted.
// What each provider serves (its region identities, asset layout and blueprint
// correspondence) is that provider's own test in sfx-providers, and version
// selection is verify-provider-selection.mjs; neither is asserted here. A
// missing provider directory is a configuration error, never reduced coverage.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGION_OPERATION, REGION_REQUEST_CONTRACT, REGION_CONTENT_CONTRACT, validateRegionContent, verifyRegionDigests, readingFailure } from './region-runtime.js';
import { readSelection } from './region-host.mjs';
import { startAuthenticatedFixtureObserver as startFixtureObserver, fixtureFetch as fetch } from './fixture-observer.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const providerDirectory = process.env.SFX_UI_PROVIDER_DIR ? path.resolve(process.env.SFX_UI_PROVIDER_DIR) : null;
const selectionFile = path.resolve(process.env.SFX_UI_PROVIDER_SELECTION ?? path.join(repoRoot, 'deploy', 'staging', 'ui-provider-selection.json'));
if (!providerDirectory || !existsSync(providerDirectory)) {
  console.error('REGION_PROVIDER_FIXTURE_REQUIRED: set SFX_UI_PROVIDER_DIR to the providers directory of the commit the selection pins');
  process.exit(2);
}
const { slots } = readSelection(selectionFile);

const checks = [];
function record(name, pass, detail) {
  const entry = { name, pass: Boolean(pass), detail: detail ?? '' };
  checks.push(entry);
  console.log(`${entry.pass ? 'PASS' : 'FAIL'} ${name}${entry.detail ? ` · ${entry.detail}` : ''}`);
}
async function guard(name, work) {
  try { const result = await work(); record(name, result?.pass, result?.detail); }
  catch (error) { record(name, false, `unavailable · ${error?.message ?? error}`); }
}
async function withObserver(settings, work) {
  const observer = await startFixtureObserver(settings);
  try { return await work(observer.base); } finally { observer.stop(); }
}
const regionPath = (base, regionId, contractId = REGION_REQUEST_CONTRACT) =>
  `${base}/api/circuit/v1/region?${new URLSearchParams(regionId === null ? { contractId } : { contractId, regionId })}`;
const read = async url => { const response = await fetch(url); return { status: response.status, body: await response.json() }; };

// Static security policy on the shell's region runtime: it builds DOM through
// its allowlist only, never through markup or code evaluation.
const runtimeSource = await readFile(new URL('./region-runtime.js', import.meta.url), 'utf8');
record('region-runtime-safety', !runtimeSource.includes('innerHTML') && !runtimeSource.includes('document.write')
  && !/\beval\s*\(/.test(runtimeSource) && !runtimeSource.includes('new Function'), 'no innerHTML, document.write, eval or new Function');

await guard('region-reading-failure-mapping', async () => {
  const held = readingFailure({ ok: false, status: 404, body: { disposition: 'HELD', candidate: null, findings: [{ code: 'UI_REGION_UNKNOWN', path: '$.regionId', message: 'unknown' }] } });
  const unreadable = readingFailure({ ok: false, status: 0, body: null, error: 'route down' });
  const authored = readingFailure({ ok: true, status: 200, body: { disposition: 'AUTHORED', candidate: { contractId: REGION_CONTENT_CONTRACT }, findings: [] } });
  return { pass: held?.code === 'UI_REGION_UNKNOWN' && unreadable?.code === 'UI_REGION_PROVIDER_UNREADABLE' && authored === null,
    detail: `held=${held?.code} unreadable=${unreadable?.code} authored=${authored === null ? 'accepted' : 'refused'}` };
});

const selected = { SFX_UI_PROVIDER_DIR: providerDirectory, SFX_UI_PROVIDER_SELECTION: selectionFile };
await withObserver(selected, async base => {
  for (const slot of slots.values()) {
    await guard(`selected-slot-served:${slot.slotId}`, async () => {
      const { status, body } = await read(regionPath(base, slot.slotId));
      const candidate = body.candidate;
      const shape = candidate ? validateRegionContent(candidate, slot.slotId) : { ok: false, refusals: [] };
      const digests = candidate ? await verifyRegionDigests(candidate) : { ok: false, refusals: [] };
      let tamperRefused = false;
      if (candidate) {
        const tampered = structuredClone(candidate); tampered.assets[0].content += '\n/*tampered*/';
        tamperRefused = (await verifyRegionDigests(tampered)).refusals.some(refusal => refusal.code === 'UI_REGION_ASSET_DIGEST_MISMATCH');
      }
      return { pass: status === 200 && body.disposition === 'AUTHORED' && body.shapeConforms === true && shape.ok && digests.ok && tamperRefused
        && JSON.stringify(body.binding) === JSON.stringify(slot),
        detail: `status=${status} binding=${body.binding?.providerId}@${body.binding?.version} conforms=${shape.ok && digests.ok} tamperRefused=${tamperRefused}` };
    });
  }
  await guard('region-request-refusals', async () => {
    const someSlot = slots.keys().next().value;
    const [unknown, missing, contract] = await Promise.all([read(regionPath(base, 'no-such-region')), read(regionPath(base, null)),
      read(regionPath(base, someSlot, 'not-a-region-request.v0'))]);
    const post = await fetch(regionPath(base, someSlot), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    await post.body?.cancel();
    return { pass: unknown.status === 404 && unknown.body.findings?.[0]?.code === 'UI_REGION_UNKNOWN'
      && missing.status === 400 && missing.body.findings?.[0]?.code === 'UI_REGION_REQUEST_INVALID'
      && contract.status === 400 && contract.body.findings?.[0]?.code === 'UI_REGION_REQUEST_INVALID' && post.status === 405,
      detail: `unknown=${unknown.status}/${unknown.body.findings?.[0]?.code} missing=${missing.status}/${missing.body.findings?.[0]?.code} contract=${contract.status} POST=${post.status}` };
  });
});

const someSlot = slots.keys().next().value;
await guard('selection-unconfigured-named', () => withObserver({ SFX_UI_PROVIDER_DIR: providerDirectory }, async base => {
  const { status, body } = await read(regionPath(base, someSlot));
  return { pass: status === 503 && body.findings?.[0]?.code === 'UI_PROVIDER_SELECTION_UNCONFIGURED' && body.candidate === null,
    detail: `status=${status} code=${body.findings?.[0]?.code}` };
}));
await guard('provider-unreadable-named', () => withObserver({ ...selected, SFX_UI_PROVIDER_DIR: path.join(here, 'no-such-provider-directory') }, async base => {
  const { status, body } = await read(regionPath(base, someSlot));
  return { pass: status === 503 && body.findings?.[0]?.code === 'UI_REGION_PROVIDER_UNREADABLE' && body.candidate === null
    && JSON.stringify(body.binding) === JSON.stringify(slots.get(someSlot)), detail: `status=${status} code=${body.findings?.[0]?.code}` };
}));

const summary = { tool: 'verify-region.mjs', operation: REGION_OPERATION, contract: REGION_CONTENT_CONTRACT, providerDirectory, selection: selectionFile,
  slots: [...slots.values()].map(slot => `${slot.slotId}=${slot.providerId}@${slot.version}`),
  passed: checks.filter(check => check.pass).length, failed: checks.filter(check => !check.pass).length, checks,
  limitations: ['Provider-specific content is tested by each provider in sfx-providers; version selection by verify-provider-selection.mjs.',
    'Explorer replay is checked by verify-replay-candidate.mjs; provider selection can be checked with verify-provider-selection.mjs --browser. This gate does not exercise sign-in or page interactions.'] };
console.log(JSON.stringify(summary, null, 2));
assert.equal(summary.failed, 0, 'region checks failed');
