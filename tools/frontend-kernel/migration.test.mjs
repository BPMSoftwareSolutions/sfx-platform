import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CIRCUIT, mine, moduleOf } from './compose.mjs';
import { inventoryOf, inspect, nextStep, verifyOutcomes } from './migration.mjs';
import { retire } from './retire.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';

const inventory = inventoryOf();
const clock = await inspect(inventory.find(r => r.file === 'circuit/playback-clock.js'));
const nav = await inspect(inventory.find(r => r.file === 'circuit/navigation.js'));

test('the inventory keeps its original identities across retirement and checks the approved caller', () => {
  assert.equal(inventory.length, mine('data/inventory.json').total.files);
  assert.equal(new Set(inventory.map(r => r.file)).size, inventory.length);
  assert.equal(clock.stage, 'retired', clock.next);
  assert.equal(clock.sources, 10);
  assert.equal(clock.fixtures, 13);
  assert.equal(CIRCUIT_FILES.has('/circuit/playback-clock.js'), false);
  assert.equal(CIRCUIT_FILES.get('/circuit/retirement/playback-clock.js')[0], 'retirement/playback-clock.js');
  assert.equal(nav.stage, 'retired', nav.next);
  assert.deepEqual(nav.uncovered, []);
  assert.ok(nav.covered && nav.retired);
  assert.equal(CIRCUIT_FILES.has('/circuit/navigation.js'), false);
  assert.equal(CIRCUIT_FILES.get('/circuit/retirement/navigation.js')[0], 'retirement/navigation.js');
  assert.equal(CIRCUIT_FILES.get('/circuit/retirement/dom.js')[0], 'dom.js');
  assert.equal(CIRCUIT_FILES.get('/circuit/dom.js')[0], 'dom.js');
});

test('a missing proof, an approval or a single uncovered caller cannot stand in for the other gates', () => {
  for (const [change, stage] of [
    [{ problem: 'digest' }, 'repair'], [{ read: false }, 'read'], [{ missingHosts: ['stream'] }, 'host'],
    [{ module: null }, 'write'], [{ holes: 1 }, 'holes'], [{ fresh: false }, 'refresh'],
    [{ match: false }, 'parity'], [{ covered: false }, 'fixtures'], [{ uncovered: ['another'] }, 'boundary'],
    [{ checks: [] }, 'caller'], [{ proven: false }, 'prove'], [{ approved: false }, 'approval'],
    [{ retired: false }, 'retire'],
  ]) assert.equal(nextStep({ ...clock, ...change })[0], stage);
});

test('each declared outcome needs an actual matching run through both kernel paths', async () => {
  const m = moduleOf(clock.module);
  const sources = Object.fromEntries(m.sources.map(id => [id, mine('sources/' + id + '.json')]));
  const { fixtures } = mine('fixtures/playback-clock.json');
  const examples = mine('parity/playback-clock.json').revisions.at(-1).examples;
  await assert.rejects(verifyOutcomes(sources, fixtures.slice(1), examples), /Unreached/);
  const altered = structuredClone(fixtures);
  altered[0].expect.outcome = 'not-the-observed-outcome';
  await assert.rejects(verifyOutcomes(sources, altered, examples), /failed/);
});

// Rehearse the transition on a private copy of the actual file and pins.
function beforeMove(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-clock-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const name = 'playback-clock.js', active = path.join(root, name), target = path.join(root, 'retirement', name);
  const put = (file, doc) => {
    const location = path.join(root, 'kernel', file);
    fs.mkdirSync(path.dirname(location), { recursive: true });
    fs.writeFileSync(location, JSON.stringify(doc));
    return location;
  };
  fs.copyFileSync(path.join(CIRCUIT, 'retirement', name), active);
  const pins = mine('manifest.json');
  for (const p of pins.sources) if (p.module === clock.module) delete p.retired;
  const manifest = put('manifest.json', pins);
  const mod = put('modules/playback-clock.json', { ...mine('modules/playback-clock.json'), copy: name });
  const parity = mine('parity/playback-clock.json');
  parity.copy.path = name;
  const evidence = put('parity/playback-clock.json', parity);
  const row = { ...clock, stage: 'retire', retired: false };
  return { root, active, target, manifest, mod, evidence, row };
}

test('a proven switch moves only the original and points every source at the identical retired bytes', t => {
  const { root, active, target, manifest, mod, row } = beforeMove(t);
  const original = fs.readFileSync(active);
  retire(root, row, id => {
    assert.equal(id, clock.module);
    assert.ok(!fs.existsSync(active));
    assert.deepEqual(fs.readFileSync(target), original);
    const copy = JSON.parse(fs.readFileSync(mod)).copy;
    assert.equal(copy, 'retirement/playback-clock.js');
    const pins = JSON.parse(fs.readFileSync(manifest)).sources;
    assert.deepEqual(pins.filter(p => p.module === clock.module).map(p => p.retired), Array(10).fill(copy));
  });
  assert.ok(!fs.existsSync(active) && fs.existsSync(target));
});

test('post-move refusal restores the original, module, manifest and parity evidence', t => {
  const { root, active, target, manifest, mod, evidence, row } = beforeMove(t);
  const files = [active, manifest, mod, evidence];
  const before = files.map(f => fs.readFileSync(f));
  assert.throws(() => retire(root, row, () => {
    fs.writeFileSync(evidence, JSON.stringify(mine('parity/playback-clock.json')));
    throw Error('caller mismatch');
  }), /caller mismatch/);
  assert.deepEqual(files.map(f => fs.readFileSync(f)), before);
  assert.ok(!fs.existsSync(target));
});

test('an approval mismatch, changed original or occupied destination preserves both copies', t => {
  const { root, active, target, row } = beforeMove(t);
  assert.throws(() => retire(root, { ...row, approved: false }, assert.fail), /not qualified/);
  assert.throws(() => retire(root, { ...row, digest: null }, assert.fail), /Original changed/);
  fs.mkdirSync(path.dirname(target));
  fs.writeFileSync(target, 'prior retirement');
  assert.throws(() => retire(root, row, assert.fail), { code: 'EEXIST' });
  assert.ok(fs.existsSync(active));
  assert.equal(fs.readFileSync(target, 'utf8'), 'prior retirement');
});
