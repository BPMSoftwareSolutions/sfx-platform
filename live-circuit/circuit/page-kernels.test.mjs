// Every circuit a page draws with Maintenance's layout (workbench/js/layout.js) stands each provider under the runtime kernel that runs it:
// the shared engine plan's decision 11, the API catalogue maintenance plan's 17, the coding agent's 25 and Run analysis's 17 (sfx-website
// 5172b181). The kernel is the one the provider's profile names, else the run's kernel through the generic capability invocation
// (sej/js/kernels.js kernelOfProvider). Each provider is wired up to that kernel once and to no other; the kernel stands above it; no two kernels
// overlap; no kernel stands over no provider. The run's dot goes from each provider it reaches into its kernel and back, along the
// circuit's own wires. And where the Lifecycle folds its circuit to the width it is drawn at, the open operation's provider keeps its kernel
// above it.
// The estates are the designs' (docs/maintenance/design/*.json.gz, at the revisions the adoption commits name): design reference for these
// tests only. Neither client reads them. The coding agent's circuits are held in agent/program.test.mjs; the console's five views in
// console-kernels.test.mjs; Run analysis's run circuits on every screen its scenes draw, in run-analysis/scenes.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W } from './workbench/js/data.js';
import { loadEngine } from './workbench/js/panels.js';
import * as maintenance from './workbench/js/app.js';
import { layoutCircuit } from './workbench/js/layout.js';
import { A } from './api-catalogue/js/data.js';
import { sceneD } from './api-catalogue/design-answers.mjs';
import * as catalogue from './api-catalogue/js/app.js';
import { lcInitial, main, viewOf } from './api-catalogue/js/lifecycle.js';
import { fold } from './api-catalogue/js/lifecycle-fold.js';
import { KERNELS, kernelOfProvider, kernelsOf } from './sej/js/kernels.js';
import { live } from './sej/js/model.js';

const gz = async (/** @type {string} */ p) => JSON.parse(gunzipSync(await readFile(new URL(`../../docs/maintenance/design/${p}.json.gz`, import.meta.url))).toString('utf8'));
const wbDesign = await gz('workbench');
const MD = { ...wbDesign, ...W, mcp: wbDesign.mcp, review: { ...wbDesign.review, checks: W['review-checks'] } };
await loadEngine(MD);
const bundle = await gz('lifecycle');
const AD = { ...sceneD(A, W, await gz('api-catalogue')), lifecycle: { ...A.lifecycle, runs: bundle.runs, capOf: bundle.capOf, answers: bundle.answers } };

/**
 * What departs from the rule in one laid-out circuit. @param {any} lay the layout @param {any} KS the kernels it was laid out with
 * @param {string | null} runKernel @returns {string[]}
 */
function departures(lay, KS, runKernel) {
  const out = [], at = new Map(lay.parts.map((/** @type {any} */ p) => [p.t, p]));
  const kernels = lay.parts.filter((/** @type {any} */ p) => p.kind === 'kernel');
  const provs = lay.parts.filter((/** @type {any} */ p) => p.kind === 'provider' && live(p.item));
  for (const p of provs) {
    const want = kernelOfProvider(KS, p.key, runKernel)?.kernel;
    if (!want) { out.push(`${p.t} is run by no kernel`); continue; }
    if (p.kernel !== want) out.push(`${p.t} is marked ${p.kernel}, not ${want}`);
    const k = at.get(`kernel:${want}`);
    if (!k) { out.push(`${p.t} stands under no kernel:${want}`); continue; }
    if (k.y + k.h > p.y) out.push(`kernel:${want} does not stand above ${p.t}`);
    const up = lay.wires.filter((/** @type {any} */ w) => w.from === p.t && String(w.to).startsWith('kernel:'));
    if (up.length !== 1 || up[0].to !== k.t) out.push(`${p.t} is wired to ${up.map((/** @type {any} */ w) => w.to).join(', ') || 'no kernel'}, not once to ${k.t}`);
  }
  for (const k of kernels) {
    if (!lay.wires.some((/** @type {any} */ w) => w.to === k.t && w.kind === 'kernel')) out.push(`${k.t} stands over no provider`);
    if (!KS.kernels.some((/** @type {any} */ x) => x.id === k.key)) out.push(`${k.t} is no kernel the host keeps`);
    for (const o of kernels) if (o !== k && k.x < o.x + o.w && o.x < k.x + k.w && k.y < o.y + o.h && o.y < k.y + k.h) out.push(`${k.t} overlaps ${o.t}`);
  }
  return out;
}

