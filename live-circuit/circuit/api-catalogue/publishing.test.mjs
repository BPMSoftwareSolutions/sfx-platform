// The Publishing view in the page (js/publishing-of.js): the store as the page's reads answer it, in the shape js/publishing.js takes; the
// view drawn over it; and what each of its run-admitting buttons takes in the page. The catalogue is the five declarations retained on
// 2026-12-09 (docs/maintenance/evidence/2026-12-09/api-catalogue/publication.json.gz), read as the active read answers them. The receipts
// have the retained receipt's shape (its host-catalog-receipt.v1 fields); which catalogue each names, its operation and its run's times are
// each case's own, said where it is made. The nine publishing scenes are replayed in scenes.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { A, SEJ, contracts } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { initial, step, view, publishingD } from './js/app.js';
import { act, targetIn } from './js/scene.js';
import { catalogueOf } from './js/catalogue-of.js';
import { engineeringParts } from './js/engineering-of.js';
import { activeRead, withActive, publicationOf } from './js/publication.js';
import { storedText } from './js/declaration.js';
import { sha256 } from './js/sha256.js';
import { problems } from '../contract-check.js';
import { draftsOfChanges, fixtureRefOf, liveCommandOf, livePublishing, readsMoreHistory, HISTORY_NEEDS, storeOf } from './js/publishing-of.js';
import * as PB from './js/publishing.js';

const file = new URL('../../../docs/maintenance/evidence/2026-12-09/api-catalogue/publication.json.gz', import.meta.url);
const { receipt, entries, documents, operations } = JSON.parse(gunzipSync(readFileSync(file)));
const digest = (/** @type {any} */ v) => 'sha256:' + sha256(storedText(v));
const bytes = (/** @type {string} */ t) => new TextEncoder().encode(t).length;
const AT = '2026-12-17T12:00:00.000Z';

/** The active read of the first n retained declarations. @param {number} n */
function answer(n) {
  const manifest = { contractId: 'host-catalog.v1', generation: receipt.generation, previousCatalogDigest: receipt.previousCatalogDigest, capabilities: entries.slice(0, n), operations: operations.slice(0, n) };
  return { contractId: 'active-host-catalog.v1', catalogDigest: digest(manifest), manifest, documents: documents.slice(0, n) };
}
/** A receipt of the retained shape: its operation and status, the catalogue it names and its generation, each the case's own. @param {string} runId @param {Record<string, any>} o */
const receiptOf = (runId, o) => ({ runId, output: { ...receipt, runId, fixtures: [], failures: [], change: undefined, ...o } });
/** A retained run's row, n minutes into the case's hour, lasting s seconds; a run still capturing has no end. @param {string} runId @param {number} n @param {number | null} s */
const rowOf = (runId, n, s) => ({ runId, capabilityId: 'publish-host-capabilities', namespaceId: 'sidefx:capabilities', startedAt: `2026-12-17T11:${String(n).padStart(2, '0')}:00.000Z`, endedAt: s == null ? null : `2026-12-17T11:${String(n).padStart(2, '0')}:${String(s).padStart(2, '0')}.000Z`, state: s == null ? 'not completed' : 'completed', captureStatus: s == null ? 'capturing' : 'complete', exitCode: s == null ? null : 0 });

/** The publisher's history for an active catalogue: a whole publication of it and its activation, then a read while it is active. @param {any} active */
function history(active) {
  const was = active.manifest.previousCatalogDigest, g = active.manifest.generation;
  const receipts = [
    receiptOf('read', { operation: 'read', status: 'READ', generation: null, candidateDigest: null, previousCatalogDigest: active.catalogDigest, pointerGenerationBefore: 7, pointerGenerationAfter: 7, writes: [] }),
    receiptOf('activate', { operation: 'activate', status: 'ACTIVATED', generation: g, candidateDigest: active.catalogDigest, previousCatalogDigest: was, pointerGenerationBefore: 6, pointerGenerationAfter: 7, fixtures: [{ passed: true }] }),
    receiptOf('publish', { operation: 'publish', status: 'PUBLISHED', generation: g, candidateDigest: active.catalogDigest, previousCatalogDigest: was, pointerGenerationBefore: 6, pointerGenerationAfter: 6 }),
  ];
  return { receipts, rows: [rowOf('read', 30, 9), rowOf('activate', 20, 40), rowOf('publish', 10, 50)] };
}
/** The page over the first n retained declarations, the store projected from them and the history. @param {number} n */
function page(n) {
  const active = activeRead(answer(n), AT), { receipts, rows } = history(active);
  const D = { ...A, liveCatalogue: true, active, catalogue: withActive(catalogueOf(A.catalogue, receipts), active, receipts), circuits: active.circuits, estate: [], engine: { ...W, ...SEJ }, ...engineeringParts(A) };
  return { D, receipts, rows, active };
}

