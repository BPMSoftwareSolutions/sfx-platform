// The experience sweep across both designations (decision 14 of the integration, test 5): the estate's catalogue of circuits
// (/workspace/circuits: sidefx:capabilities and sidefx:platform-capabilities, each its namespace) and the API catalogue's active
// generation (/workspace/host-catalog/active). Every capability either lists is read as the experience reads a capability
// (experience-derive.js readCircuit: its entry scenario read and its details read, through the client's workspace adapter), its
// document built as the console builds it, its scenario graph made from the same reads (circuitGraph), and its UI/UX contract
// derived where none is authored. Every operation is placed by its kind and none is refused (kinds.json derive.operations), so
// what the reads leave unplaced is a finding of its class, with its route and where its repair lands (kinds.json derive.findings):
//   - an operation derive places and the read cannot place whole: the finding its step carries;
//   - a capability whose entry scenario publishes no boundary, so no document can be built: boundary-unpublished;
//   - a capability listing more than one scenario whose graph could not be made (its details read did not answer): graph-partial.
// Every authored contract is held to its capability's whole scenario graph (experience-align.js). It prints, by designation, how many
// capabilities are drawn, every finding by class with its route, every capability not drawn with why, and every authored contract's
// alignment problem. It exits 1 only when a capability is not drawn, a finding's class has no route, or an authored contract has an
// alignment problem; 2 when it cannot read a designation's list. A finding with its route is no failure. Its words are the
// experience's (experience/data/words.json sweep).
// Reads only, through the `sfx login` session (clients/api/sfx-api.mjs configuration); the session's bearer goes in each read's header
// and nowhere else. Never in CI, never on a schedule: run it when kinds.json derive or an authored contract changes, when no one is
// watching a run on the same host (it holds the host's request kernels for as long as it runs).
//   node live-circuit/circuit/experience-sweep.mjs
//   sweep(read, { endpoint, log }) → its exit code; read(path) answers a workspace read, as the client's adapter does
import { pathToFileURL } from 'node:url';
import { configuration } from '../../clients/api/sfx-api.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { readCircuit, circuitDocument, circuitGraph, contractFor, derive } from './experience-derive.js';
import { align } from './experience-align.js';
import { model, authored, W, K, fill } from './experience-data.js';

// As many reads in flight as a page keeps (kinds.json reads.atOnce): the API host serves every request on a few request
// kernels, one at a time each, so more would only hold everyone else's requests behind the sweep's.
const V = W.sweep, F = K.derive.findings, AT_ONCE = K.reads.atOnce;

export async function sweep(ask, { endpoint, log = console.log } = {}) {
const started = Date.now();
let reads = 0, bytes = 0;
const read = async path => { reads++; const body = await ask(path); bytes += JSON.stringify(body ?? null).length; return body; };

// Both designations' lists: each capability once, with every designation that lists it.
const designations = new Map(), namespaceOf = new Map();
const list = (designation, id, namespace) => {
  if (!designations.has(designation)) designations.set(designation, new Set());
  designations.get(designation).add(id);
  if (!namespaceOf.has(id)) namespaceOf.set(id, namespace ?? null);
};
try {
  // The catalogue of circuits, in any shape the read has answered it (as Maintenance's reader takes it, workbench/js/reads.js).
  const body = await read('/workspace/circuits'), circuits = body?.capabilities ?? body?.circuits ?? (Array.isArray(body) ? body : []);
  for (const c of circuits) if (c.capabilityId && c.namespaceId) list(c.namespaceId, c.capabilityId, c.namespaceId);
  for (const c of (await read('/workspace/host-catalog/active')).manifest?.capabilities ?? []) if (c.capabilityId) list(V.catalogue, c.capabilityId, c.namespaceId);
} catch (e) { log(fill(V.failed, { why: e.message })); return 2; }
log(fill(V.head, { endpoint, n: namespaceOf.size, d: designations.size, a: [...authored.keys()].filter(id => namespaceOf.has(id)).length }));

// Each capability's reads, a few at a time: its document and graph kept, its reads let go.
const capabilities = new Map(), graphs = new Map(), undrawn = new Map(), found = new Map(), queue = [...namespaceOf];
const find = (cls, capability, n, of) => { if (!found.has(cls)) found.set(cls, []); found.get(cls).push({ capability, n, of }); };
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let next; (next = queue.shift());) {
    const [capability, namespace] = next;
    let c;
    try { c = await readCircuit(read, { capability, ...(namespace ? { namespace } : {}) }); }
    catch (e) { undrawn.set(capability, e.message); continue; }
    const deck = c.scenarios[0].body, graph = circuitGraph(c);
    try { capabilities.set(capability, circuitDocument(c)); }
    catch (e) {
      // An entry scenario that publishes no boundary: no document can be built until its boundary is declared.
      if (!deck.observationMap?.boundaries?.some(b => b.scenarioId === deck.scenarioId)) find('boundary-unpublished', capability, 1, V.capabilities);
      else undrawn.set(capability, e.message);
      continue;
    }
    if (graph) graphs.set(capability, graph);
    else if ((deck.scenarios ?? []).filter(s => s.owned !== false).length > 1) find('graph-partial', capability, 1, V.capabilities);
  }
}));