test('every circuit Maintenance draws stands each provider under the kernel that runs it', () => {
  const S = maintenance.initial(MD), KS = kernelsOf(S.E.providers?.ports), off = [];
  let provided = 0;
  for (const cap of Object.keys(S.E.circuits)) {
    const { lay } = maintenance.circuitOf({ ...S, view: 'circuit', cap, trail: [cap] }, MD);
    if (lay.parts.some((/** @type {any} */ p) => p.kind === 'provider')) provided++;
    off.push(...departures(lay, KS, null).map((x) => `${cap}: ${x}`));
  }
  assert.ok(provided > 0, 'the design estate has circuits with providers');
  assert.deepEqual(off, []);
});

/**
 * The estate with one provider's port declaring an entry in Python, as a declaration would: that provider has a profile, and the rest none.
 * @param {any} S @returns {{ S: any, cap: string, provider: string }}
 */
function profiled(S) {
  const cap = Object.keys(S.E.circuits).find((k) => (S.E.circuits[k].providers ?? []).filter(live).length > 1);
  const provider = S.E.circuits[cap].providers.find(live).id;
  return { S: { ...S, E: { ...S.E, providers: { ports: [{ provider, entries: [{ language: 'python', entry: 'main' }] }] } } }, cap, provider };
}

for (const [page, circuitOf, initial, D] of /** @type {const} */ ([['Maintenance', maintenance.circuitOf, maintenance.initial, MD], ['the API catalogue', catalogue.circuitOf, catalogue.initial, AD]])) {
  test(`a provider whose port declares an entry in a language stands under that language's kernel on ${page}'s circuit, and the rest under the run's`, () => {
    const { S, cap, provider } = profiled(initial(/** @type {any} */ (D)));
    const { lay } = circuitOf({ ...S, view: 'circuit', cap, trail: [cap] }, /** @type {any} */ (D));
    const at = new Map(lay.parts.filter((/** @type {any} */ p) => p.kind === 'provider').map((/** @type {any} */ p) => [p.key, p]));
    assert.equal(at.get(provider)?.kernel, 'python', `${cap}: ${provider} stands under Python, its profile's`);
    assert.equal(at.get(provider)?.through, 'profile');
    for (const [id, p] of at) if (id !== provider && live(p.item)) assert.equal(p.kernel, 'node', `${cap}: ${id} has no profile and stands under Node`);
    assert.deepEqual(departures(lay, kernelsOf(S.E.providers.ports, D === AD ? AD.engine.kernels : undefined), null), []);
  });
}

test('every chip Maintenance\'s estate and its ontology review draw carries the kernel over its providers', () => {
  for (const start of [{}, { view: 'review' }]) {
    const html = maintenance.view(maintenance.initial(MD, start), MD);
    const chips = html.split('<svg x="').slice(1).filter((c) => c.includes('k-provider'));
    assert.ok(chips.length, `${start.view ?? 'estate'}: draws chips with providers`);
    const bare = chips.filter((c) => !c.includes('k-kernel'));
    assert.equal(bare.length, 0, `${start.view ?? 'estate'}: ${bare.length} of ${chips.length} chips draw providers under no kernel`);
  }
});

test('every command circuit the API catalogue draws stands each provider under the kernel that runs it', () => {
  const S = catalogue.initial(AD), KS = kernelsOf(S.E.providers?.ports, AD.engine.kernels), off = [];
  let provided = 0;
  for (const cap of Object.keys(S.E.circuits)) {
    const { lay } = catalogue.circuitOf({ ...S, view: 'circuit', cap }, AD);
    if (lay.parts.some((/** @type {any} */ p) => p.kind === 'provider')) provided++;
    off.push(...departures(lay, KS, null).map((x) => `${cap}: ${x}`));
  }
  assert.ok(provided > 0, 'the design catalogue has circuits with providers');
  assert.deepEqual(off, []);
});