test('the index is the active read\'s: each command by its document\'s digest and UTF-8 size, its route and callers; the whole form is the manifest and every document', () => {
  const { active, rows, receipts } = page(5);
  const { store } = /** @type {any} */ (storeOf(active, rows, receipts, { drafts: [], carried: [] }, AT));
  const index = store.active.commands;
  assert.deepEqual(index.map((/** @type {any} */ c) => c.id), entries.map((/** @type {any} */ e) => e.capabilityId));
  for (const [i, c] of index.entries()) {
    const text = storedText(documents[i].document);
    assert.equal(c.document.digest, entries[i].documentDigest);
    assert.equal(c.document.bytes, bytes(text));
    assert.deepEqual(c.route, { method: operations[i].method, path: operations[i].path });
    assert.deepEqual(c.callers, operations[i].callers);
    assert(c.outline && c.outline.operations.every((/** @type {any} */ o) => o.binding === ''), `${c.id}'s outline keeps a binding`);
  }
  assert.equal(store.active.whole.manifest, bytes(storedText(active.manifest)));
  assert.equal(store.active.whole.documents, documents.reduce((/** @type {number} */ a, /** @type {any} */ d) => a + bytes(storedText(d.document)), 0));
  // The page stands on the active generation alone: no manifest before it is read.
  assert.deepEqual(store.active.generations.map((/** @type {any} */ g) => [g.generation, g.digest, g.changed]), [[receipt.generation, active.catalogDigest, null]]);
});

test('a fixture is named by the digest of its JSON and its size, with the outcome it expects and what that proves, as its command\'s variants classify it', () => {
  const variants = new Map([['OPEN', 'success'], ['DENIED', 'refusal']]);
  const cases = [
    [{ input: {}, expected: { status: 200 } }, 'HTTP 200', 'success'],
    [{ input: {}, expected: { status: 404 } }, 'HTTP 404', 'refusal'],
    [{ input: {}, expected: { status: 'OPEN' } }, 'OPEN', 'success'],
    [{ input: {}, expected: { status: 'DENIED' } }, 'DENIED', 'refusal'],
    [{ input: {}, expected: { status: 'HELD' } }, 'HELD', 'held'],
    [{ input: {}, expected: { status: 'COMMAND_NOT_FOUND' } }, 'COMMAND_NOT_FOUND', 'refusal'],
    [{ input: {}, expected: { contractId: 'answer.v1', rows: [] } }, 'answer.v1', 'success'],
    [{ input: {}, expected: { code: 'X', message: 'no' } }, 'X', 'refusal'],
    [{ input: {} }, null, 'none'],
  ];
  for (const [f, outcome, proves] of cases) {
    const r = fixtureRefOf(f, variants);
    assert.deepEqual([r.outcome, r.proves], [outcome, proves], JSON.stringify(f));
    assert.equal(r.digest, 'sha256:' + sha256(JSON.stringify(f)));
    assert.equal(r.bytes, bytes(JSON.stringify(f)));
    assert.equal(r.body, f);
  }
});

test('the pointer\'s version is the one the newest receipt answered while that catalogue was active names; until one is read, or a whole publication and an activation, the store says what it waits on', () => {
  const { active, rows, receipts } = page(5), none = { drafts: [], carried: [] };
  assert.equal(/** @type {any} */ (storeOf(active, rows, receipts, none, AT)).store.active.pointer.version, '7');
  assert.deepEqual(storeOf(null, rows, receipts, none, AT), { need: 'HOST_CATALOG_UNREAD' });
  // The read alone names the catalogue; a receipt of another catalogue names none of it.
  assert.deepEqual(storeOf(active, rows, receipts.slice(1).map((r) => ({ ...r, output: { ...r.output, candidateDigest: receipt.candidateDigest } })), none, AT), { need: 'HOST_CATALOG_POINTER_UNREAD' });
  assert.deepEqual(storeOf(active, rows, receipts.slice(0, 1), none, AT), { need: 'HOST_CATALOG_RECEIPTS_UNREAD' });
});

