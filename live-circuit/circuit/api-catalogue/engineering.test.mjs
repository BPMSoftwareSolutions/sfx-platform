// The API catalogue's engineering, held to its own contracts before anything is drawn: data/commands.json names every command the areas read
// and run, with its route, request and answer in contracts/engineering.schema.json; the design's data, as each read would answer it, holds to
// those contracts and projects back to what the design draws; every request a change sends holds to its command's request; a run's answer
// reads as done, refused or not published; and with nothing read, or nothing published, each area is drawn as that, never as an empty area.
// The estate's capability IDs and the host's answers on every route are retained evidence (docs/maintenance/evidence/2026-12-08/
// api-catalogue-engineering, 2026-12-09's api-catalogue-engineering and api-catalogue-gcp, and 2026-12-10's api-catalogue-estimate, read with GET only). The design's data is its bundle at the adopted revision (design reference for tests only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A, SEJ, contracts } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { problems } from '../contract-check.js';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { beatsOf, act, targetIn } from './js/scene.js';
import { initial, step, view } from './js/app.js';
import { applyChange, objectOf, objectsOf, preflightOf, revisionsOf, stageChange, changeOf } from './js/engineering.js';
import { areaIdsOf, commandOf, engineeringParts, engineeringRead, pricesOf, pricesPathOf, pricesRequestOf, readsOf, routeOf } from './js/engineering-of.js';
import { admissionOf, publishedOf, ranOf, requestOf } from './js/engineering-runs.js';
import { requestOf as vaultRequestOf, secretsOf } from './js/vault.js';
import { cancelRequestOf, execRequestOf, tabOf } from '../sql/sql.js';
import { designAnswers, designD } from './design-answers.mjs';
import { estimateOf } from './js/bill.js';
import { authorRequestOf, authoredOf, foundationEvidence, statusOf } from './js/consumer.js';
import { publishableOf } from './js/model.js';
import { publicationOf, activationEvidence } from './js/publication.js';
import { sha256 } from './js/sha256.js';
import { canonical } from '../sej/js/declaration.js';
import { liveD, retainedActive } from './retained.mjs';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const evidence = new URL('../../../docs/maintenance/evidence/2026-12-08/api-catalogue-engineering/', import.meta.url);
const estateIds = new Set(JSON.parse(await readFile(new URL('estate-capability-ids.json', evidence), 'utf8')).capabilityIds);
// The routes read again on 2026-12-09, after catalogue generation 26 served the SQL reads and execute-estate-sql; and Google Cloud's three
// reads, read the same day before any was declared (api-catalogue-gcp); and Google's prices, read on 2026-12-10 before they were declared
// (api-catalogue-estimate).
const routesOf = async (/** @type {string} */ dir) => JSON.parse(await readFile(new URL(`../../../docs/maintenance/evidence/${dir}/routes.json`, import.meta.url), 'utf8')).answers;
// The vault's reads, read on 2026-12-11 before either was declared (api-catalogue-security).
const routesRead = { answers: [...(await routesOf('2026-12-09/api-catalogue-engineering')), ...(await routesOf('2026-12-09/api-catalogue-gcp')), ...(await routesOf('2026-12-10/api-catalogue-estimate')), ...(await routesOf('2026-12-11/api-catalogue-security'))] };
/** A vault reference a declaration names: what the uses read is asked for, as the page asks it for a secret selected. */
const named = [...JSON.stringify(Object.values(A.consumers).flatMap((/** @type {any} */ c) => (c.declarations ?? []).map((/** @type {any} */ d) => d.source))).matchAll(/"(vault:[^"]+)"/g)].map((m) => m[1]).find((r) => new RegExp(A.security.reference.pattern).test(r));
const E = contracts.get('contracts/engineering.schema.json');
const T = A.commands.commands;
/** The departures of a value from one definition of contracts/engineering.schema.json. @param {string} id @param {any} v */
const departs = (id, v) => problems({ $defs: E.$defs, $ref: `#/$defs/${id}` }, v);
const bad = /undefined|NaN|\[object /;

test('every command the areas, their verbs, their steps and their needs call is in the table once, and every command of the table is called', () => {
  const ids = T.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'a command is listed twice');
  const K = A.kinds.areas, named = new Set();
  for (const id of areaIdsOf(A)) for (const c of [...K[id].capabilities, ...K[id].reads]) named.add(c);
  for (const v of Object.values(K.verbs)) named.add(v.capability);
  for (const n of Object.values(K.needs)) named.add(n.capability);
  for (const area of Object.values(A.surface.engineering.steps)) for (const steps of Object.values(area)) for (const s of steps) if (s.capability && s.capability !== '{verb}') named.add(s.capability);
  assert.deepEqual([...named].filter((id) => !ids.includes(id)), [], 'called, and not in the table');
  assert.deepEqual(ids.filter((id) => !named.has(id)), [], 'in the table, and called by nothing');
  for (const id of areaIdsOf(A)) for (const r of K[id].reads) assert.equal(commandOf(A, r)?.kind, 'read', `${id} reads ${r}, which is not a read`);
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

test('every read the table names is drawn as the host answers it: served where it answers, not published where its code says so', () => {
  const answered = new Map(routesRead.answers.map((a) => [a.path, a]));
  for (const c of T.filter((x) => x.kind === 'read')) {
    const at = routeOf(A, c.id, { database: 'estate', object: 'analysis.finance_position_analysis_step', digest: '0'.repeat(64), reference: /** @type {string} */ (named) }).replace(/^\/workspace/, '');
    const a = answered.get(at);
    assert(a, `${c.id} (${at}) was not read`);
    const absent = a.status === 404 && A.commands.absent.includes(a.body?.error?.code);
    if (c.status === 'exists') assert(!absent && (a.status === 200 || a.body?.status === 'NOT_FOUND'), `${c.id} is drawn as served, and the host answered ${a.status} ${a.body?.error?.code ?? ''}`);
    else assert(absent, `${c.id} is drawn as ${c.status}, and the host answered ${a.status} ${a.body?.error?.code ?? a.body?.contractId ?? ''}`);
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
  // The price read is sent once the platform has answered, with its region and the bill's services in its query.
  byPath.set(pricesPathOf(A, answers[routeOf(A, 'read-gcp-platform')].body), A.scale.bill.reads.via);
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

/** Every request the sql scene's F5 and Record what's installed send, on the state each is clicked in, as the page sends them. @param {any} D */
function sqlRequests(D) {
  const scene = D.scenes.sql, out = [];
  let S = initial(D, scene.start);
  for (const b of beatsOf(scene)) for (const a of b.do) {
    if (a.click === 'sql:exec') out.push(execRequestOf(S, D));
    if (a.click === 'sql:record') out.push(requestOf(S, D, changeOf(S, D, { area: 'sql', verb: 'record', key: tabOf(S).key }), 'commit'));
    S = act(S, a, D, view(S, D));
  }
  return out;
}

test('every F5 and Record the sql scene clicks sends what its command takes, whole at the input\'s root: each batch between GO lines, on its database', () => {
  const D = designD(A, W, design);
  const qs = sqlRequests(D);
  assert.deepEqual(qs.map((q) => q?.command), ['execute-estate-sql', 'execute-estate-sql', 'execute-estate-sql', 'record-estate-sql-object']);
  for (const q of qs) {
    assert.deepEqual(departs(commandOf(A, q.command).request, q.request), [], q.command);
    const adm = admissionOf(D, q);
    assert.equal(adm.subject, q.command);
    assert.deepEqual(adm.input, q.request, 'the request is not whole at the input\'s root');
  }
  const [change, back, created] = qs;
  assert.equal(change.request.database, 'estate');
  assert.equal(change.request.batches.length, 1);
  assert.match(change.request.batches[0], /CREATE OR ALTER PROCEDURE analysis\.finance_position_analysis_step[\s\S]*\),4000\)/, 'the change is not the procedure as edited');
  assert.match(back.request.batches[0], /\),2000\)/, 'putting it back does not send the source it had');
  assert.equal(created.request.batches.length, 2, 'the new procedure and its grant are not two batches');
  assert.match(created.request.batches[1], /^GRANT EXECUTE ON analysis\.fpa_scenario_default/);
  assert(!created.request.batches.some((b) => /^\s*GO\s*$/m.test(b)), 'a GO line was sent as T-SQL');
});

test('every request a scene\'s change sends, at each of its steps, holds to its command\'s request; a credential\'s value goes nowhere else', () => {
  const D = designD(A, W, design);
  const changes = Object.values(played(D, 'engineering')).flatMap((S) => S.X.staged.map((c) => [S, c]));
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
  for (const v of ['infrastructure:plan', 'releases:release', 'releases:roll-back-revision']) assert(verbs.has(v), `no scene stages ${v}`);
  // The vault's writes, as its editors send them: each holds to its command's request, and a value goes only where it is stored.
  const typed = 'typed-once', D0 = designD(A, W, design), S0 = { ...initial(D0, {}), form: { vref: 'vault:typed-reference', secret: typed } };
  // A new reference is sealed; one the vault's read holds is rotated, granted and revoked, with the ETag it answered.
  const held = secretsOf(S0, D0).find((x) => x.read)?.reference;
  assert(held, 'the vault\'s read holds no reference');
  for (const c of [{ vaultSeal: true }, { vaultStore: held }, { vaultGrant: held }, { vaultRevoke: held }]) {
    const q = /** @type {any} */ (vaultRequestOf(S0, D0, c));
    assert.deepEqual(departs(commandOf(A, q.command).request, q.request), [], JSON.stringify(c));
    assert.equal(JSON.stringify(q.request).includes(typed), ['vaultSeal', 'vaultStore'].includes(Object.keys(c)[0]), JSON.stringify(c));
  }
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
  const serving = D.engineering.releases.serving;
  const rollout = { contractId: 'api-revision-rollout.v1', status: 'SERVED', code: null, revision: serving + 1, from: serving, image: `sha256:${'c'.repeat(64)}`, files: `sha256:${'d'.repeat(64)}`, built: '5880577', acceptance: run, readiness: { status: 'READY', failed: [] } };
  assert.deepEqual(departs('api-revision-rollout.v1', rollout), []);
  const R0 = stageChange(S0, changeOf(S0, D, { area: 'releases', verb: 'release', key: 'release:5880577', commit: '5880577' }));
  const { S: R1 } = applyChange(R0, D, R0.X.staged[0].id, { ok: true, run, at: '2026-12-08T12:00:00Z', answer: rollout });
  assert.equal(R1.X.active, serving + 1);
  assert.equal(revisionsOf(R1, D).at(-1).image, rollout.image);
});

/** The page's D with these answers: the platform's documents, nothing of the design's engineering. @param {Record<string, any>} answers */
const pageD = (answers) => ({ ...A, catalogue: { ...design.catalogue }, circuits: {}, estate: [...estateIds], engine: { ...design.engine, kinds: W.kinds, look: W.look, surface: W.surface, checks: W.checks, ...SEJ }, needed: [], declarations: estateIds.size, ...engineeringParts(A, answers) });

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
    // A SQL area opens SQL, on its database: Object Explorer draws the database as its inventory not published, never as empty folders.
    if (A.kinds.areas[id].kind === 'sql') {
      assert.equal(S.view, 'sql', `${id} does not open SQL`);
      assert(html.includes(`data-t="absent:${A.kinds.areas[id].database}"`), `${id}'s database is not drawn as its absence`);
      assert(!html.includes('data-t="node:estate:procedures"'), `${id} draws folders it has not read`);
      continue;
    }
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

/** SQL open on the procedure the sql scene changes, with its default made 4000, on the design's data. */
function sqlOpen() {
  const D = designD(A, W, design);
  const key = 'estate:analysis.finance_position_analysis_step';
  let S = step(initial(D, {}), { sql: true }, D);
  S = step(S, { obj: key }, D);
  S = step(S, { form: { sql: tabOf(S).text.replace('),2000)', '),4000)') } }, D);
  return { D, S, key };
}

test('F5\'s answer is folded in as execute-estate-sql answers it: SQL Server\'s messages, a SELECT\'s rows, each object read back by its digest and recorded', () => {
  const { D, S: S0, key } = sqlOpen();
  const S = step(S0, { form: { sql: `${tabOf(S0).text}
GO
SELECT name, type FROM sys.objects
GO
SELECT * FROM analysis.nothing
` } }, D);
  const o = objectOf(S, D, key), q = execRequestOf(S, D), run = '11111111-2222-4333-8444-555555555555';
  assert.equal(q.request.batches.length, 3, 'the batches between GO lines are not sent each as its own');
  const after = 'e'.repeat(64), changeId = '33333333-4444-4555-8666-777777777777';
  const answer = {
    contractId: 'execute-estate-sql-result.v1', status: 'BATCH_FAILED', code: null, database: 'estate', completedAt: '2026-12-09T10:00:00Z',
    batches: [
      { index: 0, status: 'COMPLETED', messages: [{ severity: 'info', number: null, text: 'Commands completed successfully.' }], results: [], changes: [{ object: o.full, type: 'P', verb: 'altered', before: o.digest, after, changeId }] },
      { index: 1, status: 'COMPLETED', messages: [], results: [{ columns: ['name', 'type'], rows: [['finance_position_analysis_step', 'P'], [null, 'V']] }], changes: [] },
      { index: 2, status: 'FAILED', messages: [{ severity: 'error', number: 208, line: 1, text: "Msg 208: Invalid object name 'analysis.nothing'." }], results: [], changes: [] },
    ],
  };
  assert.deepEqual(departs('execute-estate-sql-result.v1', answer), []);
  const r = ranOf(D, q, { runId: run, output: answer }, '2026-12-09T10:00:00Z', 900);
  assert.equal(r.ok, true, 'a failed batch is SQL Server\'s answer, not a refusal');
  const Sr = step(S, { exec: true, live: true }, D);
  assert(tabOf(Sr).run?.live, 'F5 did not start the run');
  assert.equal(objectOf(step(Sr, { tick: 60000 }, D), D, key).digest, o.digest, 'the clock ran a live query by itself');
  const S1 = step(Sr, { executed: tabOf(S).id, ran: r }, D);
  assert.equal(tabOf(S1).run, null, 'the answer did not end the run');
  assert.equal(objectOf(S1, D, key).digest, after, 'the object is not at the digest it was read back with');
  assert.deepEqual([S1.X.record.at(-1)[0], ...S1.X.record.at(-1)[7][0].slice(2)], [changeId, o.digest, after], 'the record does not keep the change the run recorded');
  const out = tabOf(S1).out;
  assert.deepEqual(out.grids, [{ cols: ['name', 'type'], rows: [['finance_position_analysis_step', 'P'], [null, 'V']] }]);
  assert(out.msgs.some((m) => m.sev === 'error' && m.text.includes('Msg 208')), 'SQL Server\'s error is not drawn');
  assert(out.msgs.some((m) => m.sev === 'ok' && m.text.includes(after.slice(0, 12))), 'the read-back digest is not said');
  assert.equal(S1.Q.pane, 'results');
  assert.equal(tabOf(S1).was, tabOf(S).text, 'what ran is still drawn as a change in the tab');
  const html = view(S1, D);
  assert(!bad.test(html), `the screen draws ${bad.exec(html)?.[0]}`);
  assert(S1.Q.was[changeId]?.source, 'the change made here cannot be opened as it was');
});

test('a refused execute-estate-sql completed nothing on no database it serves, so it answers neither; what ran answers both', () => {
  // The catalogue's fixture for execute-estate-sql is {database: 'master', batches: []}, held to its whole answer at every
  // activation: a refusal stamped with the time could never be held twice.
  const refused = { contractId: 'execute-estate-sql-result.v1', status: 'REFUSED', code: 'ENGINEERING_SQL_REQUEST_INVALID', database: null, batches: [], completedAt: null };
  assert.deepEqual(departs('execute-estate-sql-result.v1', refused), []);
  assert.deepEqual(departs('execute-estate-sql-result.v1', { ...refused, database: 'identity' }), [], 'a refusal cannot name the database it serves');
  assert.notDeepEqual(departs('execute-estate-sql-result.v1', { ...refused, database: 'master' }), [], 'a refusal names a database it does not serve');
  assert.notDeepEqual(departs('execute-estate-sql-result.v1', { ...refused, completedAt: '2026-12-10T12:59:37.0262418Z' }), [], 'a refusal says when it completed');
  const executed = { contractId: 'execute-estate-sql-result.v1', status: 'EXECUTED', code: null, database: 'identity', completedAt: '2026-12-10T13:14:18.8233118Z',
    batches: [{ index: 0, status: 'COMPLETED', messages: [], results: [{ columns: ['one'], rows: [[1]], truncated: false }], changes: [] }] };
  assert.deepEqual(departs('execute-estate-sql-result.v1', executed), []);
  assert.notDeepEqual(departs('execute-estate-sql-result.v1', { ...executed, completedAt: null }), [], 'what ran answers no instant');
  assert.notDeepEqual(departs('execute-estate-sql-result.v1', { ...executed, database: null }), [], 'what ran names no database');
});

test('F5 with execute-estate-sql not published says so once on its message, as not published yet, and nothing changes', () => {
  const { D, S, key } = sqlOpen();
  const q = execRequestOf(S, D);
  for (const code of A.commands.absent) {
    const r = ranOf(D, q, { code }, '2026-12-09T10:00:00Z', 40);
    const S1 = step(step(S, { exec: true, live: true }, D), { executed: tabOf(S).id, ran: r }, D);
    assert.equal(tabOf(S1).out.state, 'unavailable', 'the status bar does not say it is not available yet');
    assert.equal(objectOf(S1, D, key).digest, objectOf(S, D, key).digest, 'an unpublished command changed the object');
    assert.equal(S1.X.record.length, S.X.record.length, 'an unpublished command was recorded');
    const m = tabOf(S1).out.msgs[0];
    assert.equal(m.sev, 'need');
    assert.equal(m.need, 'sql-any');
    assert.equal(m.text, `execute-estate-sql is not available yet: ${A.commands.commands.find((/** @type {any} */ c) => c.id === 'execute-estate-sql').why}`, 'the message does not say once what did not happen');
    assert.notEqual(tabOf(S1).was, tabOf(S1).text, 'what did not run is no longer drawn as a change');
    const html = view(S1, D);
    assert(html.includes('Not published yet · execute-estate-sql'), 'the need is not drawn on the message');
    assert(!html.includes('backend must add'), "a command the catalogue publishes is drawn as the backend's to add");
  }
  const failed = step(step(S, { exec: true, live: true }, D), { executed: tabOf(S).id, ran: ranOf(D, q, { runId: '11111111-2222-4333-8444-555555555555', code: 'RUN_FAILED' }, '2026-12-09T10:00:00Z', 40) }, D);
  assert.equal(tabOf(failed).out.msgs[0].sev, 'error');
  assert.equal(objectOf(failed, D, key).digest, objectOf(S, D, key).digest);
});

test('the square sends cancel-estate-sql for the run F5 admitted: not published, the query runs on and says so; sent, its answer says what completed', () => {
  const { D, S } = sqlOpen();
  const id = tabOf(S).id, run = '11111111-2222-4333-8444-555555555555';
  const Sr = step(S, { exec: true, live: true }, D);
  assert.equal(cancelRequestOf(Sr), null, 'a cancel was asked before the run had an ID');
  assert.deepEqual(tabOf(step(Sr, { cancel: id }, D)), tabOf(Sr), 'a cancel with no answer changed the run');
  const St = step(Sr, { running: { tab: id, runId: run } }, D);
  const cq = cancelRequestOf(St);
  assert.deepEqual(cq, { command: 'cancel-estate-sql', request: { runId: run } });
  assert.deepEqual(departs('cancel-estate-sql-request.v1', cq.request), []);
  for (const code of A.commands.absent) {
    const S1 = step(St, { cancel: id, ran: ranOf(D, cq, { code }, '2026-12-09T10:00:00Z', 40) }, D);
    assert(tabOf(S1).run?.live, 'an unpublished cancel stopped the run');
    const m = tabOf(S1).out.msgs.at(-1);
    assert.equal(m.need, 'sql-cancel');
    assert.equal(m.text, `cancel-estate-sql is not available yet: ${A.commands.commands.find((/** @type {any} */ c) => c.id === 'cancel-estate-sql').why}`);
    const html = view(S1, D);
    assert(html.includes('Not published yet · cancel-estate-sql'), 'the need is not drawn on the message');
    assert(!bad.test(html), `the screen draws ${bad.exec(html)?.[0]}`);
  }
  const answer = { contractId: 'cancel-estate-sql-result.v1', status: 'CANCELED', code: null, runId: run };
  assert.deepEqual(departs('cancel-estate-sql-result.v1', answer), []);
  const sent = ranOf(D, cq, { runId: '22222222-2222-4333-8444-555555555555', output: answer }, '2026-12-09T10:00:00Z', 40);
  assert.equal(sent.ok, true, 'a cancel that answered CANCELED is not done');
  const S2 = step(St, { cancel: id, ran: sent }, D);
  assert(tabOf(S2).run?.live, 'the cancel ended the run before its own answer');
  assert.equal(tabOf(S2).out.msgs.at(-1).sev, 'info');
  assert(tabOf(S2).out.msgs.at(-1).text.includes(run.slice(0, 8)), 'the cancel does not name the run it was sent to');
});

test('Parse sends nothing: execute-estate-sql does not compile without running yet, so it says so and nothing ran', () => {
  const { D, S, key } = sqlOpen();
  const S1 = step(S, { parse: true, live: true }, D);
  const out = tabOf(S1).out;
  assert(!tabOf(S1).run, 'Parse started a run');
  assert.equal(out.state, 'unavailable');
  assert.deepEqual(out.msgs.map((m) => [m.sev, m.need, m.text]), [['need', 'sql-parse', D.surface.sql.msg.parseNotYet]]);
  assert.equal(objectOf(S1, D, key).digest, objectOf(S, D, key).digest);
  assert.equal(S1.X.record.length, S.X.record.length);
  const html = view(S1, D);
  assert(html.includes(D.surface.sql.status.unavailable), 'the status bar does not say it is not available yet');
  assert(!bad.test(html), `the screen draws ${bad.exec(html)?.[0]}`);
});

test('SQL with nothing read: the SQL button opens it from anywhere, each database says what it reads, and an object\'s tab whose source is not read says why', () => {
  const answers = Object.fromEntries(readsOf(A).map((r) => [r.path, { status: 404, body: { error: { code: 'OPERATION_NOT_DECLARED' } }, code: 'OPERATION_NOT_DECLARED' }]));
  const D = pageD(answers);
  for (const from of [{}, { area: 'releases' }]) {
    let S = initial(D, from);
    assert(targetIn(view(S, D), 'top:sql'), 'no SQL button in the top bar');
    S = act(S, { click: 'top:sql' }, D, view(S, D));
    assert.equal(S.view, 'sql');
    const html = view(S, D);
    assert(!bad.test(html), `SQL draws ${bad.exec(html)?.[0]}`);
    for (const db of ['estate', 'identity']) assert(html.includes(`data-t="absent:${db}"`), `${db} is not drawn as its inventory not published`);
    assert(html.includes('data-t="sql:exec"'), 'no Execute');
  }
  const R = pageD({});
  const S = step(initial(R, {}), { sql: 'identity' }, R);
  assert.equal(tabOf(S).db, 'identity', 'SQL on the identity database opens a query on it');
  assert(view(S, R).includes('Reading read-estate-sql-inventory'), 'SQL does not say it is reading the inventory');
  // A source that could not be read leaves its tab unread, saying why: never an empty editor that looks read.
  const D2 = designD(A, W, design), key = 'estate:analysis.fv_draft_capability_purification';
  let T = step(initial(D2, {}), { sql: true }, D2);
  T = step({ ...T, X: { ...T.X, src: {} } }, { obj: key }, { ...D2, sources: {} });
  const D3 = { ...D2, sources: {} };
  T = step(T, { loaded: { key, error: 'read-estate-sql-object answered OPERATION_NOT_DECLARED: Its source opens once it answers.' } }, D3);
  assert.equal(tabOf(T).text, null, 'an unread source opened an editor');
  assert(view(T, D3).includes('read-estate-sql-object answered OPERATION_NOT_DECLARED'), 'the tab does not say why its source is not read');
});

test('an inventory that answers after SQL is drawn fills Object Explorer: the page applies each read to the same D', () => {
  const D = pageD({});
  const S = step(initial(D, {}), { sql: true }, D);
  assert(view(S, D).includes('Reading read-estate-sql-inventory'), 'SQL does not say it is reading the inventory');
  // As page.js applies a read that lands behind the page: in place, on the D it drew with.
  const { answers } = designAnswers(A, design);
  Object.assign(D, engineeringParts(A, answers));
  const html = view(S, D);
  for (const db of ['estate', 'identity']) {
    const read = D.engineering.databases.find((/** @type {any} */ d) => d.id === db).objects.length;
    assert(read > 0, `the design answers no ${db} objects`);
    assert.equal(objectsOf(S, D, db).length, read, `Object Explorer holds none of the ${read} ${db} objects read`);
  }
  const counted = [...html.matchAll(/sx-folder[\s\S]*?<small>([\d,]+)<\/small>/g)].map((m) => Number(m[1].replace(/,/g, '')));
  assert(counted.some((n) => n > 0), `every folder counts 0 objects: ${counted.join(', ')}`);
});

// ------------------------------------------------------------------ the estimate's price read, Author it, and foundations in a generation

/** Where the adapter forwards a GET, or the status it answers itself. @param {string} path */
const forwardedTo = async (path) => { let to = null; const r = await declaredWorkspaceResponse(new URL(`http://client${path}`), 'GET', async (/** @type {string} */ q) => { to = q; return Response.json({}); }, {}); return to ?? r.status; };
/** A read the host answers as not published. */
const notDeclared = { status: 404, body: { error: { code: A.commands.absent[0] } }, code: A.commands.absent[0] };

test('read-gcp-sku-prices is asked for the platform\'s region, the bill\'s currency and each service its prices name, and is answered to its contract', () => {
  const { answers } = designAnswers(A, design);
  const platform = answers[routeOf(A, 'read-gcp-platform')].body, c = commandOf(A, A.scale.bill.reads.via);
  const q = pricesRequestOf(A, platform);
  assert.deepEqual(departs(c.request, q), [], 'the request departs from its contract');
  assert.equal(q.region, platform.cluster.region, 'not the region the platform runs in');
  assert.equal(q.currency, A.scale.bill.reads.currency, 'not the bill\'s currency');
  const services = [...new Set(Object.values(A.scale.bill.prices).filter((/** @type {any} */ p) => p.sku).map((/** @type {any} */ p) => p.sku.service))];
  assert.deepEqual(q.services.toSorted(), services.toSorted(), 'not each service the bill\'s prices name');
  const path = pricesPathOf(A, platform), u = new URL(path, 'http://client');
  assert.equal(u.pathname, routeOf(A, c.id), 'not sent to its route');
  assert.deepEqual([u.searchParams.getAll('region'), u.searchParams.getAll('currency'), u.searchParams.getAll('services')], [[q.region], [q.currency], q.services]);
  assert.deepEqual([...new Set(u.searchParams.keys())].toSorted(), Object.keys(q).toSorted(), 'a parameter the request does not have');
  const r = answers[path];
  assert.deepEqual(departs(c.answer, r.body), [], 'the answer departs from its contract');
  assert.deepEqual(pricesOf(A, r), { answer: r.body, absent: null });
  const gone = pricesOf(A, notDeclared);
  assert.equal(gone.answer, null);
  assert.deepEqual([gone.absent.command, gone.absent.code, gone.absent.published], [c.id, notDeclared.code, false]);
});

test('the workspace adapter forwards the price read with its parameters only, and refuses any other', async () => {
  const { answers } = designAnswers(A, design);
  const path = pricesPathOf(A, answers[routeOf(A, 'read-gcp-platform')].body), u = new URL(path, 'http://client');
  const to = await forwardedTo(path);
  assert.equal(typeof to, 'string', `${path} is not forwarded`);
  const v = new URL(/** @type {string} */ (to), 'http://host');
  assert.equal(v.pathname, `/sfx/v1${u.pathname.slice('/workspace'.length)}`);
  for (const k of ['region', 'currency', 'services']) assert.deepEqual(v.searchParams.getAll(k), u.searchParams.getAll(k), `${k} is not forwarded as given`);
  const q = pricesRequestOf(A, answers[routeOf(A, 'read-gcp-platform')].body), base = u.pathname;
  /** @param {[string, string][]} pairs */
  const ask = (pairs) => `${base}?${new URLSearchParams(pairs)}`;
  const s = q.services.map((x) => /** @type {[string, string]} */ (['services', x]));
  for (const p of [
    ask([['currency', q.currency], ...s]),
    ask([['region', q.region], ['region', q.region], ['currency', q.currency], ...s]),
    ask([['region', q.region], ['currency', q.currency.toLowerCase()], ...s]),
    ask([['region', q.region], ['currency', q.currency]]),
    ask([['region', q.region], ['currency', q.currency], ...s, s[0]]),
    ask([['region', q.region], ['currency', q.currency], ...Array.from({ length: 41 }, (_, i) => /** @type {[string, string]} */ (['services', `s${i}`]))]),
    ask([['region', q.region], ['currency', q.currency], ['services', '<x>']]),
    ask([['region', q.region], ['currency', q.currency], ...s, ['token', 'x']]),
  ]) assert.equal(await forwardedTo(p), 400, `${p} left`);
});

test('the estimate is drawn as read-gcp-platform\'s absence while it is not published, and draws no line of the bill', () => {
  const answers = Object.fromEntries(routesRead.answers.map((a) => [`/workspace${a.path}`, { status: a.status, body: a.body, code: a.body?.error?.code ?? null }]));
  const D = pageD(answers), read = A.kinds.areas.estimate.reads[0], r = answers[routeOf(A, read)];
  assert(r && r.status === 404 && A.commands.absent.includes(r.code), `${read} is not retained as not published`);
  const S = step(step(initial(D, {}), { area: A.kinds.areas.estimate.within }, D), { area: 'estimate' }, D);
  const html = view(S, D);
  assert(!bad.test(html), `the estimate draws ${bad.exec(html)?.[0]}`);
  assert(html.includes(r.code) && html.includes(commandOf(A, read).why), 'the estimate does not say what its read answered and why');
  for (const l of A.scale.bill.lines) assert(!html.includes(`data-t="line:${l.id}"`), `the estimate draws ${l.id} with nothing read`);
});

test('every price stays as the bill declares it while the price read is not published, and a SKU the read does not carry says so', () => {
  const D0 = designD(A, W, design), via = A.scale.bill.reads.capability;
  /** The bill's prices as an estimate takes them. @param {any} D */
  const pricesIn = (D) => {
    const S = step(initial(D, {}), { area: 'estimate' }, D), X = estimateOf(S, D);
    return { X, prices: [...X.now.lines, ...X.est.lines].flatMap((/** @type {any} */ l) => l.terms.map((/** @type {any} */ t) => t.price)) };
  };
  const served = (/** @type {any} */ D) => ({ ...D, engineering: { ...D.engineering, served: [...D.engineering.served.filter((/** @type {string} */ x) => x !== via), via] } });
  const unserved = { ...D0, engineering: { ...D0.engineering, served: D0.engineering.served.filter((/** @type {string} */ x) => x !== via) } };
  // Not served, or served and answered as not published: every price as declared, none read.
  for (const D of [unserved, { ...served(D0), prices: pricesOf(A, notDeclared) }]) {
    const { X, prices } = pricesIn(D);
    assert(prices.length > 0, 'the bill prices nothing');
    assert.equal(X.read, false);
    for (const p of prices) assert.deepEqual([p.value, p.read, p.notCarried], [A.scale.bill.prices[p.id].value, false, false], p.id);
  }
  assert.deepEqual(pricesIn({ ...served(D0), prices: pricesOf(A, notDeclared) }).X.reads.absent.command, A.scale.bill.reads.via);
  // Served and answered, without one SKU: that price as declared and said not carried, every other priced as read.
  const { answers } = designAnswers(A, design);
  const r = answers[pricesPathOf(A, answers[routeOf(A, 'read-gcp-platform')].body)], [gone, ...kept] = r.body.skus;
  const { prices } = pricesIn({ ...served(D0), prices: pricesOf(A, { ...r, body: { ...r.body, skus: kept } }) });
  for (const p of prices) {
    const k = A.scale.bill.prices[p.id].sku, missing = !!k && k.service === gone.service && k.word === gone.sku;
    const want = !k ? [A.scale.bill.prices[p.id].value, false, false] : missing ? [A.scale.bill.prices[p.id].value, false, true] : [kept.find((/** @type {any} */ x) => x.service === k.service && x.sku === k.word).price, true, false];
    assert.deepEqual([p.value, p.read, p.notCarried], want, p.id);
  }
});

test('Author it admits the make\'s authoring command with its declaration whole and no digest expected, held to its template\'s request', () => {
  for (const C of Object.values(A.consumers)) for (const m of C.makes.filter((/** @type {any} */ x) => x.kind === 'authored')) {
    const by = C.makes.find((/** @type {any} */ x) => x.id === m.by), t = A.kinds.templates.find((/** @type {any} */ x) => x.id === by.template);
    const q = authorRequestOf(m), fields = t.circuit.given.fields;
    assert.equal(q.command, m.by);
    assert.deepEqual(Object.keys(q.request).toSorted(), fields.map((/** @type {any} */ f) => f.name).toSorted(), 'not the fields the template is given');
    for (const f of fields) {
      const v = q.request[f.name], typed = f.type === 'object' ? !!v && typeof v === 'object' && !Array.isArray(v) : typeof v === f.type;
      assert(typed || (!f.required && v === null), `${f.name} is not a ${f.type}`);
    }
    // Whole as the live command takes it: where the page keeps its SEJ (declaration.sej, a reference to data/sej) is the page's own, never sent.
    const { sej: _kept, ...whole } = m.declaration;
    assert.deepEqual(q.request.declaration, whole, 'the declaration is not sent whole');
    assert(!('sej' in q.request.declaration), 'where the page keeps its SEJ is sent');
    const adm = admissionOf(A, q);
    assert.equal(adm.subject, q.command);
    assert.deepEqual(adm.input, q.request, 'the request is not whole at the input\'s root');
  }
});

test('Author it\'s four answers are folded in by its template: a success stores the digest and reads the catalogue again; a refusal says so; unpublished says why', () => {
  const D = liveD(retainedActive(), [...estateIds]), at = '2026-12-10T00:00:00Z';
  for (const C of Object.values(A.consumers)) for (const m of C.makes.filter((/** @type {any} */ x) => x.kind === 'authored')) {
    const t = A.kinds.templates.find((/** @type {any} */ x) => x.id === C.makes.find((/** @type {any} */ y) => y.id === m.by).template);
    const q = authorRequestOf(m), digest = 'sha256:' + sha256(JSON.stringify(m.declaration)), S = initial(D, { consumer: C.id });
    const contractId = t.circuit.then.contract.replace('{id}', m.by);
    assert(t.circuit.then.variants.length > 0, `${m.by}'s template answers nothing`);
    for (const v of t.circuit.then.variants) {
      const ran = ranOf(A, q, { runId: 'r'.repeat(8), output: { contractId, status: v.id, digest } }, at, 9), a = authoredOf(D, C, m, ran);
      const ok = v.classification === 'success';
      assert.deepEqual([a.ok, a.outcome], [ok, v.id], v.id);
      const T = step(S, { authored: { make: m.id, ran } }, D);
      assert(T.toast?.includes(v.id), `${v.id} is not said`);
      if (ok) assert.deepEqual([T.authored[m.id]?.digest, T.editor], [digest, null], `${v.id} is not stored`);
      else assert.equal(T.authored[m.id], undefined, `${v.id} is stored`);
    }
    const gone = ranOf(A, q, { code: notDeclared.code }, at, 9), a = authoredOf(D, C, m, gone);
    assert.deepEqual([a.ok, a.code, a.why], [false, notDeclared.code, commandOf(A, m.by)?.why ?? ''], 'not published, and not said why');
    // Served once the estate's catalogue, read again, lists it: never from the answer alone.
    const T = step(S, { authored: { make: m.id, ran: ranOf(A, q, { runId: 'r'.repeat(8), output: { contractId, status: t.circuit.then.variants.find((/** @type {any} */ v) => v.classification === 'success').id, digest } }, at, 9) } }, D);
    assert.equal(statusOf(T, D, m), D.estate.includes(m.declaration.id) ? 'served' : 'open');
    assert.equal(statusOf(T, { ...D, estate: [...D.estate, m.declaration.id] }, m), 'served');
  }
});

test('a provider lookup projects one identity and cannot verify a selection', async () => {
  const C = A.consumers['frontend-kernel'], m = C.makes.find((/** @type {any} */ x) => x.inspection);
  const { id } = m.inspection, path = '/workspace/providers/' + id + '/inspection';
  const project = async (/** @type {any[]} */ rows) => declaredWorkspaceResponse(new URL('http://client' + path), 'GET', async (/** @type {string} */ q) => {
    assert.equal(q, '/sfx/v1/providers/' + id + '/inspection');
    return Response.json({ contractId: 'provider-inspection.v1', providerId: id, status: 'READ', identityResultSet: 'provider_identity',
      resultSets: [{ name: 'provider_identity', rows }, { name: 'other', rows: [{}] }] });
  }, {});
  const row = { provider_id: id, provider_state: 'ABSENT', engagements: 0 };
  const body = await (await project([row])).json();
  assert.deepEqual(body, { status: 'READ', providerId: id, reported: 'ABSENT', definitionDigest: null });
  for (const rows of [[], [row, row], [{ ...row, provider_id: 'other' }], [{ ...row, provider_state: 'DECLARED' }], [{ ...row, definition_digest: 'unexpected' }]])
    assert.equal((await project(rows)).status, 502);
  const D = liveD(retainedActive(), [...estateIds]);
  const S = step(initial(D, { consumer: C.id }), { make: m.id }, D);
  const inspected = { request: m.inspection, basis: D.active.catalogDigest, body, received: D.active.at };
  const html = view(S, { ...D, inspection: inspected });
  assert(html.includes('ABSENT'));
  assert(html.includes(D.surface.consumer.editor.foundation.provider.verdict));
  assert(!view(S, { ...D, inspection: { ...inspected, basis: 'stale' } }).includes('ABSENT'));
  assert.equal(statusOf(S, { ...D, inspection: inspected }, m), 'open');
});

test('an older catalogue without the direct conversion routes cannot offer a fabricated declaration or a save', () => {
  const C = A.consumers['coding-agent'], m = C.makes.find((/** @type {any} */ x) => x.id === 'sej-conversion-store');
  const D = liveD(retainedActive(), [...estateIds]);
  const S = step(initial(D, { consumer: C.id }), { make: m.id }, D);
  assert.equal(statusOf(S, D, m), 'open');
  assert.equal(publishableOf(S, D), 0);
  const html = view(S, D);
  for (const id of ['keep-sej-conversion', 'read-sej-conversion']) {
    assert.ok(html.includes(id + ' · ' + D.surface.consumer.status.unread.word), id);
    assert.ok(!targetIn(html, 'declare:' + id), id);
  }
});

test('live behavior opens its commands and cannot stage a manifest addition', () => {
  // Keep the retained generation's original template-backed behavior independent of declaration order.
  const C = A.consumers['coding-agent'], m = C.makes.find((/** @type {any} */ x) => x.id === 'when-step');
  const D = liveD(retainedActive({ foundations: [m] }), [...estateIds]);
  const S = step(initial(D, { consumer: C.id }), { make: m.id }, D);
  assert.equal(statusOf(S, D, m), 'open');
  assert.equal(publishableOf(S, D), 0);
  assert.throws(() => publicationOf(S, D));
  const html = view(S, D);
  assert(!html.includes(D.surface.consumer.editor.foundation.ok));
  assert(html.includes(D.surface.consumer.editor.foundation.unverified));
  const catalogue = { ...D.catalogue, activation: { catalogDigest: D.active.catalogDigest, runId: 'receipt-id', passed: [] } };
  const observed = view(S, { ...D, catalogue });
  assert(observed.includes('/circuit/explorer?run=receipt-id'));
  assert(observed.includes(D.surface.consumer.editor.foundation.pending));
  for (const id of m.commands) assert(targetIn(html, 'declare:' + id), id);
  const stale = step({ ...S, editor: { id: 'foundation', make: m.id } }, { commit: true }, D);
  assert.deepEqual(stale.found, []);
});

test('only matching observed results in the active revision satisfy the complete behavior', async () => {
  /** @param {string} file */
  const read = async file => JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/evidence/2026-12-11/fixture-twins/' + file + '.json.gz', import.meta.url))).toString());
  const record = await read('activate-receipt-f761c6aa'), active = await read('active-55');
  const proof = activationEvidence(active, [record]);
  const D = { ...liveD(retainedActive(), [...estateIds]), active, catalogue: { activation: proof } };
  const declared = active.manifest.capabilities.flatMap((/** @type {any} */ c) =>
    c.fixtures.map((/** @type {any} */ f) => ({ command: c.capabilityId, ...f })));
  const success = record.output.fixtures.find((/** @type {any} */ f) => f.outcome.status === 200);
  const observation = declared[success.fixtureOrdinal - 1];
  const m = { kind: 'foundation', commands: [observation.command], fixtures: [{ observation }] };
  assert.equal(statusOf({}, D, m), 'served');
  assert.equal(statusOf({}, { ...D, active: retainedActive() }, m), 'open');
  assert.equal(foundationEvidence(D, { ...m, fixtures: [...m.fixtures, ...m.fixtures] }).passed, 1);
  // A retained 400, 404 or REFUSED can match its declaration exactly without proving success.
  for (const status of [400, 404, 'REFUSED']) {
    const f = record.output.fixtures.find((/** @type {any} */ row) => row.outcome.status === status);
    const failure = declared[f.fixtureOrdinal - 1];
    const result = foundationEvidence(D, { commands: [failure.command], fixtures: [{ observation: failure }] });
    assert.equal(result.served, false);
    assert.equal(result.comparisons[0].state, 'refused');
  }
  const digest = (/** @type {any} */ v) => 'sha256:' + sha256(canonical(v));
  const binding = { command: observation.command, inputDigest: digest(observation.input), expectedDigest: digest(observation.expected) };
  const byDigest = (/** @type {any} */ patch) => ({ ...m, fixtures: [{ observation: { ...binding, ...patch } }] });
  assert.equal(statusOf({}, D, byDigest({})), 'served');
  const row = foundationEvidence(D, byDigest({ expectedDigest: digest(null) })).comparisons[0];
  assert.equal(row.state, 'different');
  assert.equal(row.actualAnswer, binding.expectedDigest);
  assert.equal(row.actualInput, binding.inputDigest);
  assert.equal(row.ordinal, success.fixtureOrdinal);
  assert.equal(foundationEvidence(D, byDigest({ inputDigest: digest(null) })).comparisons[0].state, 'pending');
  for (const patch of [{ inputDigest: digest(null) }, { expectedDigest: digest(null) },
    { input: observation.input }, { expected: observation.expected }, { command: 'other' }])
    assert.equal(statusOf({}, D, byDigest(patch)), 'open');
  assert.equal(statusOf({}, D, { ...m, commands: [...m.commands, 'missing'] }), 'open');
  assert.equal(statusOf({}, D, { ...m, fixtures: [...m.fixtures, { observation: { ...observation, input: {}, expected: {} } }] }), 'open');
  for (const patch of [{ passed: false }, { authorityRevision: 'other' }, { capabilityId: 'other' }, { outcome: null }, { failure: {} }]) {
    const fixtures = [{ ...success, ...patch }];
    assert.deepEqual(activationEvidence(active, [{ ...record, output: { ...record.output, fixtures } }])?.passed, []);
  }
  record.output.fixtures.push(record.output.fixtures[0]);
  assert.equal(activationEvidence(active, [record]), null);
});
