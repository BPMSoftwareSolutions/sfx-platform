// The coverage gate's own test (docs/coverage/README.md): every map and every ledger held to its contract, every ledger to its map's digest,
// and the verifier finding each kind of gap a ledger can have. A ledger whose every item is evidenced is made from the map itself, in memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { problems, unknown } from '../../live-circuit/circuit/contract-check.js';
import { ROOT, canon, collect, contracts, digestOf, mapOf, report, verify } from './coverage.mjs';

const DOCS = path.join(ROOT, 'docs/coverage');
const PLANS = fs.readdirSync(DOCS).filter((f) => /^[a-z0-9-]+\.json$/.test(f) && !f.endsWith('.schema.json')).map((f) => f.slice(0, -5));
// The digest each plan's coverage section names for its map (sfx-website 5172b181, docs/<plan>-integration.md).
const NAMED = {
  'sej-engine': 'sha256:2d0343b5',
  'api-catalogue-maintenance': 'sha256:3b338980',
  'coding-agent': 'sha256:96214003',
  'run-analysis': 'sha256:ecf957f6',
  'capability-experience': 'sha256:5812e152',
};
const C = contracts();
const zero = '0'.repeat(64), at = '2026-12-12T00:00:00Z';
const file = (/** @type {string} */ p) => ({ path: p, sha256: zero });

/** A ledger that evidences every item of a map, as the tools would. @param {any} map */
function whole(map) {
  const beats = map.scenes.flatMap((/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats));
  const screenOf = new Map(map.captures.map((/** @type {any} */ c) => [c.id, c.screen]));
  const surfaceOf = new Map(map.screens.map((/** @type {any} */ s) => [s.id, s.surface]));
  return collect(map, [{
    run: { id: 'all', tool: 'every tool', client: 'node', started: at, ended: at, log: file('.coverage/x/all.log'), passed: true },
    beats: Object.fromEntries(beats.map((/** @type {any} */ b) => [b.id, { run: 'all', held: true, hooks: Object.fromEntries(b.hooks.map((/** @type {string} */ h) => [h, 'found'])) }])),
    captures: Object.fromEntries(map.captures.map((/** @type {any} */ c) => [c.id, { run: 'all', screenshot: file(`.coverage/x/${c.id.replace(/[/@]/g, '_')}.png`), console: { errors: 0, warnings: 0, log: file('.coverage/x/c.log') }, admitted: [] }])),
    panels: Object.fromEntries(map.surfaces.flatMap((/** @type {any} */ s) => s.panels.map((/** @type {any} */ p) => [`${s.id}/${p.id}`, { capture: map.captures.find((/** @type {any} */ c) => surfaceOf.get(screenOf.get(c.id)) === s.id)?.id ?? map.captures[0].id, handle: true, variable: p.variable, fixed: false }]))),
    contracts: Object.fromEntries(map.adopted.contracts.map((/** @type {any} */ x) => [`${x.design}/${x.name}`, { file: 'live-circuit/circuit/x.schema.json', held: true, documents: 1 }])),
    styles: Object.fromEntries(map.adopted.styles.map((/** @type {any} */ x) => [`${x.design}/${x.name}`, { file: 'live-circuit/circuit/x.css', carried: true }])),
  }], { commit: '0000000', at });
}

test('the contracts are ones the platform\'s checker reads whole', () => {
  assert.deepEqual(unknown(C.coverage), []);
  assert.deepEqual(unknown(C.evidence), []);
});

test('every map holds its contract and is the map its plan names', () => {
  assert.deepEqual(PLANS.filter((p) => !p.endsWith('.evidence')).sort(), Object.keys(NAMED).sort());
  for (const p of Object.keys(NAMED)) {
    const map = mapOf(p);
    assert.deepEqual(problems(C.coverage, map), [], p);
    assert.equal(map.plan.id, p);
    assert(digestOf(map).startsWith(NAMED[p]), `${p}'s map is the one its plan names (${digestOf(map)})`);
  }
});

test('every ledger the gate wrote holds its contract and names its map', () => {
  for (const p of Object.keys(NAMED)) {
    const f = path.join(DOCS, `${p}.evidence.json`);
    if (!fs.existsSync(f)) continue;
    const ledger = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.deepEqual(problems(C.evidence, ledger), [], p);
    assert.equal(ledger.plan, p);
    assert.equal(ledger.map, digestOf(mapOf(p)), `${p}'s ledger was made against its map`);
  }
});

