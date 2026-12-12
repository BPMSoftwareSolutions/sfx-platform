// The experience sweep and the estate read it counts the estate by (test 5 of the integration), with no host:
//   - the client lets out the estate's scenario graphs read with its cursor alone (clients/api/workspace.mjs);
//   - the prepared declaration (docs/capability-experience/estate-scenario-graphs/plan.json) compiles, through the API catalogue page's
//     own New command form, into the publication the publisher would take: the command, its route and its fixture twin; the twin is the
//     command outside its mocked read, and its fixture ends at a success: the SEJ engine makes the twin's answer of the mocked page into
//     the fixture's expected page, in the read's contract, every capability of it one the sweep can count;
//   - the statement the plan declares is statement.sql, and the pages it answered over the LocalDB stub (check-localdb.pages.json, stub
//     output) chain by their cursor and carry every operation kind, each placed or found by the rule derive gives its step;
//   - the sweep run offline (the designations' lists as Maintenance kept them from staging, the authored capabilities' reads as the kept
//     runs hold them) counts the estate from the read where it answers, says it is not counted where it does not, holds every authored
//     contract to its capability's whole graph, and exits 0 either way.
// What it expects is read from the data, the contracts and the kept reads, never typed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { sweep, censusOf } from './experience-sweep.mjs';
import { model, circuitOf, findingOf, authored, K, W } from './experience-data.js';
import { RUNS, keptReads } from './experience-kept.mjs';
import { evaluate } from './sej/js/sej.js';
import './sej/js/operators.js';
import { A, SEJ } from './api-catalogue/js/data.js';
import { W as Maintenance } from './workbench/js/data.js';
import { initial, step, view } from './api-catalogue/js/app.js';
import { act, targetIn } from './api-catalogue/js/scene.js';
import { catalogueOf } from './api-catalogue/js/catalogue-of.js';
import { engineeringParts } from './api-catalogue/js/engineering-of.js';
import { activeRead, withActive, publicationOf } from './api-catalogue/js/publication.js';

const folder = new URL('../../docs/capability-experience/estate-scenario-graphs/', import.meta.url);
const plan = JSON.parse(readFileSync(new URL('plan.json', folder), 'utf8'));
const statement = readFileSync(new URL('statement.sql', folder), 'utf8').trimEnd();
const { pages } = JSON.parse(readFileSync(new URL('check-localdb.pages.json', folder), 'utf8'));
const kept = JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/2026-12-11/maintenance-graph/reads.json.gz', import.meta.url))));
const listOf = path => kept.answers.find(a => a.path === path).body;
const [command, twin] = Object.keys(plan);
const stepsOf = id => JSON.parse(plan[id].new.ports);
const graphContract = JSON.parse(readFileSync(new URL('sej/contracts/graph.schema.json', import.meta.url), 'utf8'));
const KINDS = graphContract.$defs.operation.properties.kind.enum;
// The kind that repeats (its forEach required by the graph contract): no read publishes what it repeats, this one included.
const REPEATS = KINDS.find(k => graphContract.$defs.operation.allOf.some(r => r.if.properties.kind.const === k && r.then.required.includes('forEach')));

test('the client lets out the estate\'s scenario graphs read with its cursor alone', async () => {
  const forwardedTo = async path => { let to = null; const r = await declaredWorkspaceResponse(new URL(`http://client${path}`), 'GET', async q => { to = q; return Response.json({}); }, {}); return to ?? r.status; };
  const route = '/sfx/v1' + plan[command].new.path, cursor = pages[0].next;
  assert.equal(await forwardedTo('/workspace' + plan[command].new.path), route);
  assert.equal(await forwardedTo('/workspace' + plan[command].new.path + '?' + new URLSearchParams({ after: cursor })), route + '?' + new URLSearchParams({ after: cursor }));
  for (const bad of [{ after: cursor, also: cursor }, { after: cursor.toUpperCase() + ' ' }, { other: cursor }])
    assert.equal(await forwardedTo('/workspace' + plan[command].new.path + '?' + new URLSearchParams(bad)), 400);
});

