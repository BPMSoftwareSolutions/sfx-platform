// The API catalogue's engineering, held to its own contracts before anything is drawn: data/commands.json names every command the areas read
// and run, with its route, request and answer in contracts/engineering.schema.json; the design's data, as each read would answer it, holds to
// those contracts and projects back to what the design draws; every request a change sends holds to its command's request; a run's answer
// reads as done, refused or not published; and with nothing read, or nothing published, each area is drawn as that, never as an empty area.
// The estate's capability IDs and the host's answers on every route are retained evidence (docs/maintenance/evidence/2026-12-08/
// api-catalogue-engineering, read with GET only). The design's data is its bundle at the adopted revision (design reference for tests only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A, contracts } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { problems } from '../contract-check.js';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { beatsOf, act } from './js/scene.js';
import { initial, step, view } from './js/app.js';
import { applyChange, objectOf, preflightOf, revisionsOf, stageChange, changeOf } from './js/engineering.js';
import { commandOf, engineeringParts, engineeringRead, readsOf, routeOf } from './js/engineering-of.js';
import { admissionOf, publishedOf, ranOf, requestOf, storeRequestOf } from './js/engineering-runs.js';
import { designAnswers, designD } from './design-answers.mjs';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const evidence = new URL('../../../docs/maintenance/evidence/2026-12-08/api-catalogue-engineering/', import.meta.url);
const estateIds = new Set(JSON.parse(await readFile(new URL('estate-capability-ids.json', evidence), 'utf8')).capabilityIds);
const routesRead = JSON.parse(await readFile(new URL('routes.json', evidence), 'utf8'));
const E = contracts.get('contracts/engineering.schema.json');
const T = A.commands.commands;
/** The departures of a value from one definition of contracts/engineering.schema.json. @param {string} id @param {any} v */
const departs = (id, v) => problems({ $defs: E.$defs, $ref: `#/$defs/${id}` }, v);
const bad = /undefined|NaN|\[object /;

test('every command the areas, their verbs, their steps and their needs call is in the table once, and every command of the table is called', () => {
  const ids = T.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'a command is listed twice');
  const K = A.kinds.areas, named = new Set();
  for (const id of K.order) for (const c of [...K[id].capabilities, ...K[id].reads]) named.add(c);
  for (const v of Object.values(K.verbs)) named.add(v.capability);
  for (const n of Object.values(K.needs)) named.add(n.capability);
  for (const area of Object.values(A.surface.engineering.steps)) for (const steps of Object.values(area)) for (const s of steps) if (s.capability && s.capability !== '{verb}') named.add(s.capability);
  assert.deepEqual([...named].filter((id) => !ids.includes(id)), [], 'called, and not in the table');
  assert.deepEqual(ids.filter((id) => !named.has(id)), [], 'in the table, and called by nothing');
  for (const id of K.order) for (const r of K[id].reads) assert.equal(commandOf(A, r)?.kind, 'read', `${id} reads ${r}, which is not a read`);
  for (const v of Object.values(K.verbs)) assert.equal(commandOf(A, v.capability)?.kind, 'run', `${v.capability} is a verb's, and not a run`);
  for (const c of T.filter((x) => x.kind === 'called')) assert(c.by === 'maintenance' || ids.includes(c.by), `${c.id} is called by ${c.by}, which is not a command`);
});

test('every request and answer a command names is a definition of the contract, and each is named once', () => {
  const named = T.flatMap((c) => [c.request, c.answer].filter(Boolean));
  assert.deepEqual(named.filter((n) => !E.$defs[n]), [], 'named, and not defined');
  assert.equal(new Set(named).size, named.length, 'two commands share a contract');
  const defs = Object.keys(E.$defs).filter((k) => /\.v\d+$/.test(k));
  assert.deepEqual(defs.filter((k) => !named.includes(k)), [], 'defined, and no command takes or answers it');
});

test('a command the catalogue would own takes an ID no estate capability has, and what serves part of it today is the estate\'s', () => {
  assert(estateIds.size > 100, 'the estate\'s capability IDs are not retained');
  for (const c of T) {
    if (c.owner === 'catalogue') assert(!estateIds.has(c.id), `${c.id} is already an estate capability`);
    if (c.owner === 'estate') assert(estateIds.has(c.id), `${c.id} is the estate's, and the estate does not list it`);
    for (const t of c.today ?? []) assert(estateIds.has(t.id), `${c.id}: today's ${t.id} is not an estate capability`);
  }
});

