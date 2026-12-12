// The runtime kernels in the console's five views (the shared plan's decision 11, and the design's capability-maintenance
// console at sfx-website 5172b181): every provider in every view stands under exactly one runtime kernel, wired up to it,
// and it is the kernel the shared engine's kernelOfProvider names for it. Held on retained API evidence, run ebf2933f of
// the objective "What's MSFT market price today?" (docs/estate-playback-export/evidence): its scenario reads drawn by the
// console in each look, and its estate as the console draws it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { apiRecord, inlineGraph } from './observe-panel.js';
import { observeRecord } from './deck-trace.js';
import { contracts, V, marks } from './console-data.js';
import { problems } from './contract-check.js';
import { kernelsHeld, traceOf, runOf } from './console-layout.js';
import * as scene from './console-scene.js';
import { runFromEvidence } from './console-documents.js';
import { evidenceModel } from './run-evidence.mjs';
import { executionGraph, scopeExecution } from './nested-execution.js';
import { KERNELS, KERNEL_MARKS } from './sej/js/kernels.js';

const retained = new URL('../../docs/estate-playback-export/evidence/ebf2933f/', import.meta.url);
const json = async (url) => JSON.parse(await readFile(url, 'utf8'));
const LOOKS = ['wide', 'blueprint', 'node', 'language', 'estate'];
// One view as the circuit contract holds it: its drawing.
const DRAWING = (() => { const c = contracts.get('contracts/circuit.schema.json'); return { $schema: c.$schema, $defs: c.$defs, $ref: '#/$defs/drawing' }; })();

async function retainedReads() {
  const index = await json(new URL('reads.json', retained)), bodies = new Map();
  for (const r of index) bodies.set(r.path, await json(new URL(r.file, retained)));
  const forward = async (path) => (bodies.has(path) ? Response.json(bodies.get(path)) : Response.json({ error: 'NOT_RETAINED' }, { status: 404 }));
  const reads = [];
  for (const r of index) {
    const q = new URLSearchParams({ ...(r.namespaceId ? { namespaceId: r.namespaceId } : {}), ...(r.scenarioId ? { scenarioId: r.scenarioId } : {}) });
    const response = await declaredWorkspaceResponse(new URL(`http://client/workspace/circuits/${encodeURIComponent(r.capabilityId)}/scenario?${q}`), 'GET', forward, {});
    assert(response.ok, r.path);
    reads.push(await response.json());
  }
  const events = await json(new URL('events.json', retained));
  return { reads, records: events.map((e) => apiRecord(e, inlineGraph(e))).filter(Boolean), api: (await json(new URL('run.json', retained))).run };
}
const source = retainedReads();
const consoles = async () => (await source).reads.map((d) => scene.scenarioConsole(d));
const nodeKernel = KERNELS.kernels.find((k) => k.id === 'node');

test('every provider in every look of every retained scenario stands under exactly one runtime kernel, Node', async () => {
  let providers = 0, kernels = 0;
  for (const s of await consoles()) for (const look of LOOKS) {
    const d = s.drawing(look);
    kernelsHeld(s.cap.id, look, d);
    assert.deepEqual(problems(DRAWING, JSON.parse(JSON.stringify(d))), [], `${s.cap.id} ${look} holds the circuit contract`);
    const ps = d.nodes.filter((n) => n.part === 'provider'), ks = d.nodes.filter((n) => n.part === 'kernel');
    if (ps.length) assert(ks.length > 0, `${s.cap.id} ${look}: its providers stand under a kernel`);
    // The estate's capabilities name no profile, so each runs on the run's kernel through the generic capability invocation: Node.
    for (const k of ks) assert.equal(d.kernels.is.get(k.id), 'node', `${s.cap.id} ${look}: ${k.id} is Node`);
    // Each kernel box wears its language's mark and says it is the runtime kernel, and its runtime: in the estate, on the chip it stands over.
    const drawn = look === 'estate' ? d.chips.flatMap((c) => c.nodes).filter((n) => /cm-k-green/.test(n.class) && n.marks.some((m) => m.asset === nodeKernel.art)) : ks;
    assert.equal(drawn.length, ks.length, `${s.cap.id} ${look}: every kernel is drawn`);
    for (const k of drawn) {
      assert.deepEqual(k.marks.map((m) => m.asset), [nodeKernel.art], `${s.cap.id} ${look}: a kernel wears its language's mark`);
      assert(k.words.some((w) => w.text === V.words['kernel-kicker']) && k.words.some((w) => w.text === nodeKernel.runtime), `${s.cap.id} ${look}: a kernel says it is the runtime kernel, and its runtime`);
    }
    providers += ps.length;
    kernels += ks.length;
  }
  assert(providers > 0 && kernels > 0, 'The retained scenarios draw providers, and kernels over them');
});