test('the declaration compiles through the page\'s own form into the command, its route and its fixture twin', () => {
  const active = activeRead(listOf('/host-catalog/active'), null);
  const D = { ...A, liveCatalogue: true, active, catalogue: withActive(catalogueOf(A.catalogue, []), active), circuits: active.circuits, estate: [], engine: { ...Maintenance, ...SEJ }, ...engineeringParts(A) };
  let S = initial(D, { framed: true });
  for (const id of [command, twin]) {
    S = step(step(S, { edit: 'new' }, D), { form: { template: 'ports', ...plan[id].new } }, D);
    assert.ok(!targetIn(view(S, D), 'ok').disabled, id);
    S = act(S, { click: 'ok' }, D);
  }
  const payload = publicationOf(S, D);
  for (const id of [command, twin]) {
    const doc = payload.capabilities.find(c => c.document.capabilityId === id)?.document;
    assert(doc, `${id} is in the publication`);
    // Each step as the plan declares it, in its order.
    assert.deepEqual(doc.graphSource.interfaceAuthority.portBindings.map(b => [b.portId.slice(id.length + 1), b.platformCapabilityId, b.configuration]),
      stepsOf(id).map(p => [p.name, p.platform, p.configuration]));
  }
  // The command is served by its route, its query's cursor its input; the twin runs only as a fixture, with no route.
  const route = payload.operations.find(o => o.resolves?.capabilityId === command);
  assert.equal(route?.path, plan[command].new.path);
  assert.equal(route?.method, plan[command].new.method);
  assert.deepEqual(route?.input, JSON.parse(plan[command].new.routeInput));
  assert.equal(route?.resolves.outputContractId, plan[command].new.output);
  assert(!payload.operations.some(o => o.resolves?.capabilityId === twin));
  // Every command already active stays in the publication.
  for (const c of listOf('/host-catalog/active').manifest.capabilities) assert(payload.capabilities.some(x => x.document.capabilityId === c.capabilityId), c.capabilityId);
});

test('the twin is its command outside the mocked read, and its fixture ends at the page, a success the sweep can count', () => {
  const [c, t] = [stepsOf(command), stepsOf(twin)];
  assert.deepEqual(t.map(p => p.name), c.map(p => p.name));
  for (const i of [0, 2]) assert.deepEqual(t[i], c[i], `${c[i].name} is the command's`);
  assert.notEqual(t[1].platform, c[1].platform, 'the twin\'s read is mocked');
  const [fx] = plan[twin].fixtures;
  const envelope = JSON.parse(/^SELECT N'([\s\S]*)' AS value$/.exec(t[1].configuration.statement)[1].replace(/''/g, "'"));
  assert.deepEqual(evaluate(t[2].configuration.expression, { root: fx.input, input: envelope }), fx.expected);
  // A success: the page in the command's own contract, its capabilities the retained ones, never a code.
  assert.equal(fx.expected.contractId, plan[command].new.output);
  assert(!('code' in fx.expected) && fx.expected.capabilities.length);
  for (const cap of fx.expected.capabilities) {
    const { graph, boundary } = censusOf(cap), M = model({ graphs: new Map([[cap.id, graph]]) });
    assert(boundary, `${cap.id} publishes its boundary`);
    for (const o of circuitOf(M, { id: cap.id })) { const k = findingOf(K, o); if (k) assert(K.derive.findings[k].route, `${cap.id} ${o.name}`); }
  }
});