test('every read the table names is unpublished today, and the host answers it with a code the table counts as not published', () => {
  const answered = new Map(routesRead.answers.map((a) => [a.path, a]));
  for (const c of T.filter((x) => x.kind === 'read')) {
    const at = routeOf(A, c.id, { database: 'estate', object: 'analysis.finance_position_analysis_step', digest: '0'.repeat(64) }).replace(/^\/workspace/, '');
    const a = answered.get(at);
    assert(a, `${c.id} (${at}) was not read`);
    assert.equal(a.status, 404, `${c.id} answered ${a.status}`);
    assert(A.commands.absent.includes(a.body?.error?.code), `${c.id} answered ${a.body?.error?.code}, which the table does not count as not published`);
    assert.equal(c.status, 'need', `${c.id} is drawn as ${c.status}, and the host does not serve it`);
  }
});

test('the workspace adapter forwards every read the areas send, and nothing but their parameters leaves', async () => {
  /** Where the adapter forwards a GET, or the status it answers itself. @param {string} path */
  const seen = async (path) => { let to = null; const r = await declaredWorkspaceResponse(new URL(`http://client${path}`), 'GET', async (/** @type {string} */ q) => { to = q; return Response.json({}); }, {}); return to ?? r.status; };
  for (const r of readsOf(A)) assert.equal(await seen(r.path), `/sfx/v1${r.path.slice('/workspace'.length)}`, `${r.path} is not forwarded`);
  assert.equal(await seen(routeOf(A, 'read-estate-sql-object', { database: 'identity', object: 'evidence.read_run_timing' })), '/sfx/v1/engineering/sql/identity/objects/evidence.read_run_timing');
  assert.equal(await seen(routeOf(A, 'read-retained-sql-source', { digest: 'a'.repeat(64) })), `/sfx/v1/engineering/sql-sources/${'a'.repeat(64)}`);
  assert.equal(await seen('/workspace/engineering/sql/estate/changes?after=17:4'), '/sfx/v1/engineering/sql/estate/changes?after=17%3A4');
  for (const p of ['/workspace/engineering/sql/model/objects', '/workspace/engineering/sql/estate/objects/a;drop', '/workspace/engineering/sql-sources/abc',
    '/workspace/engineering/sql/estate/changes?after=x&token=y', '/workspace/engineering/credentials?reference=X', '/workspace/engineering/secrets'])
    assert.equal(await seen(p), 400, `${p} left`);
});

test('the design\'s data, as each read would answer it, holds to the read\'s contract', () => {
  const { answers, objects } = designAnswers(A, design);
  const byPath = new Map(readsOf(A).map((r) => [r.path, r.id]));
  for (const [path, a] of Object.entries(answers)) assert.deepEqual(departs(commandOf(A, byPath.get(path)).answer, a.body), [], path);
  for (const [path, a] of Object.entries(objects)) assert.deepEqual(departs('estate-sql-object.v1', a.body), [], path);
});

test('projected back, the reads give what the design draws: every object, the record, the files, the references and the releases', () => {
  const { answers } = designAnswers(A, design);
  const { engineering: G, infra } = engineeringRead(A, answers);
  const DE = design.engineering;
  for (const db of DE.databases) assert.deepEqual(G.databases.find((d) => d.id === db.id).objects.map((o) => o.slice(0, 9)), db.objects.map((o) => o.slice(0, 9)), db.id);
  assert.equal(G.record.length, DE.record.length);
  G.record.forEach((c, i) => { assert.deepEqual(c.slice(0, 7), DE.record[i].slice(0, 7)); c[7].forEach((o, k) => { const d = DE.record[i][7][k]; assert.deepEqual([o[0], o[1], o[2]?.slice(0, 16) ?? null, o[3]?.slice(0, 16) ?? null], d); }); });
  assert.deepEqual(infra, { root: design.infra.root, files: design.infra.files });
  assert.deepEqual(G.credentials.map((c) => [c.reference, c.named]), DE.credentials.map((c) => [c.reference, c.named]));
  assert.deepEqual(G.releases.built, DE.releases.built);
  assert.deepEqual(G.releases.since, DE.releases.since);
  assert.equal(G.releases.serving, design.catalogue.host.revision);
  assert.deepEqual(G.unread, {});
});

/** A scene played to its end on D, with the state after each beat. @param {any} D @param {string} id */
function played(D, id) {
  const scene = D.scenes[id], after = {};
  let S = initial(D, scene.start);
  for (const b of beatsOf(scene)) { for (const a of b.do) S = act(S, a, D, view(S, D)); after[b.id] = S; }
  return after;
}