test('the Lifecycle\'s run goes from each provider it calls into the kernel that runs it and back, along the circuit\'s wires, at every invocation of every run', () => {
  const d = AD.lifecycle, c = d.circuits[main(AD)], KS = AD.engine.kernels;
  const lay = layoutCircuit(c, [], AD.engine.look.layout, { edit: false, kernels: KS });
  assert.deepEqual(departures(lay, KS, null), []);
  const wires = new Set(lay.wires.map((/** @type {any} */ w) => `${w.from}>${w.to}`)), off = new Set();
  let calls = 0;
  for (const [run, r] of Object.entries(d.runs)) for (const x of /** @type {any} */ (r).executions) {
    const S = { ...catalogue.initial(AD), view: 'lifecycle', L: { ...lcInitial(AD), run, through: x.key } };
    const route = viewOf(AD, S).circuit.route;
    for (const [i, p] of route.entries()) {
      if (!wires.has(`${p.from}>${p.to}`) && !wires.has(`${p.to}>${p.from}`)) off.add(`${run}@${x.key}: ${p.from} > ${p.to} is no wire of the circuit`);
      if (!p.from.startsWith('slot:') || !p.to.startsWith('provider:')) continue;
      calls++;
      const k = `kernel:${kernelOfProvider(KS, p.to.slice('provider:'.length), null)?.kernel}`;
      if (route[i + 1]?.to !== k || route[i + 2]?.to !== p.to) off.add(`${run}@${x.key}: the call to ${p.to} does not go into ${k} and back`);
    }
  }
  assert.ok(calls > 0, 'the Lifecycle\'s runs call providers');
  assert.deepEqual([...off], []);
});

test('the Lifecycle folded to any width keeps the open operation\'s provider under its kernel, wired by the circuit\'s own wire', () => {
  const d = AD.lifecycle, c = d.circuits[main(AD)], KS = AD.engine.kernels;
  const lay = layoutCircuit(c, [], AD.engine.look.layout, { edit: false, kernels: KS });
  const off = [];
  for (const op of c.operations.filter((/** @type {any} */ o) => o.provider)) for (const width of [d.look.fold.breakpoint - 1, d.look.fold.breakpoint + 400]) {
    const f = fold(lay, c, op.name, null, width, d.look.fold);
    const want = `kernel:${kernelOfProvider(KS, op.provider, null)?.kernel}`;
    const p = f.parts.find((/** @type {any} */ x) => x.t === `provider:${op.provider}`), k = f.parts.find((/** @type {any} */ x) => x.t === want);
    if (!p || !k) { off.push(`${op.name} at ${width}: ${p ? `no ${want}` : 'no provider'}`); continue; }
    if (k.y + k.h > p.y) off.push(`${op.name} at ${width}: ${want} does not stand above ${p.t}`);
    if (k.x + k.w <= p.x || p.x + p.w <= k.x) off.push(`${op.name} at ${width}: ${want} does not stand over ${p.t}`);
    if (!f.wires.some((/** @type {any} */ w) => w.from === p.t && w.to === want && w.kind === 'kernel')) off.push(`${op.name} at ${width}: ${p.t} is not wired to ${want}`);
    for (const o of f.parts) if (o !== k && k.x < o.x + o.w && o.x < k.x + k.w && k.y < o.y + o.h && o.y < k.y + k.h) off.push(`${op.name} at ${width}: ${want} overlaps ${o.t}`);
  }
  assert.deepEqual(off, []);
});

test('with no kernels given, Maintenance\'s layout stands every provider under the engine\'s first kernel, Node', () => {
  const S = maintenance.initial(MD), cap = Object.keys(S.E.circuits).find((k) => S.E.circuits[k].providers?.length);
  const lay = layoutCircuit(S.E.circuits[cap], [], MD.look.layout, { edit: false });
  assert.equal(KERNELS.kernels[0].id, 'node');
  assert.deepEqual(departures(lay, KERNELS, null), []);
  assert.ok(lay.parts.some((/** @type {any} */ p) => p.t === 'kernel:node'));
});