test('the canonical JSON sorts every object\'s keys, so a map\'s digest does not depend on how it was written', () => {
  assert.equal(canon({ b: [2, { d: 1, c: 0 }], a: 'x' }), '{"a":"x","b":[2,{"c":0,"d":1}]}');
  assert.equal(digestOf({ a: 1, b: 2 }), digestOf({ b: 2, a: 1 }));
});

for (const p of Object.keys(NAMED)) test(`${p}: a ledger evidencing every item is complete, and each gap is found`, () => {
  const map = mapOf(p), full = whole(map);
  assert.deepEqual(problems(C.evidence, full), [], 'the whole ledger holds its contract');
  const v = verify(map, full);
  assert.deepEqual(v.findings, []);
  assert.equal(v.complete, true);
  assert.equal(report(map, v).at(-1), `${p}: complete`);
  const gap = (/** @type {(l: any) => void} */ change) => { const l = structuredClone(full); change(l); return verify(map, l).findings; };
  const beat = map.scenes[0]?.chapters[0].beats.find((/** @type {any} */ b) => b.hooks.length);
  if (beat) {
    assert.deepEqual(gap((l) => { delete l.beats[beat.id]; }), [{ kind: 'beat', id: beat.id, problem: 'has no evidence' }]);
    assert.deepEqual(gap((l) => { l.beats[beat.id].held = false; }), [{ kind: 'beat', id: beat.id, problem: 'did not hold' }]);
    assert.deepEqual(gap((l) => { l.beats[beat.id].hooks[beat.hooks[0]] = 'missing'; }), [{ kind: 'beat', id: beat.id, problem: `hook ${beat.hooks[0]} was not found` }]);
  }
  const c = map.captures[0];
  assert.deepEqual(gap((l) => { l.captures[c.id].console.errors = 2; }), [{ kind: 'capture', id: c.id, problem: 'the console logged 2 errors' }]);
  assert.deepEqual(gap((l) => { l.captures[c.id].admitted = ['run-1']; }), [{ kind: 'capture', id: c.id, problem: 'admitted run-1' }]);
  assert.deepEqual(gap((l) => { l.captures['x/y@web-dark-1600'] = l.captures[c.id]; }), [{ kind: 'capture', id: 'x/y@web-dark-1600', problem: 'is not in the map' }]);
  assert.deepEqual(gap((l) => { l.runs[0].passed = false; }), [{ kind: 'run', id: 'all', problem: 'did not pass' }]);
  assert.deepEqual(gap((l) => { l.map = `sha256:${zero}`; }), [{ kind: 'ledger', id: `sha256:${zero}`, problem: 'was made against another map' }]);
  const s = map.surfaces.find((/** @type {any} */ x) => x.panels.length);
  if (s) assert.deepEqual(gap((l) => { l.panels[`${s.id}/${s.panels[0].id}`].fixed = true; }), [{ kind: 'panel', id: `${s.id}/${s.panels[0].id}`, problem: 'has a fixed size' }]);
  // With a root, every file is read and held to its digest: none of the made-up files is there.
  assert(verify(map, full, { root: ROOT }).findings.some((f) => f.kind === 'run' && /is not there/.test(f.problem)));
});

test('the pieces collect into one ledger: an item two runs evidenced is the later run\'s', () => {
  const map = mapOf('run-analysis'), b = map.scenes[0].chapters[0].beats[0].id;
  const piece = (/** @type {string} */ id, /** @type {string} */ ended, /** @type {boolean} */ held) => ({ run: { id, tool: id, client: 'node', started: at, ended, log: file(`.coverage/run-analysis/${id}.log`), passed: true }, beats: { [b]: { run: id, held, hooks: {} } } });
  const l = collect(map, [piece('later', '2026-12-12T02:00:00Z', true), piece('earlier', '2026-12-12T01:00:00Z', false)], { commit: '0000000', at });
  assert.deepEqual(l.runs.map((/** @type {any} */ r) => r.id), ['earlier', 'later']);
  assert.deepEqual(l.beats[b], { run: 'later', held: true, hooks: {} });
  assert.deepEqual(problems(C.evidence, l), []);
});