test('every request a scene\'s change sends, at each of its steps, holds to its command\'s request; a credential\'s value goes nowhere else', () => {
  const D = designD(A, W, design);
  const changes = [...Object.values(played(D, 'sql')), ...Object.values(played(D, 'engineering'))].flatMap((S) => S.X.staged.map((c) => [S, c]));
  const verbs = new Set();
  for (const [S, c] of changes) {
    const steps = c.area === 'infrastructure' ? ['plan', 'apply'] : c.area === 'releases' || c.verb === 'record' ? ['commit'] : ['preflight', 'commit'];
    for (const s of steps) {
      const q = requestOf(S, D, c, /** @type {any} */ (s));
      assert.deepEqual(departs(commandOf(A, q.command).request, q.request), [], `${c.verb} ${c.full} at ${s}`);
      const adm = admissionOf(D, q);
      assert.equal(adm.subject, q.command);
      assert.equal(adm.namespace, 'sidefx:capabilities');
      assert.deepEqual(adm.input, q.request, 'the request is not whole at the input\'s root');
      verbs.add(`${c.area}:${c.verb}`);
    }
  }
  for (const v of ['sql:revise', 'sql:rollback', 'sql:create', 'sql:record', 'infrastructure:plan', 'releases:release', 'releases:roll-back-revision']) assert(verbs.has(v), `no scene stages ${v}`);
  const q = storeRequestOf('RAPID_API_KEY', 'typed-once');
  assert.deepEqual(departs(commandOf(A, q.command).request, q.request), []);
  assert.deepEqual(Object.keys(q.request).sort(), ['reference', 'value']);
});

test('a run\'s answer reads as done, as refused with its code, or as not published', () => {
  const at = '2026-12-08T12:00:00Z', q = { command: 'apply-estate-sql-change' }, run = '11111111-2222-4333-8444-555555555555';
  const refused = { contractId: 'estate-sql-change-result.v1', status: 'REFUSED', code: 'SQL_CHANGE_BASE_MOVED', database: 'estate', object: 'analysis.x', verb: 'revise', mode: 'commit', digest: 'a'.repeat(64), would: null, uses: [], still: null, before: null, after: null, changeId: null };
  assert.deepEqual(departs('estate-sql-change-result.v1', refused), []);
  for (const code of A.commands.absent) assert.deepEqual(ranOf(A, q, { code }, at, 9), { ok: false, run: null, at, ms: 9, answer: null, code, absent: true });
  assert.equal(ranOf(A, q, { runId: run, code: 'RUN_FAILED' }, at, 9).absent, false);
  const r = ranOf(A, q, { runId: run, output: refused }, at, 9);
  assert.equal(r.ok, false); assert.equal(r.code, 'SQL_CHANGE_BASE_MOVED'); assert.equal(r.absent, false);
  const done = ranOf(A, q, { runId: run, output: { ...refused, status: 'COMMITTED', code: null } }, at, 9);
  assert.equal(done.ok, true); assert.equal(done.run, run);
});

test('a preflight\'s and a commit\'s answers are folded in as they say: what would run, the digest read back, the change recorded', () => {
  const D = designD(A, W, design);
  const S0 = initial(D, {});
  const key = 'estate:analysis.finance_position_analysis_step', o = objectOf(S0, D, key), run = '11111111-2222-4333-8444-555555555555';
  const ch = changeOf(S0, D, { area: 'sql', verb: 'revise', key, text: D.sources[key].source.replace('),2000)', '),4000)') });
  const pre = { contractId: 'estate-sql-change-result.v1', status: 'PREFLIGHTED', code: null, database: 'estate', object: o.full, verb: 'revise', mode: 'preflight', digest: ch.digest, would: 'ALTER PROCEDURE', uses: [{ name: 'analysis.capability_relevance', held: true }], still: null, before: o.digest, after: null, changeId: null };
  assert.deepEqual(departs('estate-sql-change-result.v1', pre), []);
  const p = preflightOf(S0, D, ch, { run, ms: 412, answer: pre });
  assert.deepEqual([p.run, p.ms, p.would, p.uses, p.digest], [run, 412, 'ALTER PROCEDURE', pre.uses, ch.digest]);
  const S1 = stageChange(S0, { ...ch, pre: p });
  const after = 'b'.repeat(64), changeId = '22222222-3333-4444-8555-666666666666';
  const done = { ...pre, status: 'COMMITTED', mode: 'commit', after, changeId };
  assert.deepEqual(departs('estate-sql-change-result.v1', done), []);
  const { S: S2, receipt } = applyChange(S1, D, ch.id, { ok: true, run, at: '2026-12-08T12:00:00Z', answer: done });
  assert.equal(objectOf(S2, D, key).digest, after);
  assert.equal(receipt.read, after);
  assert.deepEqual(S2.X.record.at(-1).slice(0, 1).concat(S2.X.record.at(-1)[7][0].slice(2)), [changeId, o.digest, after]);
  assert.equal(S2.X.staged.length, 0);
  const { S: S3, receipt: no } = applyChange(S1, D, ch.id, { ok: false, run, at: '2026-12-08T12:00:00Z', code: 'SQL_CHANGE_BASE_MOVED' });
  assert.equal(no.ok, false); assert.equal(no.code, 'SQL_CHANGE_BASE_MOVED');
  assert.equal(objectOf(S3, D, key).digest, o.digest, 'a refused change changed the object');
  const rollout = { contractId: 'api-revision-rollout.v1', status: 'SERVED', code: null, revision: 13, from: 12, image: `sha256:${'c'.repeat(64)}`, files: `sha256:${'d'.repeat(64)}`, built: '5880577', acceptance: run, readiness: { status: 'READY', failed: [] } };
  assert.deepEqual(departs('api-revision-rollout.v1', rollout), []);
  const R0 = stageChange(S0, changeOf(S0, D, { area: 'releases', verb: 'release', key: 'release:5880577', commit: '5880577' }));
  const { S: R1 } = applyChange(R0, D, R0.X.staged[0].id, { ok: true, run, at: '2026-12-08T12:00:00Z', answer: rollout });
  assert.equal(R1.X.active, 13);
  assert.equal(revisionsOf(R1, D).at(-1).image, rollout.image);
});