test('each kernel stands beyond its providers: above them in the blueprint and rows, to their right in the node and language views', async () => {
  for (const s of await consoles()) for (const look of ['wide', 'blueprint', 'node', 'language']) {
    const d = s.drawing(look), box = (n) => n.shapes[0];
    for (const w of d.wires.filter((x) => d.kernels.is.has(x.to))) {
      const p = box(d.nodes.find((n) => n.id === w.from)), k = box(d.nodes.find((n) => n.id === w.to));
      if (look === 'wide' || look === 'blueprint') assert(k.y + k.h < p.y, `${s.cap.id} ${look}: ${w.to} stands above ${w.from}`);
      else assert(k.x > p.x + p.w, `${s.cap.id} ${look}: ${w.to} stands to the right of ${w.from}`);
    }
    // No two kernels of one drawing overlap.
    const ks = d.nodes.filter((n) => n.part === 'kernel').map(box);
    for (const [i, a] of ks.entries()) for (const b of ks.slice(i + 1)) assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${s.cap.id} ${look}: two kernels overlap`);
  }
});

test('each kernel mark the console draws is the shared engine\'s, served with the console\'s emblems', () => {
  for (const k of KERNELS.kernels) assert.equal(marks[k.art], KERNEL_MARKS[k.art], `${k.id}'s mark is the engine's`);
});

test('the dot goes up through each provider into its kernel and back, in every look, on the retained run', async () => {
  const { records, api } = await source, runs = [];
  for (const r of records) observeRecord(runs, r, Date.parse(r.receivedAt ?? '') || 0);
  const root = (await consoles()).find((c) => c.cap.id === runs[0].capabilityId) ?? (await consoles())[0];
  const deck = (await source).reads.find((d) => d.capabilityId === root.cap.id && d.scenarioId === d.rootScenarioId);
  const model = evidenceModel(deck, scopeExecution(runs[0], executionGraph(runs[0], root.cap.id)), api);
  const run = runFromEvidence(root.cap, root.scenes, model, `/workspace/runs/${api.runId ?? api.id}`);
  assert.equal(run.state, 'completed', 'The retained run completed');
  const doc = { $schema: 'contracts/runs.schema.json', capability: root.cap.id, runs: [run], selections: null, unread: {} };
  for (const look of ['wide', 'blueprint', 'node', 'language']) {
    const d = root.drawing(look, doc), t = traceOf(look, d, run, runOf(root.cap, run), root.cap.authority.operations.length, null);
    assert(t?.trace, `${root.cap.id} ${look} has a route`);
    const lit = new Set(t.lights.filter((l) => /cm-lt-/.test(l.values)).map((l) => l.hit));
    const ks = d.nodes.filter((n) => n.part === 'kernel');
    assert(ks.length > 0, `${root.cap.id} ${look} stands a kernel`);
    for (const k of ks) assert(lit.has(k.hit), `${root.cap.id} ${look}: the dot reaches ${k.id}, and it lights`);
  }
});

test('the estate stands every chip\'s kernels over its providers, and each invocation leaves from the kernel that ran its provider', async () => {
  const s = await source, decks = new Map(s.reads.map((d) => [`${d.capabilityId}\n${d.scenarioId}`, d]));
  const read = (c, id) => { const d = id ? decks.get(`${c}\n${id}`) : s.reads.find((x) => x.capabilityId === c && x.scenarioId === x.rootScenarioId); return d ? { state: 'ready', deck: d } : { state: 'error', error: 'unread' }; };
  const consoleOf = (ds) => scene.scenarioConsole(ds[0], ds.slice(1));
  const runs = [];
  for (const r of s.records) observeRecord(runs, r, Date.parse(r.receivedAt ?? '') || 0);
  const plan = scene.runEstate(runs[0], { read, consoleOf });
  const root = consoleOf([read(plan.kept[0].capability, null).deck]);
  const decls = new Map(plan.kept.map((x) => [x.capability, plan.chips.get(x.capability).scene]));
  const d = scene.estateDrawing(root, { run: { id: 'ebf2933f', state: 'completed' }, ms: plan.ms, executions: plan.kept }, decls);
  kernelsHeld('estate', 'estate', d);
  const pins = d.wires.filter((w) => w.to?.startsWith('out-'));
  assert(pins.length > 0, 'The run invoked capabilities, each through a pin');
  for (const w of pins) assert(d.kernels.is.has(w.from), `${w.to} leaves from a kernel, not ${w.from}`);
});
