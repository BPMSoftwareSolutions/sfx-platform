// Holds the capability catalogue contract (docs/sla/capability-catalogue.md) to everything it names, end to end.
// The first part checks that each binding resolves: the backend's objects and operations, the UI's surfaces and what
// they show, and each objective's measure in the receipt and the ledger. The second part holds the SFX platform to
// the contract. Those tests stay red until the platform conforms: a departure is never written down as expected.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { problems, unknown } from '../../live-circuit/circuit/contract-check.js';
import { at, conformance, contractPath, digestOf, fieldOf, load, markdownPath, readJson, readsIn, repoRoot } from './capability-catalogue.mjs';

const L = load();
const { contract: C } = L;
const md = fs.readFileSync(path.join(repoRoot, markdownPath), 'utf8').replace(/\r\n/g, '\n');
const ids = (list) => list.map((x) => x.id);
const R = new Set(ids(C.requirements)), O = new Set(ids(C.objectives)), OBJ = new Map(C.objects.map((o) => [o.id, o]));
const OPS = new Map(C.operations.map((o) => [o.id, o])), SURF = new Map(C.surfaces.map((s) => [s.id, s]));
const exists = (file) => fs.existsSync(path.join(repoRoot, file));

// Binding: the contract and its schemas.

test('the contract, every schema it pins and every day of its ledger hold to their contracts, with no keyword left unchecked', () => {
  for (const [file, schema] of L.schemas) assert.deepEqual(unknown(schema), [], file);
  assert.deepEqual(problems(L.schemas.get(contractPath), C), []);
  const ledger = L.schemas.get(C.observations.schema);
  for (const day of L.ledger) assert.deepEqual(problems(ledger, day.body), [], day.file);
});

test('each pinned schema is the one the contract was written against: a schema changes only with its pin', () => {
  for (const o of C.objects.filter((x) => x.schema)) assert.equal(digestOf(o.schema), o.sha256, `${o.id}: ${o.schema}`);
  assert.equal(digestOf(C.observations.schema), C.observations.sha256, C.observations.schema);
});

