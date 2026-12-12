// The experience sweep across both designations (decision 14 of the integration, test 5), in seconds: it reads lists and graphs,
// never every capability's circuit. What the engine draws of any capability, whatever its circuit holds, is proved offline by
// experience-derive.test.mjs; this sweep says what the estate holds now, and holds the authored contracts to it.
//   1. Both designations, as their lists count them: the estate's catalogue of circuits (/workspace/circuits: sidefx:capabilities and
//      sidefx:platform-capabilities, each its namespace) and the API catalogue's active generation (/workspace/host-catalog/active),
//      with the classes the lists show, counted by Maintenance's own sweep (workbench/js/sweep-of.js sweepOf).
//   2. Every operation of the estate's capabilities placed by its kind, from the estate's scenario graphs read
//      (/workspace/estate-model/scenario-graphs, a page of capabilities at a time): each is a finding of its class where the read leaves
//      it unplaced, by the rule derive gives its step (experience-data.js findingOf), and a capability whose scenarios publish no
//      boundary (no scenario with an event, or an input contract or authority left unresolved) is boundary-unpublished. Until that read
//      is published, the sweep says so and counts no operation.
//   3. Every authored contract held to its capability's whole scenario graph (experience-align.js), from that capability's own two
//      reads (experience-derive.js readCircuit), each of its steps holding.
// It exits 1 when an authored contract has an alignment problem or its capability is not drawn, or a finding's class has no route
// (kinds.json derive.findings); 2 when it cannot read a designation's list. A finding with its route is no failure. Its words are
// the experience's (experience/data/words.json sweep).
// Reads only, through the `sfx login` session (clients/api/sfx-api.mjs configuration); the session's bearer goes in each read's
// header and nowhere else. Never in CI, never on a schedule: run it when kinds.json derive or an authored contract changes.
//   node live-circuit/circuit/experience-sweep.mjs
//   sweep(read, { endpoint, log }) → its exit code; read(path) answers a workspace read, as the client's adapter does
import { pathToFileURL } from 'node:url';
import { configuration } from '../../clients/api/sfx-api.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { readCircuit, circuitDocument, circuitGraph } from './experience-derive.js';
import { align } from './experience-align.js';
import { model, authored, circuitOf, findingOf, localName, W, K, fill } from './experience-data.js';
import { sweepOf } from './workbench/js/sweep-of.js';
import { W as Maintenance } from './workbench/js/data.js';

const V = W.sweep, F = K.derive.findings, ESTATE = '/workspace/circuits', CATALOGUE = '/workspace/host-catalog/active', GRAPHS = '/workspace/estate-model/scenario-graphs';
const BOUNDARY = 'boundary-unpublished';
const sha = d => (typeof d === 'string' && /^(sha256:)?[0-9a-f]{64}$/i.test(d) ? 'sha256:' + d.replace(/^sha256:/, '').toLowerCase() : null);

// One capability of the estate's scenario graphs read (estate-scenario-graphs.v1) as the shared reader's graph (workbench/js/graph-of.js),
// so circuitOf reads both alike; and whether its scenarios publish a boundary.
export function censusOf(c) {
  const graph = { capability: { id: c.id, digest: sha(c.digest) }, scenarios: (c.scenarios ?? []).map(s => ({ id: s.id, digest: sha(s.digest),
    operations: (s.operations ?? []).map(o => ({ id: localName(o.id, c.id), operationId: o.id, kind: o.kind, port: o.port ?? null,
      ...(o.kind === 'invoke-scenario' && o.target ? { targetScenarioId: o.target } : {}),
      ...(o.kind === 'for-each' ? { forEach: { collection: null, element: {}, body: null, provider: null, bound: null } } : {}) })) })) };
  return { graph, boundary: graph.scenarios.length > 0 && c.scenarios.some(s => s.event) && !c.scenarios.some(s => s.unresolved > 0) };
}