// Staging, 2026-12-17: the newest publisher runs were two with no receipt, so the first receipts the page read held no whole publication
// and no activation, and the view said HOST_CATALOG_RECEIPTS_UNREAD while older receipts that would answer it were never read.
test('while the store waits on a receipt the history can still give, the view reads on, and says the failure only once every run is read', () => {
  const { active, rows, receipts } = page(5), none = { drafts: [], carried: [] };
  const waits = [storeOf(active, rows, receipts.slice(0, 1), none, AT), storeOf(active, rows, receipts.slice(1).map((r) => ({ ...r, output: { ...r.output, candidateDigest: receipt.candidateDigest } })), none, AT)]
    .map((r) => /** @type {any} */ (r).need);
  assert.deepEqual(waits.sort(), [...HISTORY_NEEDS].sort(), 'each need the history can answer is one storeOf says');
  assert.ok(rows.length > 0);
  for (const need of waits) {
    assert.equal(readsMoreHistory(need, { read: rows.length - 1, total: rows.length }), true, `${need}: some of the history is left`);
    assert.equal(readsMoreHistory(need, { read: rows.length, total: rows.length }), false, `${need}: every run is read`);
    assert.equal(readsMoreHistory(need, null), false, `${need}: no history is listed`);
  }
  for (const need of ['HOST_CATALOG_UNREAD', null, undefined]) assert.equal(readsMoreHistory(need, { read: 0, total: 9 }), false, String(need));
  assert.ok(storeOf(active, rows, receipts, none, AT).store, 'the whole history read forms the store');
});

test('a receipt read is a run, oldest first; a run still capturing is one that ended with none; a run whose receipt is not read yet is not drawn; a roll back that moved is ROLLED_BACK, and failures REFUSED with their codes', () => {
  const { active, rows, receipts } = page(5);
  const more = [
    receiptOf('rollback', { operation: 'rollback', status: 'ACTIVATED', generation: receipt.generation, candidateDigest: active.catalogDigest, previousCatalogDigest: receipt.candidateDigest, pointerGenerationBefore: 8, pointerGenerationAfter: 9 }),
    receiptOf('refused', { operation: 'activate', status: 'FAILED', failures: [{ code: 'HOST_CATALOG_FIXTURE_FAILED', capabilityId: entries[0].capabilityId }] }),
  ];
  const all = [rowOf('unread', 59, 5), rowOf('lost', 50, null), rowOf('refused', 45, 30), rowOf('rollback', 40, 20), ...rows];
  const { store } = /** @type {any} */ (storeOf(active, all, [...more, ...receipts], { drafts: [], carried: [] }, AT));
  assert.deepEqual(store.runs.runs.map((/** @type {any} */ r) => [r.run, r.receipt?.status ?? null]), [['publish', 'PUBLISHED'], ['activate', 'ACTIVATED'], ['read', 'READ'], ['rollback', 'ROLLED_BACK'], ['refused', 'REFUSED'], ['lost', null]]);
  assert.deepEqual(store.runs.runs.find((/** @type {any} */ r) => r.run === 'refused').receipt.refusals, [{ code: 'HOST_CATALOG_FIXTURE_FAILED', capability: entries[0].capabilityId }]);
  // The run with no receipt is drawn with its evidence, against the publisher's delivery limit.
  const D = publishingD({ ...page(5).D, store }), P = livePublishing(D);
  assert.deepEqual(PB.openRunsOf(P, D).map((r) => r.run), ['lost']);
  assert.deepEqual(PB.lostEvidenceOf(P, D, store.runs.runs.at(-1)).map((/** @type {any} */ e) => e.id), D.publishing.lost.evidence);
});