// Every capability drawn: by its authored contract or the one derived from its declaration; every operation derive leaves unplaced
// is its step's finding.
const M = model({ capabilities, graphs });
let derived = 0, held = 0;
for (const id of [...capabilities.keys()].sort()) {
  const x = contractFor(id, M, authored);
  M.experiences.set(id, x.contract);
  if (x.origin === 'derived') derived++; else held++;
  for (const s of derive(capabilities.get(id), M).contract.steps) if (s.finding) find(s.finding, id, 1, V.operations);
}
// Every authored contract held to its capability's whole scenario graph.
const { problems } = align(model({ capabilities, graphs, experiences: new Map([...M.experiences].filter(([id]) => authored.has(id))) }));

// A capability no document can be built of until a finding's route is taken is held by that finding, never drawn and never a failure.
const heldBy = new Set([...found.values()].flat().filter(f => !capabilities.has(f.capability)).map(f => f.capability));
log(fill(V.tally, { drawn: capabilities.size, derived, authored: held, undrawn: undrawn.size, reads, kb: Math.round(bytes / 1024), s: ((Date.now() - started) / 1000).toFixed(1) }));
for (const [d, ids] of designations) log('  ' + fill(V.designation, { id: d, n: ids.size, drawn: [...ids].filter(id => capabilities.has(id)).length,
  held: [...ids].filter(id => heldBy.has(id)).length, undrawn: [...ids].filter(id => undrawn.has(id)).length }));
const unrouted = [...found.keys()].filter(k => !F[k]?.route);
log('\n' + V.findings);
for (const [cls, fs] of found) {
  const n = fs.reduce((a, f) => a + f.n, 0), caps = new Set(fs.map(f => f.capability));
  log('  ' + fill(V.finding, { class: cls, n, of: fs[0].of, route: F[cls]?.route ?? '', lands: F[cls]?.lands ?? '' }));
  for (const [d, ids] of designations) { const k = [...caps].filter(c => ids.has(c)).length; if (k) log('    ' + fill(V.findingIn, { id: d, n: fs.filter(f => ids.has(f.capability)).reduce((a, f) => a + f.n, 0), of: fs[0].of, caps: k })); }
}
const show = (head, lines) => { if (!lines.length) return; log('\n' + head + ' (' + lines.length + ')'); for (const l of lines) log('  ' + l); };
show(V.undrawn, [...undrawn].sort().map(([c, why]) => c + ': ' + why));
show(V.unrouted, unrouted);
show(V.problems, problems);
const any = undrawn.size + unrouted.length + problems.length;
log('\n' + (any ? fill(V.found, { undrawn: undrawn.size, unrouted: unrouted.length, problems: problems.length }) : V.clean));
return any ? 1 : 0;
}

// Run directly: the API host, through the `sfx login` session and the client's own workspace adapter.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { endpoint, token } = configuration({});
  const forward = path => fetch(endpoint + path, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' }, redirect: 'error' });
  const read = async path => {
    const response = await declaredWorkspaceResponse(new URL('http://client' + path), 'GET', forward, {});
    const text = await response.text();
    const body = text ? JSON.parse(text) : null;
    if (!response.ok) throw Object.assign(new Error(path + ' ' + response.status + ' ' + (body?.error?.code ?? body?.error ?? body?.message ?? '')), { status: response.status });
    return body;
  };
  process.exit(await sweep(read, { endpoint }));
}