export async function sweep(ask, { endpoint, log = console.log } = {}) {
  const started = Date.now();
  let reads = 0, bytes = 0;
  const read = async path => { reads++; const body = await ask(path); bytes += JSON.stringify(body ?? null).length; return body; };
  log(fill(V.head, { endpoint }));

  // 1. Both designations, as their lists count them.
  let circuits, active;
  try {
    const body = await read(ESTATE);
    circuits = body?.capabilities ?? body?.circuits ?? (Array.isArray(body) ? body : []);
    active = await read(CATALOGUE);
  } catch (e) { log(fill(V.failed, { why: e.message })); return 2; }
  const listed = sweepOf({ circuits, active, graphs: {}, at: new Date().toISOString(), words: Maintenance.surface.agent.sweep });
  log('\n' + V.designations);
  for (const d of listed.designations) log('  ' + (d.store === 'catalogue'
    ? fill(V.catalogue, { id: d.id, generation: d.generation, n: d.capabilities, routes: d.routes, shared: d.shared?.join(', ') || V.none })
    : fill(V.estate, { id: d.id, n: d.capabilities })));
  const found = new Map(), find = (cls, designation, n) => found.set(`${cls}\u0000${designation}`, (found.get(`${cls}\u0000${designation}`) ?? 0) + n);
  for (const f of listed.findings.filter(f => f.class === BOUNDARY)) log('  ' + fill(V.listed, { class: f.class, designation: f.designation, n: f.count, of: V.capabilities, route: F[f.class]?.route ?? '', lands: F[f.class]?.lands ?? '' }));

  // 2. Every operation of the estate placed by its kind, from the estate's scenario graphs, a page at a time.
  const nsOf = new Map(circuits.map(c => [c.capabilityId ?? c.id, c.namespaceId ?? null]));
  let pages = 0, counted = 0, unread = null;
  try {
    for (let after = null; ;) {
      const page = await read(GRAPHS + (after ? '?' + new URLSearchParams({ after }) : ''));
      pages++;
      for (const c of page.capabilities ?? []) {
        counted++;
        const { graph, boundary } = censusOf(c), ns = c.namespace ?? nsOf.get(c.id) ?? null;
        if (!boundary) find(BOUNDARY, ns, 1);
        const M = model({ graphs: new Map([[c.id, graph]]) });
        for (const o of circuitOf(M, { id: c.id })) { const k = findingOf(K, o); if (k) find(k, ns, 1); }
      }
      if (!page.next || page.next === after) break;
      after = page.next;
    }
  } catch (e) { unread = e.message; }
  if (unread) log('\n' + fill(V.censusUnread, { why: unread }));
  else {
    log('\n' + fill(V.census, { pages, n: counted }));
    for (const [key, n] of [...found].sort()) {
      const [cls, designation] = key.split('\u0000');
      log('  ' + fill(V.finding, { class: cls, designation, n, of: cls === BOUNDARY ? V.capabilities : V.operations, route: F[cls]?.route ?? '', lands: F[cls]?.lands ?? '' }));
    }
  }

  // 3. Every authored contract, held to its capability's whole scenario graph from that capability's own two reads.
  const undrawn = new Map(), problems = [];
  log('\n' + V.authored);
  for (const [id, E] of authored) {
    if (!nsOf.has(id)) { undrawn.set(id, V.notListed); continue; }
    let c;
    try { c = await readCircuit(read, { capability: id, ...(nsOf.get(id) ? { namespace: nsOf.get(id) } : {}) }); }
    catch (e) { undrawn.set(id, e.message); continue; }
    let doc;
    try { doc = circuitDocument(c); } catch (e) { undrawn.set(id, e.message); continue; }
    const graph = circuitGraph(c), M = model({ capabilities: new Map([[id, doc]]), graphs: new Map(graph ? [[id, graph]] : []), experiences: new Map([[id, E]]) });
    const A = align(M);
    problems.push(...A.problems);
    const holding = [...(A.steps.get(id) ?? new Map()).values()].filter(s => s.status === 'holds').length;
    log('  ' + fill(V.holds, { capability: id, steps: holding, drawn: E.aligns.scenarios?.length ?? 1, scenarios: graph?.scenarios.length ?? 1 }));
  }

  const unrouted = [...new Set([...found.keys()].map(k => k.split('\u0000')[0]))].filter(k => !F[k]?.route);
  const show = (head, lines) => { if (!lines.length) return; log('\n' + head + ' (' + lines.length + ')'); for (const l of lines) log('  ' + l); };
  show(V.undrawn, [...undrawn].map(([c, why]) => c + ': ' + why));
  show(V.unrouted, unrouted);
  show(V.problems, problems);
  log('\n' + fill(V.tally, { reads, kb: Math.round(bytes / 1024), s: ((Date.now() - started) / 1000).toFixed(1) }));
  const any = undrawn.size + unrouted.length + problems.length;
  log(any ? fill(V.found, { undrawn: undrawn.size, unrouted: unrouted.length, problems: problems.length }) : V.clean);
  return any ? 1 : 0;
}

// Run directly: the API host, through the `sfx login` session and the client's own workspace adapter.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { endpoint, token } = configuration({});
  const forward = path => fetch(endpoint + path, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' }, redirect: 'error' });
  const read = async path => {
    const response = await declaredWorkspaceResponse(new URL('http://client' + path), 'GET', forward, {});
    const text = await response.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = null; }
    if (!response.ok) throw Object.assign(new Error(path + ' ' + response.status + ' ' + (body?.error?.code ?? body?.error ?? body?.code ?? body?.message ?? '')), { status: response.status });
    return body;
  };
  process.exit(await sweep(read, { endpoint }));
}