test('the Publishing view draws the store as read: the change set\'s new command is a draft; staged, What is sent holds its contract and is less than the whole form; dropped, nothing is staged', () => {
  const { D: D0, rows, receipts, active } = page(4);
  let S = initial(D0, { framed: true });
  // The fifth retained declaration, added through the form: the change set holds one new command.
  const d = documents[4].document, op = operations[4];
  const ports = d.graphSource.interfaceAuthority.portBindings.map((/** @type {any} */ b) => ({ name: b.portId.slice(d.capabilityId.length + 1), platform: b.platformCapabilityId, configuration: b.configuration }));
  S = step(step(S, { edit: 'new' }, D0), { form: { template: 'ports', id: d.capabilityId, meaning: d.closure[0].responsibility, routeMeaning: op.meaning, telemetry: op.telemetry, output: op.resolves.outputContractId, path: op.path, method: op.method, routeInput: JSON.stringify(op.input), ports: JSON.stringify(ports) } }, D0);
  S = act(S, { click: 'ok' }, D0);
  assert.equal(S.changes.length > 0, true);
  const staged = draftsOfChanges(publicationOf(S, D0), active, S.E.circuits);
  assert.deepEqual(staged.drafts.map((/** @type {any} */ x) => x.id), [d.capabilityId]);
  const D = { ...D0, store: /** @type {any} */ (storeOf(active, rows, receipts, staged, AT)).store };
  const bad = /undefined|NaN|\[object /;
  const see = (/** @type {any} */ s) => { const html = view(s, D); const m = bad.exec(html); assert(!m, `the screen draws ${m && html.slice(m.index - 60, m.index + 20)}`); return html; };
  S = step(S, { pub: 'view' }, D);
  assert.equal(S.view, 'publish');
  let html = see(S);
  assert(targetIn(html, `draft:${d.capabilityId}`), 'the change set\'s command is not drawn as a draft');
  assert.deepEqual(S.P.reads.map((/** @type {any} */ r) => r.what), ['active']);
  // Opening a command reads nothing more: the page read the active catalogue whole.
  S = act(S, { click: `pc:${entries[0].capabilityId}` }, D);
  assert.equal(S.P.open, `cmd:${entries[0].capabilityId}`);
  assert.deepEqual(S.P.reads.map((/** @type {any} */ r) => r.what), ['active']);
  see(S);
  S = act(act(S, { click: `draft:${d.capabilityId}` }, D), { click: 'pub:stage' }, D);
  assert.equal(S.P.open, 'request');
  html = see(S);
  const PD = publishingD(D), req = PB.requestOf(S.P, PD);
  assert.deepEqual(problems(contracts.get('contracts/change-request.schema.json'), req), []);
  assert.deepEqual(req.changes.map((/** @type {any} */ c) => [c.action, c.capability]), [['add', d.capabilityId]]);
  assert(PB.sentOf(S.P, req).bytes < PB.wholeOf(PD).bytes, 'What is sent is the whole form\'s size');
  assert(targetIn(html, 'pub:publish') && !targetIn(html, 'pub:publish').disabled, 'Publish is not offered for the one change picked');
  assert.deepEqual(liveCommandOf({ pub: 'publish' }, S.P, S.changes), { act: 'publish' });
  S = act(S, { click: `unstage:${PB.mineOf(S.P)[0].key}` }, D);
  assert.deepEqual(PB.mineOf(S.P), []);
  see(S);
  // A store read again keeps what is staged against the same basis, and drops it when the basis moves.
  const kept = livePublishing(publishingD(D), PB.stageOf(S.P, publishingD(D), { draft: d.capabilityId }));
  assert.equal(PB.mineOf(kept).length, 1);
  assert.deepEqual(livePublishing(publishingD(D), { ...kept, pointer: { ...kept.pointer, generation: kept.pointer.generation - 1 } }).staged, []);
});

test('in the page, Read again is the publisher\'s read and Publish the page\'s own publication of one command the change set holds whole, never the whole catalogue; anything more waits on the step it needs, never refused', () => {
  const P = { person: 'you', staged: [{ key: 'you:add:a', person: 'you', action: 'add', capability: 'a', picked: true }] };
  assert.deepEqual(liveCommandOf({ pub: 'read' }, P, []), { act: 'read' });
  assert.deepEqual(liveCommandOf({ pub: 'publish' }, P, [{ cap: 'a' }]), { act: 'publish' });
  assert.deepEqual(liveCommandOf({ pub: 'publish' }, P, [{ cap: 'a' }, { cap: 'b' }]), { need: 'change-v2' });
  // Never the whole catalogue from here: its delivery passes the kernel's limit.
  assert.deepEqual(liveCommandOf({ pub: 'publish' }, P, [{ cap: 'a' }], true), { need: 'delivery' });
  assert.deepEqual(liveCommandOf({ pub: 'publish' }, { ...P, staged: [...P.staged, { key: 'you:add:b', person: 'you', action: 'add', capability: 'b', picked: true }] }, [{ cap: 'a' }, { cap: 'b' }]), { need: 'change-v2' });
  assert.deepEqual(liveCommandOf({ pub: 'publish' }, { ...P, staged: [{ ...P.staged[0], action: 'retire' }] }, [{ cap: 'a' }]), { need: 'change-v2' });
  assert.deepEqual(liveCommandOf({ pub: 'rebase' }, P, []), { need: 'pointer' });
  assert.deepEqual(liveCommandOf({ activate: 3 }, P, []), { need: 'plan' });
  assert.deepEqual(liveCommandOf({ rollback: 2 }, P, []), { need: 'rollback' });
  assert.equal(liveCommandOf({ see: 'request' }, P, []), null);
  // Each need is a step data/publishing.json's exception names.
  for (const need of ['change-v2', 'delivery', 'pointer', 'plan', 'rollback']) assert(A.publishing.exception.some((/** @type {any} */ x) => x.id === need), need);
});
