// The coverage gate's own test (docs/coverage/README.md): every map and every ledger held to its contract, every ledger to its map's digest,
// and the verifier finding each kind of gap a ledger can have. A ledger whose every item is evidenced is made from the map itself, in memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TRANSLATIONS } from './style-translations.mjs';
import { problems, unknown } from '../../live-circuit/circuit/contract-check.js';
import { ROOT, canon, collect, contracts, digestOf, mapOf, report, verify } from './coverage.mjs';
import { beatIdsOf, hooksOf, playScene } from './evidence.mjs';
import { variableOf } from './surface-panels.mjs';

const DOCS = path.join(ROOT, 'docs/coverage');
const PLANS = fs.readdirSync(DOCS).filter((f) => /^[a-z0-9-]+\.json$/.test(f) && !f.endsWith('.schema.json')).map((f) => f.slice(0, -5));
// Map digests from the adopted sfx-website integration plans at 5172b181.
// The frontend-kernel map is from d5f1aa61. The catalogue plan at 16186705 adds Publishing, operation characteristics and Readiness, each stage with what it saves.
const NAMED = {
  'foundry': 'sha256:f08dd2dc6e4f41de0b6a18d1258db1a785d896bec189d1047dae5ac58ba36a93',
  // The shared engine's, the coding agent's and the frontend kernel's maps are their plans' at the design commit repository transformation's
  // adoption commit names (December 22): each design owes its experience contract, and the engine adopts the experience contract. The shared
  // engine's is its plan's at c1530750 (the owner's pin of December 23), where its sej-edit and feature-spec contracts moved.
  'sej-engine': 'sha256:f02c59c1a485f2ef8f7644178a969ced4d11ea79e78317f8fcc6babbee062867',
  'api-catalogue-maintenance': 'sha256:685cb9bde42fed74079a714c74cad01d5e41c16e395896d0e33c8bb122776b46',
  'coding-agent': 'sha256:655241a1a08ec4219ac2ae95d75537357e896e06fcf657e9eee38a4c71e33625',
  'run-analysis': 'sha256:ecf957f6',
  'capability-experience': 'sha256:5812e152',
  // Its fourteenth host, walk, is counted since f82ea914.
  'frontend-kernel': 'sha256:4112ef6f83dbb99bc3afc5e6a89d16c1679c6b9b7b83ffaa1050cd3f2a6840fe',
  // Formal verification's map is the one its plan names, at the design commit its adoption commit names.
  'formal-verification': 'sha256:2566d18220e7820f899574ab83b6023dbb7e8bae6274138b4f47a1f16c70705e',
  // Repository transformation's plan uses the frontend kernel document for Project code; its map is its plan's at f5d1e15e (January 1), where
  // Project code in the engineer's own language adds its nine scenes.
  'scenario-resolution': 'sha256:0693f3b28ecf15b065fbad440dde851b3bc0ec7fe5ee7d5753100146441f98d0',
};
const C = contracts();
const zero = '0'.repeat(64), at = '2026-12-12T00:00:00Z';
const file = (/** @type {string} */ p) => ({ path: p, sha256: zero });