test('the governing document and the contract name the same requirements and objectives, in the same order', () => {
  const required = [...md.matchAll(/^- \*\*(CAT-[A-Z-]+)\.\*\*/gm)].map((m) => m[1]);
  const slos = md.split(/^## /m).find((s) => s.startsWith('Service level objectives')) ?? '';
  const objectives = [...slos.matchAll(/^\| (CAT-SLO-[A-Z-]+) \|/gm)].map((m) => m[1]);
  assert.deepEqual(required, ids(C.requirements));
  assert.deepEqual(objectives, ids(C.objectives));
  assert.equal(new Set([...required, ...objectives]).size, required.length + objectives.length);
});

test('the index holds no body: an entry carrying a fixture or a document whole departs from it', () => {
  const index = L.schemas.get(OBJ.get('index').schema), digest = 'sha256:' + 'a'.repeat(64);
  const fixture = { digest, bytes: 4, outcome: 'RETURNED', proves: 'success' };
  const entry = { namespaceId: 'sidefx:capabilities', capabilityId: 'read-x', documentDigest: digest, documentBytes: 10, fixtures: [fixture], route: null, calls: [], state: { reads: [], writes: [] } };
  const of = (capability) => ({ contractId: 'host-catalog.v1', generation: 2, parent: digest, capabilities: [capability] });
  assert.deepEqual(problems(index, of(entry)), []);
  assert.notDeepEqual(problems(index, of({ ...entry, fixtures: [{ ...fixture, input: {} }] })), []);
  assert.notDeepEqual(problems(index, of({ ...entry, fixtures: [{ digest, bytes: 4 }] })), []);
  assert.notDeepEqual(problems(index, of({ ...entry, document: { steps: [] } })), []);
  const route = { method: 'GET', path: '/events', operation: { ...OPS.get('read-index').characteristics, result: 'stream' } };
  assert.deepEqual(problems(index, of({ ...entry, route })), []);
  assert.notDeepEqual(problems(index, of({ ...entry, route: { ...route, method: 'POST' } })), []);
  assert.notDeepEqual(problems(index, of({ ...entry, route: { ...route, operation: OPS.get('publish').characteristics } })), []);
});

test('the Publishing design groups the bound queries by opening the page or opening one object', () => {
  const { reads } = readJson('live-circuit/circuit/api-catalogue/data/publishing.json');
  const page = C.surfaces.find((s) => s.id === 'api-catalogue');
  for (const [when, expected] of [['open', page.reads], ['opened', page.opens]]) {
    assert.deepEqual(ids(reads.filter((r) => r.when === when)), expected);
  }
  for (const read of reads) {
    const op = OPS.get(read.id);
    assert.equal(op.characteristics.intent, 'query');
    assert.equal(op.route.method, read.route.method);
    // Receipts are currently read per retained run, not through an aggregate route.
    if (read.id !== 'read-receipt') assert.equal(op.route.path, '/sfx/v1' + read.route.path);
  }
});

// Binding: backend.

test('backend: every requirement binds to objects and operations the contract holds, at parts their schemas have', () => {
  for (const r of C.requirements) for (const b of r.backend) {
    if (b.operation) { assert.ok(OPS.has(b.operation), `${r.id}: no operation ${b.operation}`); continue; }
    const o = OBJ.get(b.object);
    assert.ok(o, `${r.id}: no object ${b.object}`);
    if (b.at) assert.ok(o.schema && at(L.schemas.get(o.schema), b.at) !== undefined, `${r.id}: ${b.object} has no ${b.at}`);
  }
});

test('backend: every operation takes, executes and answers objects the contract holds, and names requirements it has', () => {
  for (const op of C.operations) {
    for (const o of [op.takes, op.executes, ...op.answers.map((a) => a.object)].filter(Boolean)) assert.ok(OBJ.has(o), `${op.id}: no object ${o}`);
    for (const id of [...op.requirements, ...(op.departs ?? [])]) assert.ok(R.has(id), `${op.id}: no requirement ${id}`);
  }
});

// The product contract's Capability invocation and execution characteristics: every operation is a capability
// invocation, described by the four characteristics it names, in a combination its Supported API operations table
// names. The schema carries both, by the product contract's own words. An objective measuring a read measures a
// synchronous query, and one measuring a run measures an asynchronous invocation.
const INVOCATION = '### Capability invocation and execution characteristics', SUPPORTED = '#### Supported API operations';
const sectionAfter = (text, heading) => { const from = text.indexOf(heading); return from < 0 ? '' : text.slice(from + heading.length).split(/^#{2,4} /m)[0]; };
const rowsOf = (section) => [...section.matchAll(/^\| ([^|]+?) \|/gm)].map((m) => m[1]).filter((c) => !/^(Characteristic|Operation|-+)$/.test(c));

test('backend: every operation is a capability invocation with the product contract\'s four characteristics, in a combination it supports', () => {
  const product = fs.readFileSync(path.join(repoRoot, 'docs/sla/product-contract.md'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(product, new RegExp(`^${INVOCATION}$`, 'm'), 'the product contract defines capability invocation');
  const operation = L.schemas.get(contractPath).properties.operations.items;
  const characteristics = operation.properties.characteristics;
  assert.deepEqual(Object.values(characteristics?.properties ?? {}).map((p) => p.title), rowsOf(sectionAfter(product, INVOCATION)),
    'the schema names the characteristics the product contract names, in its order');
  const supported = operation.allOf.find((x) => x.oneOf)?.oneOf ?? [];
  assert.deepEqual(supported.map((s) => s.title), rowsOf(sectionAfter(product, SUPPORTED)),
    'the schema admits exactly the operations the product contract supports, in its order');
  for (const op of C.operations) {
    const fits = supported.filter((s) => problems({ ...s, $defs: L.schemas.get(contractPath).$defs }, op).length === 0);
    assert.equal(fits.length, 1, `${op.id}: ${JSON.stringify(op.characteristics)} on ${JSON.stringify(op.route)} is not one supported operation`);
  }
});

test('backend: an objective measuring a read measures synchronous queries, and one measuring a run asynchronous invocations', () => {
  const of = new Map(C.operations.map((op) => [op.id, op.characteristics]));
  const mode = { read: (c) => c?.intent === 'query' && c?.mode === 'synchronous', run: (c) => c?.mode === 'asynchronous' };
  for (const o of C.objectives) for (const id of o.measure.where.operation ?? []) {
    if (mode[o.measure.kind]) assert.ok(mode[o.measure.kind](of.get(id)), `${o.id} measures a ${o.measure.kind}, and ${id} is ${JSON.stringify(of.get(id))}`);
  }
});

// Binding: UI.

test('UI: every surface is a page of the shell\'s navigation in both clients, its code exists and draws the views it names', () => {
  const navigation = JSON.stringify(readJson('live-circuit/circuit/shell/data/navigation.json'));
  for (const s of C.surfaces) {
    assert.ok(navigation.includes(`"${s.page}"`), `${s.id}: ${s.page} is not in the navigation`);
    for (const f of s.code) assert.ok(exists(f), `${s.id}: no ${f}`);
    const code = s.code.map((f) => fs.readFileSync(path.join(repoRoot, f), 'utf8')).join('\n');
    for (const v of new Set(s.shows.map((x) => x.view).filter(Boolean))) assert.ok(code.includes(`'${v}'`), `${s.id}: no view ${v}`);
    for (const op of [...s.reads, ...s.opens, ...s.acts]) assert.ok(OPS.has(op), `${s.id}: no operation ${op}`);
  }
});

test('UI: every requirement and every objective is shown to the person on some surface', () => {
  const shown = C.surfaces.flatMap((s) => s.shows.flatMap((x) => [...x.requirements, ...x.objectives]));
  for (const id of shown) assert.ok(R.has(id) || O.has(id), `shows ${id}, which the contract does not hold`);
  assert.deepEqual([...R, ...O].filter((id) => !shown.includes(id)), []);
});

test('UI: the Publishing view judges by the contract\'s objectives, each as the contract measures it, under its environment', () => {
  const P = readJson('live-circuit/circuit/api-catalogue/data/publishing.json');
  const pairs = (list) => list.map((c) => [c.value, c.max]);
  assert.equal(Object.hasOwn(P, 'budgets'), false, 'the view keeps budgets of its own');
  assert.deepEqual(ids(P.objectives), ids(C.objectives));
  for (const o of C.objectives) {
    const p = P.objectives.find((x) => x.id === o.id), where = o.measure.where;
    assert.deepEqual(pairs(p.checks), pairs(o.measure.checks), `${o.id} checks`);
    assert.deepEqual(pairs(p.within), pairs(o.measure.within), `${o.id} within`);
    assert.equal(p.quantile, o.measure.quantile, `${o.id} quantile`);
    assert.equal(p.of, { read: 'read', blocked: 'blocked' }[o.measure.kind] ?? (where.operation ? 'run' : where.surface ? 'page' : p.of), `${o.id} observes`);
  }
  assert.equal(P.limits.delivery.ms, C.environment.kernelDeliveryBoundMs);
  assert.equal(P.limits.memory.request, C.environment.podRequest.memoryBytes);
  const check = (id, value) => C.objectives.find((o) => o.id === id).measure.checks.find((c) => c.value === value).max;
  assert.equal(check('CAT-SLO-HEADROOM', 'kernelMs'), C.environment.kernelDeliveryBoundMs / 2);
  assert.equal(check('CAT-SLO-HEADROOM', 'memoryBytes'), C.environment.podRequest.memoryBytes);
});

// Binding: observability.

test('observability: each value an objective reads from a receipt is a field the receipt\'s schema declares', () => {
  const receipt = L.schemas.get(OBJ.get('receipt').schema);
  for (const o of C.objectives) for (const [value, pointer] of Object.entries(o.measure.receipt)) {
    const f = fieldOf(receipt, pointer);
    assert.ok(f && (f.type === 'integer' || f.type === 'number' || f.type === 'array'), `${o.id}: ${value} reads ${pointer}, which no receipt holds as a number`);
  }
});

test('observability: each objective depends on requirements the contract holds, and measures values that operations or pages can give', () => {
  for (const o of C.objectives) {
    for (const r of o.dependsOn) assert.ok(R.has(r), `${o.id}: no requirement ${r}`);
    for (const op of o.measure.where.operation ?? []) assert.ok(OPS.has(op), `${o.id}: no operation ${op}`);
    for (const s of o.measure.where.surface ?? []) assert.ok(SURF.has(s), `${o.id}: no surface ${s}`);
  }
});

test('observability: every observation is of a requirement or objective the contract holds, by its kind, on operations and surfaces it has', () => {
  for (const ob of L.observations) {
    if (ob.kind === 'conformance') assert.ok(R.has(ob.of), `${ob.id}: no requirement ${ob.of}`);
    else assert.equal(C.objectives.find((o) => o.id === ob.of)?.measure.kind, ob.kind, `${ob.id}: ${ob.of} measures no ${ob.kind}`);
    if (ob.operation) assert.ok(OPS.has(ob.operation), ob.id);
    if (ob.surface) assert.ok(SURF.has(ob.surface), ob.id);
  }
  assert.equal(new Set(L.observations.map((o) => o.id)).size, L.observations.length, 'observation ids are unique');
});

test('observability: the departures the governing document records are exactly what the ledger computes as breached', () => {
  const section = md.split(/^## /m).find((s) => s.startsWith('Conformance on '));
  assert.ok(section, 'the governing document has a Conformance section');
  const recorded = new Set([...section.matchAll(/Breaches ([^.]+)\./g)].flatMap((m) => m[1].match(/CAT-[A-Z-]*[A-Z]/g)));
  const c = conformance(L);
  const breached = Object.entries({ ...c.requirements, ...c.objectives }).filter(([, v]) => v === 'breached').map(([id]) => id);
  assert.deepEqual([...recorded].sort(), breached.sort());
});

// Feasibility: what is reachable, each verdict computed and every figure linked to where it is retained.

const VERDICT_WORDS ={ reachable: 'Reachable', narrow: 'Narrow', 'not-reachable': 'Not reachable', unverified: 'Unverified' };
const verdictOf = (o) => {
  const f = o.feasibility;
  if (f.evidence.some((e) => e.class === 'assumed')) return 'unverified';
  const each = o.measure.checks.map((c) => { const b = f.best[c.value]; return b.high <= c.max ? 'reachable' : b.low <= c.max ? 'narrow' : 'not-reachable'; });
  return each.includes('not-reachable') ? 'not-reachable' : each.includes('narrow') ? 'narrow' : 'reachable';
};

test('feasibility: each objective judges every value it checks, and its verdict is the one its best figures and evidence give', () => {
  for (const o of C.objectives) {
    assert.deepEqual(Object.keys(o.feasibility.best).sort(), o.measure.checks.map((c) => c.value).sort(), o.id);
    for (const [v, b] of Object.entries(o.feasibility.best)) assert.ok(b.low <= b.high, `${o.id} ${v}: low above high`);
    assert.equal(o.feasibility.verdict, verdictOf(o), o.id);
    assert.ok(o.feasibility.evidence.some((e) => e.class === 'measured' || e.class === 'code'), `${o.id} rests on no measurement`);
  }
});

test('feasibility: every figure that is not assumed links to a line that holds its quote', () => {
  const lost = [];
  for (const o of C.objectives) for (const e of o.feasibility.evidence.filter((x) => x.ref)) {
    const [file, line] = e.ref.split('#L');
    if (!exists(file)) { lost.push(`${o.id}: no ${file}`); continue; }
    const rows = fs.readFileSync(path.join(repoRoot, file), 'utf8').split(/\r?\n/), now = rows.findIndex((r) => r.includes(e.quote)) + 1;
    if (!(rows[Number(line) - 1] ?? '').includes(e.quote)) lost.push(`${o.id}: ${e.ref} does not hold "${e.quote}"${now ? `, which now stands at #L${now}` : ''}`);
  }
  assert.deepEqual(lost, []);
});

test('feasibility: the governing document draws each objective\'s verdict and links every figure behind it', () => {
  const section = md.split(/^## /m).find((s) => s.startsWith('What is reachable'));
  assert.ok(section, 'the governing document has a What is reachable section');
  for (const o of C.objectives) {
    const row = section.split('\n').find((l) => l.startsWith(`| ${o.id} |`));
    assert.ok(row, `${o.id} has no row`);
    assert.ok(row.includes(`**${VERDICT_WORDS[o.feasibility.verdict]}**`), `${o.id}: the row does not say ${VERDICT_WORDS[o.feasibility.verdict]}`);
    for (const e of o.feasibility.evidence.filter((x) => x.ref)) {
      const [file, line] = e.ref.split('#L');
      const target = `](${path.posix.relative('docs/sla', file)}#L${line})`;
      assert.ok(row.includes(target), `${o.id}: the row does not link ${e.ref}`);
    }
  }
});

// Conformance: the SFX platform held to the contract. Red until the platform aligns.

test('CAT-PAGES: each surface\'s code makes only the catalogue reads its contract names', () => {
  for (const s of C.surfaces) assert.deepEqual(readsIn(C, s.code).filter((op) => ![...s.reads, ...s.opens].includes(op)), [], `${s.id} reads beyond its contract`);
});

test('CAT-STATE: runs with no receipt, writing or settled, withhold no action', async () => {
  await import('../frontend-kernel/register.mjs');
  const { moveBlock } = await import('../../live-circuit/circuit/api-catalogue/js/model.js');
  const M = await import('../../live-circuit/circuit/api-catalogue/js/publishing.js');
  const surface = readJson('live-circuit/circuit/api-catalogue/data/surface.json'), publishing = readJson('live-circuit/circuit/api-catalogue/data/publishing.json');
  const now = Date.now(), iso = (minutes) => new Date(now - minutes * 60000).toISOString(), bound = C.environment.kernelDeliveryBoundMs;
  // Two runs past their delivery bound and one within it, none with a receipt, after an activation that answered.
  const runs = [{ run: 'a-activate', admitted: iso(60), completed: iso(58), receipt: { operation: 'activate', status: 'ACTIVATED', generation: 83 } },
    { run: 'b-lost', admitted: iso(30), completed: null, receipt: null }, { run: 'c-lost', admitted: iso(20), completed: null, receipt: null },
    { run: 'd-writing', admitted: new Date(now - bound / 2).toISOString(), completed: null, receipt: null }];
  assert.ok(now - Date.parse(runs[1].admitted) > bound);
  const D = { surface, publishing, runs: { runs } }, P = { clock: now, runs: [] };
  assert.deepEqual(M.unansweredOf(P, D).map((r) => [r.run, M.writingOf(P, D, r)]), [['b-lost', false], ['c-lost', false], ['d-writing', true]]);
  // A move is offered whatever the runs: the page's eligibility reads no run history.
  const active = { id: '83@aaaaaaaa', generation: 83, digest: 'sha256:' + 'a'.repeat(64), state: 'active' };
  const next = { id: '84@bbbbbbbb', generation: 84, digest: 'sha256:' + 'b'.repeat(64), follows: active.digest, state: 'candidate' };
  const S = { gens: [active, next], pointer: active.id, publishing: false };
  assert.equal(moveBlock(S, { ...D, store: { runs: { runs } }, pendingRun: 'c-lost' }, next, 'activate'), null, 'Activate is withheld');
  assert.equal(moveBlock({ ...S, gens: [{ ...active, state: 'past' }, { ...next, state: 'active' }], pointer: next.id }, D, active, 'rollback'), null, 'Roll back is withheld');
});

test('CAT-SIGNALS: each figure the Publishing view judges is drawn holding at its objective\'s target and missing past it', async () => {
  await import('../frontend-kernel/register.mjs');
  const { costOf } = await import('../../live-circuit/circuit/api-catalogue/js/publishing-draw.js');
  const state = (id) => C.signals.states.find((s) => s.id === id).tones;
  // The page's own words and data; the run history and the whole form's size it compares against are the least costOf reads.
  const D = { surface: readJson('live-circuit/circuit/api-catalogue/data/surface.json'), publishing: readJson('live-circuit/circuit/api-catalogue/data/publishing.json'),
    active: { whole: { manifest: 1, documents: 1 } },
    runs: { runs: [{ run: 'w-publish', admitted: '2026-12-01T00:00:00Z', completed: '2026-12-01T00:01:00Z', receipt: { operation: 'publish', generation: 1 } },
      { run: 'w-activate', admitted: '2026-12-01T00:02:00Z', completed: '2026-12-01T00:05:00Z', receipt: { operation: 'activate', generation: 1, fixtures: { ran: 1 } } }] } };
  const toneOf = (html, id) => html.match(new RegExp(`tile tone-([a-z]+)"[^>]*data-t="tile:${id}"`))?.[1];
  const missed = [];
  for (const s of C.surfaces) for (const show of s.shows) for (const sig of show.signals ?? []) {
    const o = C.objectives.find((x) => x.id === sig.objective), max = o.measure.checks.find((c) => c.value === sig.value).max;
    const [, , field] = o.measure.receipt[sig.value].split('/');
    for (const operation of o.measure.where.operation) for (const [value, want] of [[max, 'holds'], [max + 1, 'misses']]) {
      // Each receipt holds to the receipt's schema: its changes are named, so a publication's time is in its objective's scope.
      const receipt = { operation, generation: null, writes: [], changes: [{ action: 'revise', capability: 'read-x' }], fixtures: { fresh: 1, passed: 1, reused: 0, apart: 0 },
        cost: { sent: 1, written: 0, read: 0, ms: 1, memory: 1, deliveries: 1, largest: 1, kernelMs: 1, [field]: value } };
      const tone = toneOf(costOf({}, D, receipt), sig.drawnAs);
      if (!state(want).includes(tone)) missed.push(`${sig.objective} ${operation} ${sig.value} ${value}: drawn ${tone}, the contract says ${want}`);
    }
  }
  assert.deepEqual(missed, []);
});

test('CAT-PLAN: the activation plan names every reason the requirement runs a fixture fresh for', () => {
  for (const r of C.requirements) for (const b of r.backend.filter((x) => x.includes)) {
    const part = at(L.schemas.get(OBJ.get(b.object).schema), b.at);
    assert.deepEqual(b.includes.filter((v) => !part?.enum?.includes(v)), [], `${r.id}: ${b.object} ${b.at}`);
  }
});
