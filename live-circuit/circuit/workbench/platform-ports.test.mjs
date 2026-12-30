// Project code · Maintenance Platform Ports · 92bd7bc5-e785-e683-fa3c-66a5fbed2827
// The same binding that failed on author-provider is retained in http-exchange.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { keptReads, RUNS } from '../experience-kept.mjs';
import { capabilitiesOf } from '../experience-timeline.js';
import { capabilityDocument } from '../console-documents.js';
import { runRead, circuitRead } from './js/reads.js';
import { circuitOf } from './js/circuit-of.js';
import { layoutCircuit } from './js/layout.js';
import { drawCircuit } from './js/draw.js';
import { estateOf, findingsOf } from './js/model.js';
import { W, contracts, holds } from './js/data.js';

const file = new URL('../../../docs/maintenance/evidence/2026-12-07/newest-run/circuits.json.gz', import.meta.url);
const { capabilities: catalogue } = JSON.parse(gunzipSync(await readFile(file)).toString('utf8'));
const platform = 'sidefx:platform-capabilities';
const ports = catalogue.filter(row => row.namespaceId === platform);
const run = RUNS.find(r => r.id.startsWith('321bffd5'));
const read = await keptReads(run);
const { built } = await runRead(read, run.id);
const http = capabilitiesOf(built).find(c => c.capability === 'http-exchange');
let reads;
const document = await circuitRead(read, http, built.run, null, r => { reads = r; });
const deck = reads.scenarios[0].body;
const transform = 'sda-authority-transformation-port.v1';
const slot = deck.operationBindings.find(b => b.platformId === transform);
const provider = (c, id) => c.providers.find(p => p.id === id);
const withBinding = changes => {
  const operationBindings = deck.operationBindings.map(b => b === slot ? { ...b, ...changes } : b);
  return capabilityDocument([{ ...deck, operationBindings }]).document;
};

test('platform · Maintenance shows the declared port on first draw and after details arrive', () => {
  assert.equal(slot.providerId, undefined);
  for (const doc of [capabilityDocument([deck]).document, document]) {
    const c = circuitOf(doc, { catalogue });
    const p = provider(c, transform);
    assert.equal(p.declared, true);
    assert.equal(p.role, 'platform');
    assert.deepEqual(holds(contracts, c.id, c), []);
    const layout = layoutCircuit(c, [], W.look.layout);
    const svg = drawCircuit(layout, { c, cap: c.id, D: W });
    assert.ok(svg.includes(`aria-label="PLATFORM PORT ${transform}"`));
    assert.ok(svg.includes('Platform mechanic'));
    assert.ok(!svg.includes('NOT DECLARED'));
    const E = estateOf({ ...W, circuits: { [c.id]: c } });
    assert.ok(!findingsOf(E, c.id, W).some(f => f.rule.id === 'provider-undeclared'));
    const named = provider(c, 'sfx-vault-file-reference');
    assert.equal(named.declared, true);
    assert.ok(!named.platformPort);
  }
});

test('platform · every published platform identity works regardless of its spelling', () => {
  assert.ok(ports.some(p => !p.capabilityId.endsWith('-port.v1')));
  for (const { capabilityId: id } of ports) {
    const p = provider(circuitOf(withBinding({ platformId: id }), { catalogue }), id);
    assert.equal(p.role, 'platform', id);
    assert.equal(p.declared, true, id);
    assert.equal(p.platformPort, true, id);
  }
});

test('other · a bare ID or a different namespace does not prove a platform declaration', () => {
  for (const rows of [null, [], [transform], [{ capabilityId: transform, namespaceId: 'sidefx:capabilities' }]]) {
    const p = provider(circuitOf(document, { catalogue: rows }), transform);
    assert.equal(p.declared, false);
    assert.ok(!p.platformPort);
  }
});

test('other · a platform declaration never supplies a missing named provider or call target', () => {
  for (const explicit of [{ providerId: transform }, { calls: transform }, { providerId: 'missing-provider' }]) {
    const c = circuitOf(withBinding(explicit), { catalogue });
    const p = provider(c, explicit.providerId ?? explicit.calls);
    assert.equal(p.declared, false);
    assert.ok(!p.platformPort);
    const E = estateOf({ ...W, circuits: { [c.id]: c } });
    assert.ok(findingsOf(E, c.id, W).some(f => f.rule.id === 'provider-undeclared' && f.key === p.id));
  }
});