/** A capture's providers on a surface that draws circuits, as the capture tool reads them: the map's first profiled provider under the kernel its profile names, wired once. @param {any} map @param {string} surface */
const kernelsOf = (map, surface) => {
  if (!map.kernels?.surfaces.includes(surface)) return {};
  const [id, kernel] = Object.entries(map.kernels.profiles)[0];
  return { kernels: { run: null, providers: [{ id, kernel, through: 'profile', wires: 1 }] } };
};
/** A ledger that evidences every item of a map, as the tools would. @param {any} map */
function whole(map) {
  const beats = map.scenes.flatMap((/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats));
  const screenOf = new Map(map.captures.map((/** @type {any} */ c) => [c.id, c.screen]));
  const surfaceOf = new Map(map.screens.map((/** @type {any} */ s) => [s.id, s.surface]));
  return collect(map, [{
    run: { id: 'all', tool: 'every tool', client: 'node', started: at, ended: at, log: file('.coverage/x/all.log'), passed: true },
    beats: Object.fromEntries(beats.map((/** @type {any} */ b) => [b.id, { run: 'all', held: true, hooks: Object.fromEntries(b.hooks.map((/** @type {string} */ h) => [h, 'found'])), ...(b.serves ? { reference: b.serves.scenario, caption: b.serves.caption, providers: b.serves.providers, visuals: b.serves.visuals } : {}) }])),
    captures: Object.fromEntries(map.captures.map((/** @type {any} */ c) => [c.id, { run: 'all', screenshot: file(`.coverage/x/${c.id.replace(/[/@]/g, '_')}.png`), console: { errors: 0, warnings: 0, log: file('.coverage/x/c.log') }, admitted: [], ...kernelsOf(map, surfaceOf.get(screenOf.get(c.id))) }])),
    panels: Object.fromEntries(map.surfaces.flatMap((/** @type {any} */ s) => s.panels.map((/** @type {any} */ p) => [`${s.id}/${p.id}`, { capture: map.captures.find((/** @type {any} */ c) => surfaceOf.get(screenOf.get(c.id)) === s.id)?.id ?? map.captures[0].id, handle: true, variable: variableOf(p), fixed: false }]))),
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

test('the Lifecycle translations preserve executable patterns and repeat global replacements', () => {
  const rows = TRANSLATIONS['capability-foundation/styles/lifecycle.css'];
  for (const { from } of rows) assert.ok(from instanceof RegExp);
  const apply = selector => rows.reduce((s, { from, to }) => s.replace(from, to), selector);
  assert.equal(apply('#lc-dialog .guide .guide'), '.stage.v-lifecycle .lc-dialog .lc-guide .lc-guide');
  assert.equal(apply('#lc-tip'), '.wb-surface:has(.stage.v-lifecycle) > .pop-float');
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
  // Where the map names the kernels: a capture on a circuit surface that records none, a provider wired twice, and one under another kernel than its profile's.
  const k = map.kernels && map.captures.find((/** @type {any} */ x) => full.captures[x.id].kernels);
  if (k) {
    const [id, own] = Object.entries(map.kernels.profiles)[0], other = map.kernels.kernels.find((/** @type {any} */ x) => x.id !== own).id;
    assert.deepEqual(gap((l) => { delete l.captures[k.id].kernels; }), [{ kind: 'capture', id: k.id, problem: 'records no providers and kernels, on a surface that draws circuits' }]);
    assert.deepEqual(gap((l) => { l.captures[k.id].kernels.providers[0].wires = 2; }), [{ kind: 'kernel', id: `${k.id} ${id}`, problem: 'has 2 wires to a kernel, not one' }]);
    assert.deepEqual(gap((l) => { l.captures[k.id].kernels.providers[0].kernel = other; }), [{ kind: 'kernel', id: `${k.id} ${id}`, problem: `stands under ${other} by profile; its profile names ${own}` }]);
    assert.deepEqual(gap((l) => { for (const x of Object.values(l.captures)) /** @type {any} */ (x).kernels &&= { run: null, providers: [] }; }), map.kernels.surfaces.map((/** @type {string} */ sid) => ({ kind: 'kernels', id: sid, problem: 'a provider drawn under its kernel has no evidence' })));
  }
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

test('an act names its hooks as the map does: each target, and what it pastes', () => {
  assert.deepEqual(hooksOf({ click: 'a', hover: 'b', type: 'c', select: 'd', choose: 'e', menu: 'f', paste: 'g', text: 'not a hook', wait: 1 }), ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  assert.deepEqual(hooksOf({ wait: 500 }), []);
});

test('a scene plays to its first act the page cannot do: each beat before it held, that beat not, its hooks found or missing, the rest unplayed', () => {
  // A page of three buttons, one of which it never draws; and a dirty word on the screen after `dirty` is pressed.
  const scene = { id: 's', chapters: [{ id: 'one', beats: [{ id: 'a', do: [{ click: 'x' }, { wait: 1 }] }, { id: 'b', do: [{ hover: 'y' }, { click: 'z' }] }] }, { id: 'two', beats: [{ id: 'c', do: [{ click: 'x' }] }] }] };
  const page = (/** @type {string[]} */ drawn) => ({
    design: 'd', scene, start: () => ({ n: 0 }),
    screen: (/** @type {any} */ S) => drawn.map((t) => `<b data-t="${t}"></b>`).join('') + (S.dirty ? 'undefined' : ''),
    act: (/** @type {any} */ S, /** @type {any} */ a, /** @type {string} */ html) => { if (a.click && !html.includes(`data-t="${a.click}"`)) throw new Error(`nothing to click at ${a.click}`); return { n: S.n + 1, dirty: a.click === 'z' && drawn.includes('dirty') }; },
    found: (/** @type {string} */ html, /** @type {string} */ h) => html.includes(`data-t="${h}"`),
    clean: (/** @type {string} */ html) => (html.includes('undefined') ? 'undefined' : null),
  });
  const r = playScene(page(['x', 'y']));
  assert.deepEqual(r.beats.map((b) => [b.id, b.held, b.hooks]), [['d/s/one/a', true, { x: 'found' }], ['d/s/one/b', false, { y: 'found', z: 'missing' }]]);
  assert.match(String(r.stopped), /^d\/s\/one\/b: nothing to click at z$/);
  assert.deepEqual(Object.keys(r.after), ['a']);
  const whole = playScene(page(['x', 'y', 'z']));
  assert.equal(whole.stopped, null);
  assert.deepEqual(whole.beats.map((b) => b.held), [true, true, true]);
  assert(whole.beats.every((b) => /^sha256:[0-9a-f]{64}$/.test(String(b.view))));
  // A beat whose screen it leaves draws a word unfilled does not hold, though every act played.
  const dirty = playScene(page(['x', 'y', 'z', 'dirty']));
  assert.deepEqual(dirty.beats.map((b) => b.held), [true, false]);
  assert.match(String(dirty.stopped), /the screen it leaves draws undefined/);
  assert.deepEqual(beatIdsOf('d', scene).map((x) => x.id), ['d/s/one/a', 'd/s/one/b', 'd/s/two/c']);
  assert.deepEqual(playScene({ ...page([]), start: () => { throw new Error('no kind'); } }), { beats: [], stopped: 'its start: no kind', S: null, after: {} });
});