/** The page's D with these answers: the platform's documents, nothing of the design's engineering. @param {Record<string, any>} answers */
const pageD = (answers) => ({ ...A, catalogue: { ...design.catalogue }, circuits: {}, estate: [...estateIds], engine: { ...design.engine, kinds: W.kinds, look: W.look, surface: W.surface, checks: W.checks }, needed: [], declarations: estateIds.size, ...engineeringParts(A, answers) });

test('nothing read yet: the Engineering row and every area say what they are reading; nothing undefined', () => {
  const D = pageD({});
  let S = initial(D, {});
  const cat = view(S, D);
  assert(!bad.test(cat), 'the catalogue draws undefined');
  for (const id of A.kinds.areas.order) {
    assert.match(cat, new RegExp(`data-t="area:${id}"`), `no chip for ${id}`);
    S = step(S, { area: id }, D);
    const html = view(S, D);
    assert(!bad.test(html), `${id} draws ${bad.exec(html)?.[0]}`);
    if (A.kinds.areas[id].reads.length) assert(html.includes(`Reading ${A.kinds.areas[id].reads[0]}`), `${id} does not say it is reading`);
  }
});

test('nothing published: every area is drawn as its read not published yet, with its command, its code and why; Declarations opens Maintenance', () => {
  const answers = Object.fromEntries(readsOf(A).map((r) => [r.path, { status: 404, body: { error: { code: 'OPERATION_NOT_DECLARED' } }, code: 'OPERATION_NOT_DECLARED' }]));
  const D = pageD(answers);
  let S = initial(D, {});
  const cat = view(S, D);
  for (const id of A.kinds.areas.order.filter((x) => A.kinds.areas[x].reads.length)) {
    assert(cat.includes(`Not available yet · ${A.kinds.areas[id].reads[0]}`), `the ${id} chip does not say its read is not published`);
    S = step(S, { area: id }, D);
    const html = view(S, D);
    assert(!bad.test(html), `${id} draws ${bad.exec(html)?.[0]}`);
    assert(html.includes(`${A.kinds.areas[id].reads[0]} answered OPERATION_NOT_DECLARED`), `${id} does not say what its read answered`);
    for (const c of A.kinds.areas[id].capabilities) assert(html.includes(`data-t="tile:cap:${c}"`), `${id} does not draw ${c}`);
  }
  S = step(S, { area: 'declarations', wb: 'analyze-financial-position' }, D);
  const decl = view(S, D);
  assert(!decl.includes('<iframe'), 'Declarations frames a page in the page');
  assert(decl.includes('href="/circuit/maintenance?open=analyze-financial-position"'), 'Declarations does not open Maintenance on the capability');
});

test('a credential\'s value goes only to a command a published read names as served', () => {
  const D = pageD({});
  const S = initial(D, {});
  assert.equal(publishedOf(S, D, 'store-engineering-credential'), false, 'unread is not served');
  const served = { ...S, gens: [{ id: 'g1', commands: ['store-engineering-credential'] }], pointer: 'g1' };
  assert.equal(publishedOf(served, D, 'store-engineering-credential'), true);
  assert.equal(publishedOf({ ...served, pointer: 'g0' }, D, 'store-engineering-credential'), false, 'a generation not active is not served');
});