test('the statement is statement.sql, and its stub pages chain by their cursor and carry every operation kind, each placed or found', () => {
  assert.equal(JSON.parse(plan[command].new.ports)[0].configuration.expression.fields.dispatchRequest.fields.statement.then.value, statement);
  pages.forEach((p, i) => assert.equal(p.next ?? null, i < pages.length - 1 ? p.capabilities.at(-1).id : null));
  const ids = pages.flatMap(p => p.capabilities.map(c => c.id));
  assert.deepEqual(ids, [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  assert.equal(new Set(ids).size, ids.length);
  const ops = pages.flatMap(p => p.capabilities.flatMap(c => { const M = model({ graphs: new Map([[c.id, censusOf(c).graph]]) }); return circuitOf(M, { id: c.id }); }));
  assert.deepEqual([...new Set(ops.map(o => o.does))].sort(), [...KINDS].sort());
  // Each kind placed where the read places it and, where the read can leave it so, found: by the rule derive gives its step. The kind
  // that repeats is found every time, since the read does not publish what it repeats.
  for (const kind of KINDS) {
    const of = ops.filter(o => o.does === kind), rule = K.derive.operations[kind];
    if (kind === REPEATS) assert(of.every(o => findingOf(K, o) === rule.unplaced), `${kind} found every time`);
    else assert(of.some(o => !findingOf(K, o)), `${kind} placed`);
    if (rule.unplaced) assert(of.some(o => findingOf(K, o) === rule.unplaced), `${kind} found`);
  }
  assert(pages.flatMap(p => p.capabilities).some(c => !censusOf(c).boundary), 'a capability publishes no boundary');
});

// The sweep, offline: the lists as kept, the census from the stub pages (or not published), the authored capabilities as the kept runs hold
// their reads (each by the path the page read it at: the entry scenario named, OV3's without its namespace).
const circuits = await Promise.all(RUNS.map(keptReads));
const circuitRead = async path => {
  const u = new URL('http://x' + path), m = /^\/workspace\/circuits\/([^/]+)\/(scenario|details)$/.exec(u.pathname), tries = [path];
  if (m) {
    if (m[2] === 'scenario' && !u.searchParams.has('scenarioId')) { const s = new URL(u); s.searchParams.set('scenarioId', m[1]); tries.push(s.pathname + s.search); }
    const bare = new URL(u); bare.searchParams.delete('namespaceId'); tries.push(bare.pathname + bare.search);
  }
  let last;
  for (const p of tries) for (const r of circuits) { try { return await r(p); } catch (e) { last = e; } }
  throw last;
};
const askWith = census => async path => {
  if (path === '/workspace/circuits') return listOf('/circuits');
  if (path === '/workspace/host-catalog/active') return listOf('/host-catalog/active');
  if (path.startsWith('/workspace' + plan[command].new.path)) return census(new URL('http://x' + path).searchParams.get('after'));
  return circuitRead(path);
};

test('the sweep counts the estate from its scenario graphs read, and holds every authored contract to its capability\'s whole graph', async () => {
  const lines = [], byCursor = new Map(pages.map((p, i) => [i ? pages[i - 1].next : null, p]));
  const code = await sweep(askWith(after => byCursor.get(after)), { endpoint: 'kept reads', log: s => lines.push(s) });
  const out = lines.join('\n');
  assert.equal(code, 0, out);
  assert(out.includes(W.sweep.clean), out);
  // Every page read, every class the stub carries counted with its route.
  const counted = pages.flatMap(p => p.capabilities).flatMap(c => { const M = model({ graphs: new Map([[c.id, censusOf(c).graph]]) }); return circuitOf(M, { id: c.id }).map(o => findingOf(K, o)).filter(Boolean); });
  for (const k of new Set(counted)) assert(out.includes(K.derive.findings[k].route), k);
  for (const id of authored.keys()) assert(lines.some(l => l.includes(id)), id);
});

test('until the read is published, the sweep says the estate\'s operations are not counted, and still holds the authored contracts', async () => {
  const lines = [];
  const code = await sweep(askWith(() => { throw Object.assign(new Error('OPERATION_NOT_DECLARED'), { status: 404 }); }), { endpoint: 'kept reads', log: s => lines.push(s) });
  assert.equal(code, 0, lines.join('\n'));
  const unread = W.sweep.censusUnread.slice(0, W.sweep.censusUnread.indexOf('{'));
  assert(lines.some(l => l.includes(unread)), lines.join('\n'));
});
